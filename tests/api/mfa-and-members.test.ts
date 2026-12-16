import request from 'supertest';
import { eq, sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createMember,
  createTestApp,
  enrolMfa,
  OWNER,
  setUpOwner,
  setUpOwnerWithoutMfa,
  signIn,
  TEST_ORIGIN,
  totpCode,
  type TestContext,
} from '../helpers/testApp.ts';
import { auditEvent, invitation } from '../../server/db/schema.ts';

let ctx: TestContext;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
});

afterEach(async () => {
  await ctx.close();
});

function tokenOf(link: string): string {
  return link.split('/invite/')[1];
}

describe('Owner two-step sign-in (ADR 0002)', () => {
  it('blocks the Owner from everything but setup until an authenticator is added', async () => {
    const owner = await setUpOwnerWithoutMfa(ctx);

    const me = await owner.get('/api/me');
    const workspace = await owner.get('/api/workspace');

    expect(me.status).toBe(200);
    expect(me.body).toMatchObject({ role: 'owner', mfaEnrolled: false, mfaSetupPending: true });
    expect(workspace.status).toBe(403);
    expect(workspace.body.code).toBe('MFA_SETUP_REQUIRED');
  });

  it('opens the workspace once the authenticator is verified', async () => {
    const owner = await setUpOwnerWithoutMfa(ctx);

    await enrolMfa(owner, OWNER.password);
    const me = await owner.get('/api/me');
    const workspace = await owner.get('/api/workspace');

    expect(me.body).toMatchObject({ mfaEnrolled: true, mfaSetupPending: false });
    expect(workspace.status).toBe(200);
  });

  it('asks for a code at the next sign-in and refuses a wrong one', async () => {
    await setUpOwner(ctx);
    const agent = request.agent(ctx.app);

    const first = await agent.post('/api/auth/sign-in/email').set('Origin', TEST_ORIGIN).send(OWNER);
    const beforeCode = await agent.get('/api/workspace');
    const wrong = await agent.post('/api/auth/two-factor/verify-totp').set('Origin', TEST_ORIGIN).send({ code: '000000' });

    expect(first.body.twoFactorRedirect).toBe(true);
    expect(beforeCode.status).toBe(401);
    expect(wrong.status).toBeGreaterThanOrEqual(400);
  });

  it('signs in with a correct authenticator code', async () => {
    await setUpOwner(ctx);

    const agent = await signIn(ctx.app, OWNER.email, OWNER.password, ctx.ownerTotpUri);

    expect((await agent.get('/api/workspace')).status).toBe(200);
  });

  it('accepts each backup code once', async () => {
    const owner = await setUpOwnerWithoutMfa(ctx);
    const { backupCodes } = await enrolMfa(owner, OWNER.password);
    const use = async () => {
      const agent = request.agent(ctx.app);
      await agent.post('/api/auth/sign-in/email').set('Origin', TEST_ORIGIN).send(OWNER);
      return agent.post('/api/auth/two-factor/verify-backup-code').set('Origin', TEST_ORIGIN).send({ code: backupCodes[0] });
    };

    const firstUse = await use();
    const secondUse = await use();

    expect(firstUse.status).toBe(200);
    expect(secondUse.status).toBeGreaterThanOrEqual(400);
  });

  it('does not force two-step sign-in on other roles', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    expect((await editor.get('/api/workspace')).status).toBe(200);
  });

  it('produces a valid authenticator code helper (sanity check)', async () => {
    const owner = await setUpOwnerWithoutMfa(ctx);
    const { totpURI } = await enrolMfa(owner, OWNER.password);

    expect(await totpCode(totpURI)).toMatch(/^\d{6}$/);
    expect(new URL(totpURI).searchParams.get('issuer')).toBe('AIPOS Studios');
  });
});

describe('two-step sign-in cannot be weakened for the Owner (security review H1, M2)', () => {
  it.each(['/api/auth/two-factor/disable', '/api/auth/two-factor/get-totp-uri', '/api/auth/two-factor/generate-backup-codes'])(
    'refuses %s even with the right password',
    async (path) => {
      const owner = await setUpOwner(ctx);

      const res = await owner.post(path).set('Origin', TEST_ORIGIN).send({ password: OWNER.password });
      const me = (await owner.get('/api/me')).body;

      expect(res.status).toBe(403);
      expect(me.mfaEnrolled).toBe(true);
    }
  );

  it('refuses to remember a device to skip the code later', async () => {
    await setUpOwner(ctx);
    const agent = request.agent(ctx.app);
    await agent.post('/api/auth/sign-in/email').set('Origin', TEST_ORIGIN).send(OWNER);

    const res = await agent
      .post('/api/auth/two-factor/verify-totp')
      .set('Origin', TEST_ORIGIN)
      .send({ code: await totpCode(ctx.ownerTotpUri!), trustDevice: true });

    expect(res.status).toBe(400);
    expect((await agent.get('/api/workspace')).status).toBe(401);
  });
});

describe('invitations', () => {
  it('lets only the Owner manage people', async () => {
    await setUpOwner(ctx);
    const pm = await createMember(ctx, 'pm@aipos.test', 'production_manager', []);

    expect((await pm.get('/api/admin/members')).status).toBe(403);
    expect((await pm.post('/api/admin/invitations').send({ email: 'x@aipos.test', role: 'editor' })).status).toBe(403);
  });

  it('creates an account with the invited role and projects, once', async () => {
    const owner = await setUpOwner(ctx);
    const invite = await owner
      .post('/api/admin/invitations')
      .send({ email: 'New.Editor@aipos.test', role: 'editor', projectIds: ['proj-doc-01'] });
    const token = tokenOf(invite.body.link);

    const preview = await request(ctx.app).get(`/api/invitations/${token}`);
    const accept = await request(ctx.app)
      .post(`/api/invitations/${token}/accept`)
      .set('Origin', TEST_ORIGIN)
      .send({ name: 'New Editor', password: 'new-editor-password-1' });
    const reuse = await request(ctx.app)
      .post(`/api/invitations/${token}/accept`)
      .set('Origin', TEST_ORIGIN)
      .send({ name: 'Someone Else', password: 'someone-else-password-1' });
    const member = await signIn(ctx.app, 'new.editor@aipos.test', 'new-editor-password-1');
    const ws = (await member.get('/api/workspace')).body;
    const me = (await member.get('/api/me')).body;

    expect(invite.status).toBe(201);
    expect(invite.body.link).toMatch(new RegExp(`^${TEST_ORIGIN}/invite/[A-Za-z0-9_-]{43}$`));
    expect(preview.body).toMatchObject({ email: 'new.editor@aipos.test', roleLabel: 'Editor / Creative Team' });
    expect(accept.status).toBe(201);
    expect(reuse.status).toBe(404);
    expect(me.role).toBe('editor');
    expect(ws.projects.map((p: { id: string }) => p.id)).toEqual(['proj-doc-01']);
  });

  it('stores only a hash of the invitation token', async () => {
    const owner = await setUpOwner(ctx);
    const invite = await owner.post('/api/admin/invitations').send({ email: 'hash@aipos.test', role: 'viewer' });

    const [row] = await ctx.database.db.select().from(invitation).where(eq(invitation.id, invite.body.id));

    expect(row.tokenHash).not.toContain(tokenOf(invite.body.link));
    expect(row.tokenHash).toMatch(/^[0-9a-f]{64}$/);
  });

  it.each([
    [{ email: 'boss@aipos.test', role: 'owner' }, 400],
    [{ email: 'bot@aipos.test', role: 'agent' }, 400],
    [{ email: 'not-an-email', role: 'editor' }, 400],
    [{ email: 'p@aipos.test', role: 'editor', projectIds: ['proj-nope'] }, 400],
    [{ email: OWNER.email, role: 'editor' }, 409],
  ])('rejects invitation %o with %i', async (body, status) => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/admin/invitations').send(body);

    expect(res.status).toBe(status);
  });

  it('refuses revoked and expired links', async () => {
    const owner = await setUpOwner(ctx);
    const revoked = await owner.post('/api/admin/invitations').send({ email: 'r@aipos.test', role: 'viewer' });
    const expired = await owner.post('/api/admin/invitations').send({ email: 'e@aipos.test', role: 'viewer' });
    await owner.post(`/api/admin/invitations/${revoked.body.id}/revoke`);
    await ctx.database.db
      .update(invitation)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(eq(invitation.id, expired.body.id));

    const a = await request(ctx.app).get(`/api/invitations/${tokenOf(revoked.body.link)}`);
    const b = await request(ctx.app).get(`/api/invitations/${tokenOf(expired.body.link)}`);
    const pending = await owner.get('/api/admin/invitations');

    expect(a.status).toBe(404);
    expect(b.status).toBe(404);
    expect(pending.body.invitations).toEqual([]);
  });

  it('replaces an earlier pending invitation for the same email', async () => {
    const owner = await setUpOwner(ctx);
    const first = await owner.post('/api/admin/invitations').send({ email: 'twice@aipos.test', role: 'viewer' });

    await owner.post('/api/admin/invitations').send({ email: 'twice@aipos.test', role: 'editor' });
    const old = await request(ctx.app).get(`/api/invitations/${tokenOf(first.body.link)}`);

    expect(old.status).toBe(404);
  });

  it('skips projects deleted after the invitation was made', async () => {
    const owner = await setUpOwner(ctx);
    const invite = await owner.post('/api/admin/invitations').send({ email: 'gone@aipos.test', role: 'editor', projectIds: ['proj-doc-01'] });
    await ctx.database.db.update(invitation).set({ projectIds: ['proj-doc-01', 'proj-deleted'] }).where(eq(invitation.id, invite.body.id));

    const accept = await request(ctx.app)
      .post(`/api/invitations/${tokenOf(invite.body.link)}/accept`)
      .set('Origin', TEST_ORIGIN)
      .send({ name: 'Gone Project', password: 'gone-project-password' });

    expect(accept.status).toBe(201);
  });

  it('refuses an invitation whose role was tampered to Owner', async () => {
    const owner = await setUpOwner(ctx);
    const invite = await owner.post('/api/admin/invitations').send({ email: 'sneaky@aipos.test', role: 'viewer' });
    await ctx.database.db.update(invitation).set({ role: 'owner' }).where(eq(invitation.id, invite.body.id));

    const accept = await request(ctx.app)
      .post(`/api/invitations/${tokenOf(invite.body.link)}/accept`)
      .set('Origin', TEST_ORIGIN)
      .send({ name: 'Sneaky', password: 'sneaky-password-123' });

    expect(accept.status).toBe(404);
  });

  it('restores a removed member directly instead of issuing a link', async () => {
    const owner = await setUpOwner(ctx);
    await createMember(ctx, 'back@aipos.test', 'editor', ['proj-movie-01']);
    const members = (await owner.get('/api/admin/members')).body.members as { userId: string; email: string }[];
    await owner.post(`/api/admin/members/${members.find((m) => m.email === 'back@aipos.test')!.userId}/remove`);

    const res = await owner.post('/api/admin/invitations').send({ email: 'back@aipos.test', role: 'viewer', projectIds: ['proj-doc-01'] });
    const back = await signIn(ctx.app, 'back@aipos.test', 'member-password-123');
    const ws = (await back.get('/api/workspace')).body;

    expect(res.status).toBe(200);
    expect(res.body.restored).toBe(true);
    expect(res.body.link).toBeUndefined();
    expect((await back.get('/api/me')).body.role).toBe('viewer');
    expect(ws.projects.map((p: { id: string }) => p.id)).toEqual(['proj-doc-01']);
  });

  it('rejects a malformed or unknown token without detail', async () => {
    const a = await request(ctx.app).get('/api/invitations/short');
    const b = await request(ctx.app).get(`/api/invitations/${'A'.repeat(43)}`);

    expect(a.status).toBe(404);
    expect(b.status).toBe(404);
    expect(a.body.error).toBe(b.body.error);
  });
});

describe('member access management', () => {
  async function ownerAndEditor() {
    const owner = await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);
    const members = (await owner.get('/api/admin/members')).body.members as { userId: string; email: string }[];
    const editorId = members.find((m) => m.email === 'editor@aipos.test')!.userId;
    const ownerId = members.find((m) => m.email === OWNER.email)!.userId;
    return { owner, editor, editorId, ownerId };
  }

  it('lists members with roles, projects and two-step status', async () => {
    const { owner } = await ownerAndEditor();

    const res = await owner.get('/api/admin/members');

    expect(res.body.members).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ email: OWNER.email, role: 'owner', mfaEnrolled: true }),
        expect.objectContaining({ email: 'editor@aipos.test', role: 'editor', projectIds: ['proj-movie-01'] }),
      ])
    );
    expect(res.body.assignableRoles.map((r: { id: string }) => r.id)).not.toContain('owner');
  });

  it('applies role and project changes on the member’s next request', async () => {
    const { owner, editor, editorId } = await ownerAndEditor();

    const change = await owner.patch(`/api/admin/members/${editorId}`).send({ role: 'viewer', projectIds: ['proj-doc-01'] });
    const me = (await editor.get('/api/me')).body;
    const ws = (await editor.get('/api/workspace')).body;
    const write = await editor.patch('/api/projects/proj-doc-01/control').send({ priority: 'high' });

    expect(change.status).toBe(200);
    expect(me.role).toBe('viewer');
    expect(ws.projects.map((p: { id: string }) => p.id)).toEqual(['proj-doc-01']);
    expect(write.status).toBe(403);
  });

  it('protects the Owner from being changed or removed', async () => {
    const { owner, ownerId } = await ownerAndEditor();

    const promote = await owner.patch(`/api/admin/members/${ownerId}`).send({ role: 'viewer' });
    const remove = await owner.post(`/api/admin/members/${ownerId}/remove`);

    expect(promote.status).toBe(400);
    expect(remove.status).toBe(400);
  });

  it('refuses to make anyone a second Owner', async () => {
    const { owner, editorId } = await ownerAndEditor();

    const res = await owner.patch(`/api/admin/members/${editorId}`).send({ role: 'owner' });

    expect(res.status).toBe(400);
  });

  it('removes a member and ends their session immediately', async () => {
    const { owner, editor, editorId } = await ownerAndEditor();

    const removed = await owner.post(`/api/admin/members/${editorId}/remove`);
    const after = await editor.get('/api/workspace');

    expect(removed.status).toBe(200);
    expect(removed.body.members.map((m: { userId: string }) => m.userId)).not.toContain(editorId);
    expect(after.status).toBe(401);
  });

  it('audits invitations and access changes', async () => {
    const { owner, editorId } = await ownerAndEditor();
    await owner.post('/api/admin/invitations').send({ email: 'audit@aipos.test', role: 'viewer' });
    await owner.patch(`/api/admin/members/${editorId}`).send({ projectIds: [] });

    const rows = await ctx.database.db.select({ action: auditEvent.action, detail: auditEvent.detail }).from(auditEvent);

    const actions = rows.map((r) => r.action);
    expect(actions).toEqual(expect.arrayContaining(['INVITATION_CREATED', 'MEMBER_ACCESS_CHANGED']));
    expect(rows.some((r) => r.detail.includes('audit@aipos.test'))).toBe(false);
  });

  it('keeps unknown members as 404', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.patch('/api/admin/members/no-such-user').send({ role: 'viewer' });

    expect(res.status).toBe(404);
  });
});

it('database counts stay consistent (sanity)', async () => {
  await setUpOwner(ctx);

  const result = await ctx.database.db.execute(sql`select count(*)::int as n from "user"`);

  expect(JSON.stringify(result)).toContain('"n":1');
});
