import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

let ctx: TestContext;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
});

afterEach(async () => {
  await ctx.close();
});

const NEW_PROJECT = {
  title: 'Changes Test Film',
  division: 'production',
  vertical: 'movie',
  genreOrCategory: 'Drama',
  format: 'Short',
  budgetCapUsd: 0,
  summary: 'Created by the write-changes test.',
};

describe('write responses carry only what changed (M1)', () => {
  it('answers with the changed lists only, not the whole workspace', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'high' });

    expect(res.status).toBe(200);
    expect(res.body).not.toHaveProperty('workspace');
    expect(Object.keys(res.body.changes)).toEqual(expect.arrayContaining(['projects', 'auditEvents']));
    for (const untouched of ['characters', 'scripts', 'knowledgeLibrary', 'roles', 'providers']) {
      expect(res.body.changes, untouched).not.toHaveProperty(untouched);
    }
  });

  it('applied to the view from before, gives exactly the view from after', async () => {
    const owner = await setUpOwner(ctx);
    const before = (await owner.get('/api/workspace')).body;

    const writes = [
      await owner.patch('/api/projects/proj-movie-01/control').send({ status: 'paused' }),
      await owner.post('/api/tasks/tsk-101/control').send({ action: 'retry' }),
      await owner.post('/api/projects').send(NEW_PROJECT),
    ];
    let merged = before;
    for (const w of writes) {
      expect(w.status).toBeLessThan(300);
      merged = { ...merged, ...w.body.changes };
    }
    const after = (await owner.get('/api/workspace')).body;

    expect(merged).toEqual(after);
  });

  it('never carries another project’s records to a member', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

    const res = await editor.patch('/api/projects/proj-movie-01/control').send({ priority: 'low' });

    expect(res.status).toBe(200);
    expect(res.body.changes.projects.map((p: { id: string }) => p.id)).toEqual(['proj-movie-01']);
    expect(JSON.stringify(res.body)).not.toContain('proj-doc-01');
  });

  it('includes a project the caller just created', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/projects').send(NEW_PROJECT);

    expect(res.status).toBe(201);
    expect(res.body.changes.projects[0].id).toBe(res.body.project.id);
  });

  it('leaves refusals unchanged', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'urgent' });

    expect(res.status).toBe(400);
    expect(res.body).not.toHaveProperty('changes');
  });
});

describe('workspace version on replies (M1)', () => {
  const VERSION = 'x-aipos-workspace-version';

  it('tells the client which version a change was built on and which it produced', async () => {
    const owner = await setUpOwner(ctx);
    const start = Number((await owner.get('/api/workspace')).headers[VERSION]);

    const first = await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'high' });
    const second = await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'low' });

    expect(first.body).toMatchObject({ baseVersion: start, version: start + 1 });
    expect(second.body).toMatchObject({ baseVersion: start + 1, version: start + 2 });
    expect(Number(second.headers[VERSION])).toBe(start + 2);
    expect(Number((await owner.get('/api/workspace')).headers[VERSION])).toBe(start + 2);
  });

  it('moves on when access changes, so a member’s older view is not merged into', async () => {
    const owner = await setUpOwner(ctx);
    const start = Number((await owner.get('/api/workspace')).headers[VERSION]);

    const invite = await owner
      .post('/api/admin/invitations')
      .send({ email: 'new@aipos.test', role: 'editor', projectIds: ['proj-movie-01'] });

    expect(invite.status).toBeLessThan(300);
    expect(Number((await owner.get('/api/workspace')).headers[VERSION])).toBe(start + 1);
  });

  it('does not move on a refused change', async () => {
    const owner = await setUpOwner(ctx);
    const start = Number((await owner.get('/api/workspace')).headers[VERSION]);

    await owner.patch('/api/projects/proj-movie-01/control').send({ priority: 'urgent' });

    expect(Number((await owner.get('/api/workspace')).headers[VERSION])).toBe(start);
  });
});
