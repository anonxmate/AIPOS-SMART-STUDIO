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

describe('GET /api/projects/:id (one project and its records, M1)', () => {
  const PROJECT_LISTS = [
    'planSteps', 'assets', 'characters', 'scripts', 'scriptPackages', 'trailerCuts', 'campaignItems',
    'facelessTopics', 'documentarySources', 'clipCandidates', 'tasks', 'rightsRecords', 'costLedger',
  ] as const;

  it('returns exactly that project’s records, as the workspace snapshot holds them', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.get('/api/projects/proj-movie-01');
    const snapshot = (await owner.get('/api/workspace')).body;

    expect(res.status).toBe(200);
    expect(res.body.project).toEqual(snapshot.projects.find((p: { id: string }) => p.id === 'proj-movie-01'));
    for (const name of PROJECT_LISTS) {
      expect(res.body[name], name).toEqual(
        snapshot[name].filter((item: { projectId: string }) => item.projectId === 'proj-movie-01')
      );
    }
    expect(res.body.approvals).toEqual(
      snapshot.approvals.filter((a: { linkedEntityId?: string }) => a.linkedEntityId === 'proj-movie-01')
    );
    expect(res.body.tasks.length).toBeGreaterThan(0);
  });

  it('never carries another project’s records or the workspace-wide lists', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor.get('/api/projects/proj-movie-01');

    expect(res.status).toBe(200);
    for (const name of PROJECT_LISTS) {
      for (const item of res.body[name] as { projectId: string }[]) expect(item.projectId, name).toBe('proj-movie-01');
    }
    for (const wide of ['projects', 'auditEvents', 'proposals', 'submissions', 'providers', 'roles']) {
      expect(res.body, wide).not.toHaveProperty(wide);
    }
    expect(JSON.stringify(res.body)).not.toContain('proj-doc-01');
  });

  it('answers another project and a missing one with the same 404', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const other = await editor.get('/api/projects/proj-doc-01');
    const missing = await editor.get('/api/projects/proj-nope');

    expect(other.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(other.body).toEqual(missing.body);
  });
});

describe('GET /api/collections?names= (several lists in one request, M1)', () => {
  it('returns each named list exactly as the workspace snapshot holds it', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.get('/api/collections?names=tasks,projects,providers');
    const snapshot = (await owner.get('/api/workspace')).body;

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ lists: { tasks: snapshot.tasks, projects: snapshot.projects, providers: snapshot.providers } });
  });

  it('scopes every list for a member, as the snapshot does', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor.get('/api/collections?names=projects,tasks,proposals,clipCandidates');

    expect(res.status).toBe(200);
    expect(res.body.lists.projects.map((p: { id: string }) => p.id)).toEqual(['proj-movie-01']);
    expect(res.body.lists.proposals).toEqual([]);
    expect(JSON.stringify(res.body)).not.toContain('proj-doc-01');
  });

  it('refuses a missing, unknown, repeated or oversized name list', async () => {
    const owner = await setUpOwner(ctx);

    for (const query of ['', '?names=', '?names=tasks,users', '?names=__proto__', '?names=tasks,tasks', '?names=a&names=b', `?names=${'x'.repeat(600)}`]) {
      const res = await owner.get(`/api/collections${query}`);
      expect(res.status, query).toBe(400);
    }
  });

  it('needs a signed-in user who has finished two-step setup', async () => {
    const pending = await setUpOwnerWithoutMfa(ctx);

    const res = await pending.get('/api/collections?names=tasks');

    expect(res.status).toBe(403);
  });
});
