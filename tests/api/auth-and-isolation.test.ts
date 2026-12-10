import express from 'express';
import request from 'supertest';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMember, createTestApp, OWNER, setUpOwner, signIn, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';
import { SCRIPT_FIXTURE_INPUTS } from '../fixtures/scripting/inputs.ts';
import { createSetupRouter } from '../../server/auth/setupRoutes.ts';
import { auditEvent, session } from '../../server/db/schema.ts';

let ctx: TestContext;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
});

afterEach(async () => {
  await ctx.close();
});

describe('first-run owner setup', () => {
  it('reports that an owner is needed on a fresh database', async () => {
    const res = await request(ctx.app).get('/api/setup/status');

    expect(res.body).toEqual({ needsOwner: true });
  });

  it('requires the setup token when local setup is not allowed (production rule)', async () => {
    const strict = express().use(express.json()).use(
      '/setup',
      createSetupRouter(ctx.auth, ctx.database.db, { setupToken: 'right-token', allowLoopbackSetup: false })
    );

    const wrong = await request(strict).post('/setup/owner').set('X-AIPOS-Setup-Token', 'wrong-token').send(OWNER);
    const none = await request(strict).post('/setup/owner').send(OWNER);
    const right = await request(strict).post('/setup/owner').set('X-AIPOS-Setup-Token', 'right-token').send(OWNER);

    expect(wrong.status).toBe(403);
    expect(none.status).toBe(403);
    expect(right.status).toBe(201);
  });

  it('closes setup permanently once the owner exists', async () => {
    await setUpOwner(ctx);

    const status = await request(ctx.app).get('/api/setup/status');
    const second = await request(ctx.app)
      .post('/api/setup/owner')
      .set('X-AIPOS-Setup-Token', 'test-setup-token')
      .send({ ...OWNER, email: 'intruder@aipos.test' });

    expect(status.body).toEqual({ needsOwner: false });
    expect(second.status).toBe(409);
  });

  it('rejects a weak password', async () => {
    const res = await request(ctx.app)
      .post('/api/setup/owner')
      .set('X-AIPOS-Setup-Token', 'test-setup-token')
      .send({ ...OWNER, password: 'short' });

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/at least 12 characters/);
  });

  it('does not allow public sign-up', async () => {
    await setUpOwner(ctx);

    const res = await request(ctx.app)
      .post('/api/auth/sign-up/email')
      .set('Origin', TEST_ORIGIN)
      .send({ name: 'Stranger', email: 'stranger@aipos.test', password: 'stranger-password-1' });

    expect(res.status).toBeGreaterThanOrEqual(400);
    await expect(signIn(ctx.app, 'stranger@aipos.test', 'stranger-password-1')).rejects.toThrow(/sign-in failed/);
  });
});

describe('sign-in is required', () => {
  it('keeps the health check public', async () => {
    const res = await request(ctx.app).get('/api/health');

    expect(res.status).toBe(200);
  });

  it.each([
    ['get', '/api/workspace'],
    ['post', '/api/workspace/reset'],
    ['post', '/api/production/scripts/generate'],
    ['post', '/api/approvals/appr-1/decision'],
    ['post', '/api/providers/prov-flow/toggle'],
  ] as const)('refuses anonymous %s %s with 401', async (method, path) => {
    const res = await request(ctx.app)[method](path).send({});

    expect(res.status).toBe(401);
  });

  it('refuses a wrong password', async () => {
    await setUpOwner(ctx);

    await expect(signIn(ctx.app, OWNER.email, 'not-the-password')).rejects.toThrow(/sign-in failed/);
  });

  it('ends access after sign-out', async () => {
    const owner = await setUpOwner(ctx);

    await owner.post('/api/auth/sign-out').set('Origin', TEST_ORIGIN).send({});
    const res = await owner.get('/api/workspace');

    expect(res.status).toBe(401);
  });

  it('refuses writes from an untrusted origin', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/notifications/n-1/read').set('Origin', 'https://evil.example').send({});

    expect(res.status).toBe(403);
  });
});

describe('project isolation (ADR 0002)', () => {
  it('gives the owner every project', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.get('/api/workspace');

    expect(res.status).toBe(200);
    expect(res.body.projects).toHaveLength(8);
  });

  it('shows a member only their assigned project and its records', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor.get('/api/workspace');

    const ws = res.body;
    expect(ws.projects.map((p: { id: string }) => p.id)).toEqual(['proj-movie-01']);
    for (const key of ['scriptPackages', 'tasks', 'clipCandidates', 'trailerCuts', 'rightsRecords', 'costLedger', 'assets']) {
      for (const item of ws[key] as { projectId: string }[]) {
        expect(item.projectId, key).toBe('proj-movie-01');
      }
    }
    expect(ws.notifications).toEqual([]);
  });

  it('returns 404 when a member reads another project', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const own = await editor.get('/api/projects/proj-movie-01');
    const other = await editor.get('/api/projects/proj-doc-01');

    expect(own.status).toBe(200);
    expect(other.status).toBe(404);
  });

  it('refuses to generate a script in another project', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);
    const input = { ...SCRIPT_FIXTURE_INPUTS[1], providerId: 'demo' };

    const mine = await editor.post('/api/production/scripts/generate').send({ ...input, projectId: 'proj-movie-01' });
    const theirs = await editor.post('/api/production/scripts/generate').send({ ...input, projectId: 'proj-doc-01' });

    expect(mine.status).toBe(201);
    expect(theirs.status).toBe(404);
  });

  it('refuses to act on another project’s record by id', async () => {
    const owner = await setUpOwner(ctx);
    const docScript = (
      await owner
        .post('/api/production/scripts/generate')
        .send({ ...SCRIPT_FIXTURE_INPUTS[1], providerId: 'demo', projectId: 'proj-doc-01' })
    ).body.scriptPackage;
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor.post(`/api/production/scripts/${docScript.id}/evaluate`);

    expect(res.status).toBe(404);
  });

  it('requires projectId when generating a script', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/production/scripts/generate').send({ ...SCRIPT_FIXTURE_INPUTS[0], providerId: 'demo' });

    expect(res.status).toBe(400);
  });

  it('makes the creator a member of a project they create', async () => {
    await setUpOwner(ctx);
    const manager = await createMember(ctx, 'pm@aipos.test', 'production_manager', []);

    const created = await manager.post('/api/projects').send({
      title: 'New Pilot',
      division: 'production',
      vertical: 'movie',
      genreOrCategory: 'Drama',
      format: 'Pilot',
      budgetCapUsd: 500,
      summary: 'Test project',
    });
    const read = await manager.get(`/api/projects/${created.body.project.id}`);
    const ws = await manager.get('/api/workspace');

    expect(created.status).toBe(201);
    expect(created.body.workspace.projects.map((p: { id: string }) => p.id)).toEqual([created.body.project.id]);
    expect(read.status).toBe(200);
    expect(ws.body.projects).toHaveLength(1);
  });
});

describe('isolation edge cases (security review)', () => {
  const newProject = (title: string) => ({
    title,
    division: 'production',
    vertical: 'movie',
    genreOrCategory: 'Drama',
    format: 'Pilot',
    budgetCapUsd: 500,
    summary: 'Test project',
  });

  it('keeps audit events of a similarly named project hidden', async () => {
    await setUpOwner(ctx);
    const pm = await createMember(ctx, 'pm@aipos.test', 'production_manager', []);
    const other = await createMember(ctx, 'other@aipos.test', 'production_manager', []);
    const mine = (await pm.post('/api/projects').send(newProject('Night'))).body.project;
    const theirs = (await other.post('/api/projects').send(newProject('Night Shift'))).body.project;

    const ws = (await pm.get('/api/workspace')).body;

    expect(mine.isolationNamespace).not.toBe(theirs.isolationNamespace);
    expect(theirs.isolationNamespace.startsWith(mine.isolationNamespace)).toBe(false);
    expect(ws.auditEvents.length).toBeGreaterThan(0);
    for (const event of ws.auditEvents as { scope: string }[]) {
      expect(event.scope).toBe(mine.isolationNamespace);
    }
  });

  it('gives projects with the same title different codes and namespaces', async () => {
    const owner = await setUpOwner(ctx);

    const a = (await owner.post('/api/projects').send(newProject('Same Title'))).body.project;
    const b = (await owner.post('/api/projects').send(newProject('Same Title'))).body.project;

    expect(a.code).not.toBe(b.code);
    expect(a.isolationNamespace).not.toBe(b.isolationNamespace);
  });

  it('hides the Brain review queue and other projects’ knowledge from members', async () => {
    const owner = await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const full = (await owner.get('/api/workspace')).body;
    const scoped = (await editor.get('/api/workspace')).body;

    expect(full.submissions.length + full.proposals.length).toBeGreaterThan(0);
    expect(scoped.submissions).toEqual([]);
    expect(scoped.proposals).toEqual([]);
    for (const item of scoped.knowledgeLibrary as { targetProjectIds?: string[] }[]) {
      for (const id of item.targetProjectIds ?? []) expect(id).toBe('proj-movie-01');
    }
  });

  it('refuses a cross-site write even without an Origin header', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.patch('/api/projects/proj-movie-01/control').set('Sec-Fetch-Site', 'cross-site').send({ priority: 'high' });

    expect(res.status).toBe(403);
  });

  it('records the real client address, not a spoofed IP header', async () => {
    await setUpOwner(ctx);

    await request(ctx.app)
      .post('/api/auth/sign-in/email')
      .set('Origin', TEST_ORIGIN)
      .set('x-aipos-client-ip', '203.0.113.9')
      .set('x-forwarded-for', '198.51.100.7')
      .send({ email: OWNER.email, password: OWNER.password });
    const rows = await ctx.database.db.select({ ip: session.ipAddress }).from(session);

    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      expect(row.ip).toMatch(/^(127\.0\.0\.1|::1|::ffff:127\.0\.0\.1)$/);
    }
  });
});

describe('role permissions', () => {
  it.each([
    ['post', '/api/approvals/appr-1/decision', { decision: 'approved' }],
    ['post', '/api/providers/prov-flow/toggle', {}],
    ['post', '/api/workspace/reset', {}],
    ['post', '/api/brain/proposals/prop-1/decision', { decision: 'approved' }],
  ] as const)('refuses an editor %s %s with 403', async (method, path, body) => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor[method](path).send(body);

    expect(res.status).toBe(403);
  });

  it('lets a viewer read but not change their project', async () => {
    await setUpOwner(ctx);
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', ['proj-movie-01']);

    const read = await viewer.get('/api/workspace');
    const write = await viewer.patch('/api/projects/proj-movie-01/control').send({ priority: 'high' });

    expect(read.status).toBe(200);
    expect(write.status).toBe(403);
  });
});

describe('audit trail', () => {
  it('records the signed-in user as the actor, in memory and in the database', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'high' });
    await new Promise((resolve) => setTimeout(resolve, 50));
    const rows = await ctx.database.db
      .select({ actorLabel: auditEvent.actorLabel, action: auditEvent.action })
      .from(auditEvent);

    expect(res.body.workspace.auditEvents[0].actor).toBe(OWNER.name);
    expect(rows.map((r) => r.action)).toContain('OWNER_ACCOUNT_CREATED');
    expect(rows).toContainEqual({ actorLabel: OWNER.name, action: res.body.workspace.auditEvents[0].action });
  });

  it('blocks editing or deleting audit records', async () => {
    await setUpOwner(ctx);

    const update = await ctx.database.db.execute(sql`update audit_event set detail = 'changed'`).catch((e: Error) => e);
    const remove = await ctx.database.db.execute(sql`delete from audit_event`).catch((e: Error) => e);

    expect(String((update as Error).cause ?? update)).toMatch(/append-only/);
    expect(String((remove as Error).cause ?? remove)).toMatch(/append-only/);
  });
});
