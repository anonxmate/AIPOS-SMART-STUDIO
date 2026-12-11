import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMember, createTestApp, setUpOwner, setUpOwnerWithoutMfa, type TestContext } from '../helpers/testApp.ts';

let ctx: TestContext;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
});

afterEach(async () => {
  await ctx.close();
});

describe('GET /api/collections/:name (scoped reads, M1)', () => {
  it('returns one list with the same content as the workspace snapshot', async () => {
    const owner = await setUpOwner(ctx);

    const tasks = await owner.get('/api/collections/tasks');
    const snapshot = await owner.get('/api/workspace');

    expect(tasks.status).toBe(200);
    expect(tasks.body).toEqual({ name: 'tasks', items: snapshot.body.tasks });
  });

  it('narrows a project list to one project when projectId is given', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.get('/api/collections/tasks?projectId=proj-movie-01');

    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    for (const item of res.body.items as { projectId: string }[]) expect(item.projectId).toBe('proj-movie-01');
  });

  it('gives a member only records of their own projects', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    for (const name of ['projects', 'tasks', 'scriptPackages', 'clipCandidates', 'rightsRecords', 'costLedger', 'assets']) {
      const res = await editor.get(`/api/collections/${name}`);
      expect(res.status, name).toBe(200);
      for (const item of res.body.items as { id: string; projectId?: string }[]) {
        expect(item.projectId ?? item.id, name).toBe('proj-movie-01');
      }
    }
  });

  it('answers 404 when a member asks for another project, the same as for one that does not exist', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const other = await editor.get('/api/collections/tasks?projectId=proj-doc-01');
    const missing = await editor.get('/api/collections/tasks?projectId=proj-nope');

    expect(other.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(other.body).toEqual(missing.body);
  });

  it('hides the Brain review queue from members, as the snapshot does', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const proposals = await editor.get('/api/collections/proposals');
    const submissions = await editor.get('/api/collections/submissions');

    expect(proposals.body.items).toEqual([]);
    expect(submissions.body.items).toEqual([]);
  });

  it('refuses unknown names and projectId on workspace-wide lists', async () => {
    const owner = await setUpOwner(ctx);

    const unknown = await owner.get('/api/collections/users');
    const proto = await owner.get('/api/collections/__proto__');
    const wide = await owner.get('/api/collections/providers?projectId=proj-movie-01');
    const repeated = await owner.get('/api/collections/tasks?projectId=a&projectId=b');

    expect(unknown.status).toBe(404);
    expect(proto.status).toBe(404);
    expect(wide.status).toBe(400);
    expect(repeated.status).toBe(400);
  });

  it('needs a signed-in user who has finished two-step setup', async () => {
    const pending = await setUpOwnerWithoutMfa(ctx);

    const res = await pending.get('/api/collections/tasks');

    expect(res.status).toBe(403);
    expect(res.body.code).toBe('MFA_SETUP_REQUIRED');
  });
});
