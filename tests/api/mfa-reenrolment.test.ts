import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { auditEvent, mfaReenrolment } from '../../server/db/schema.ts';
import { resetTwoFactor } from '../../server/auth/mfaRecovery.ts';
import { REENROLMENT_HEADER, REENROLMENT_MAX_FAILURES } from '../../server/auth/mfaReenrolment.ts';
import {
  createMember,
  createTestApp,
  enrolMfa,
  OWNER,
  setUpOwner,
  signIn,
  TEST_ORIGIN,
  totpCode,
  type TestContext,
} from '../helpers/testApp.ts';

/**
 * After an operator resets a lost authenticator, a new one can be linked only with the
 * one-time re-enrolment code the operator hands over. Knowing the password is not enough.
 */
describe('re-enrolment code after an authenticator reset', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    ctx = await createTestApp();
  });

  afterEach(async () => {
    vi.useRealTimers();
    await ctx.close();
  });

  const reset = (email = OWNER.email) =>
    resetTwoFactor(ctx.database.db, { email, reason: 'Phone lost; identity checked on a video call.', operator: 'test-operator' });

  type Agent = Awaited<ReturnType<typeof signIn>>;
  const startSetup = (agent: Agent, password: string, code?: string) => {
    const req = agent.post('/api/auth/two-factor/enable').set('Origin', TEST_ORIGIN);
    if (code !== undefined) req.set(REENROLMENT_HEADER, code);
    return req.send({ password });
  };
  const auditActions = async () =>
    (await ctx.database.db.select({ action: auditEvent.action }).from(auditEvent)).map((r) => r.action);

  it('gives the operator a one-time code and stores only its hash', async () => {
    await setUpOwner(ctx);

    const result = await reset();
    const [row] = await ctx.database.db.select().from(mfaReenrolment).where(eq(mfaReenrolment.userId, result.userId));

    expect(result.reenrolmentCode).toMatch(/^[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(row.codeHash).not.toContain(result.reenrolmentCode);
    expect(row.expiresAt.getTime()).toBeGreaterThan(Date.now());
  });

  it('refuses to link a new authenticator with the password alone', async () => {
    await setUpOwner(ctx);
    await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    const me = await agent.get('/api/me');
    const res = await startSetup(agent, OWNER.password);

    expect(me.body.mfaReenrolmentCodeRequired).toBe(true);
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REENROLMENT_CODE_REQUIRED');
    expect(res.body).not.toHaveProperty('totpURI');
  });

  it('cannot be skipped with dot segments or encoded characters in the address', async () => {
    await setUpOwner(ctx);
    await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    for (const path of [
      '/api/auth/./two-factor/enable',
      '/api/auth/x/../two-factor/enable',
      '/api/auth/%2e/two-factor/enable',
      '/api/auth/two-factor/%2e/enable',
      '/api/auth//two-factor/enable',
      '/api/auth/two-factor%2fenable',
    ]) {
      const res = await agent.post(path).set('Origin', TEST_ORIGIN).send({ password: OWNER.password });
      expect(res.status, path).toBeGreaterThanOrEqual(400);
      expect(res.body, path).not.toHaveProperty('totpURI');
    }
  });

  it('refuses a wrong code and records it', async () => {
    await setUpOwner(ctx);
    await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    const res = await startSetup(agent, OWNER.password, 'AAAA-BBBB-CCCC');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REENROLMENT_CODE_WRONG');
    expect(await auditActions()).toContain('MFA_REENROLMENT_CODE_REJECTED');
  });

  it(`cancels the code after ${REENROLMENT_MAX_FAILURES} wrong tries, even if the right one follows`, async () => {
    await setUpOwner(ctx);
    const { reenrolmentCode } = await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    for (let i = 0; i < REENROLMENT_MAX_FAILURES; i += 1) {
      await startSetup(agent, OWNER.password, 'AAAA-BBBB-CCCC');
    }
    const res = await startSetup(agent, OWNER.password, reenrolmentCode);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REENROLMENT_CODE_CANCELLED');
  });

  it('refuses an expired code', async () => {
    await setUpOwner(ctx);
    const { reenrolmentCode, userId } = await reset();
    await ctx.database.db
      .update(mfaReenrolment)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(mfaReenrolment.userId, userId));
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    const res = await startSetup(agent, OWNER.password, reenrolmentCode);

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('REENROLMENT_CODE_EXPIRED');
  });

  it('links a new authenticator with the right code, then forgets the code', async () => {
    await setUpOwner(ctx);
    const { reenrolmentCode, userId } = await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    // Typed the way people do: lower case, spaces instead of dashes.
    const typed = ` ${reenrolmentCode.toLowerCase().replace(/-/g, ' ')} `;
    const enable = await startSetup(agent, OWNER.password, typed);
    const verify = await agent
      .post('/api/auth/two-factor/verify-totp')
      .set('Origin', TEST_ORIGIN)
      .send({ code: await totpCode(enable.body.totpURI) });
    const me = await agent.get('/api/me');

    expect(enable.status).toBe(200);
    expect(verify.status).toBe(200);
    expect(me.body.mfaEnrolled).toBe(true);
    expect(me.body.mfaSetupPending).toBe(false);
    // The code is cleared just after the confirming response is sent.
    await vi.waitFor(async () => {
      const rows = await ctx.database.db.select().from(mfaReenrolment).where(eq(mfaReenrolment.userId, userId));
      expect(rows).toHaveLength(0);
      expect(await auditActions()).toContain('MFA_REENROLMENT_COMPLETED');
    });
  });

  it('keeps the code usable if the first setup attempt is abandoned', async () => {
    await setUpOwner(ctx);
    const { reenrolmentCode } = await reset();
    const agent = await signIn(ctx.app, OWNER.email, OWNER.password);

    const first = await startSetup(agent, OWNER.password, reenrolmentCode);
    const second = await startSetup(agent, OWNER.password, reenrolmentCode);

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
  });

  it('makes a member whose authenticator was reset set up a new one before anything else', async () => {
    await setUpOwner(ctx);
    const editorAgent = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);
    await enrolMfa(editorAgent, 'member-password-123');

    await reset('editor@aipos.test');
    const agent = await signIn(ctx.app, 'editor@aipos.test', 'member-password-123');
    const me = await agent.get('/api/me');
    const blocked = await agent.get('/api/workspace');

    expect(me.body.mfaSetupPending).toBe(true);
    expect(me.body.mfaReenrolmentCodeRequired).toBe(true);
    expect(blocked.body.code).toBe('MFA_SETUP_REQUIRED');
  });

  it('does not ask for a code at first-time setup', async () => {
    const owner = await setUpOwner(ctx);

    const me = await owner.get('/api/me');

    expect(me.body.mfaEnrolled).toBe(true);
    expect(me.body.mfaReenrolmentCodeRequired).toBe(false);
  });
});
