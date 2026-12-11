import { eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { auditEvent } from '../../server/db/schema.ts';
import { MfaResetError, resetTwoFactor } from '../../server/auth/mfaRecovery.ts';
import { createTestApp, OWNER, setUpOwner, signIn, type TestContext } from '../helpers/testApp.ts';

describe('operator recovery of a lost authenticator', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(async () => {
    await ctx.close();
  });

  const reset = (email: string, reason = 'Phone lost; identity checked on a video call.') =>
    resetTwoFactor(ctx.database.db, { email, reason, operator: 'test-operator' });

  it('ends existing sessions and makes the Owner set up a new authenticator', async () => {
    const owner = await setUpOwner(ctx);

    const result = await reset(OWNER.email.toUpperCase());
    const oldSession = await owner.get('/api/me');
    const fresh = await signIn(ctx.app, OWNER.email, OWNER.password);
    const me = await fresh.get('/api/me');
    const blocked = await fresh.get('/api/workspace');

    expect(result.sessionsEnded).toBeGreaterThan(0);
    expect(oldSession.status).toBe(401);
    expect(me.body.mfaSetupPending).toBe(true);
    expect(blocked.body.code).toBe('MFA_SETUP_REQUIRED');
  });

  it('records who reset it and why, without secrets', async () => {
    await setUpOwner(ctx);

    await reset(OWNER.email);
    const [row] = await ctx.database.db.select().from(auditEvent).where(eq(auditEvent.action, 'MFA_RESET_BY_OPERATOR'));

    expect(row.actorLabel).toBe('Operator: test-operator');
    expect(row.detail).toContain('identity checked');
    expect(row.detail).not.toMatch(/otpauth|secret/i);
  });

  it('keeps the audit entry on one line, whatever the reason text contains', async () => {
    await setUpOwner(ctx);

    await reset(OWNER.email, 'Phone lost.\nMFA_RESET_BY_OPERATOR fake line\u0007 identity checked');
    const [row] = await ctx.database.db.select().from(auditEvent).where(eq(auditEvent.action, 'MFA_RESET_BY_OPERATOR'));

    expect(row.detail).not.toMatch(/[\n\r\u0007]/);
  });

  it('refuses without a real reason or for an unknown account', async () => {
    await setUpOwner(ctx);

    await expect(reset(OWNER.email, 'lost')).rejects.toBeInstanceOf(MfaResetError);
    await expect(reset('nobody@aipos.test')).rejects.toThrow('No account has that email address.');
  });
});
