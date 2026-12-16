import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createApp } from '../../server/app.ts';
import { workspaceRecord } from '../../server/db/schema.ts';
import { aiposStore, createFreshSeed } from '../../server/store.ts';
import { createTestApp, OWNER, setUpOwner, signIn, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

/** Starts a second server on the same database, as after a restart. */
async function restart(ctx: TestContext) {
  // Throw away the working copy so anything still shown must have come from the database.
  aiposStore.replaceState(createFreshSeed());
  const built = await createApp({
    db: ctx.database.db,
    isProduction: false,
    authSecret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: TEST_ORIGIN,
    trustedOrigins: [TEST_ORIGIN],
    setupToken: 'test-setup-token',
    rateLimit: false,
    storage: new LocalFileStorage(ctx.filesDir),
  });
  return signIn(built.app, OWNER.email, OWNER.password, ctx.ownerTotpUri);
}

describe('workspace content is stored in the database', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    ctx = await createTestApp();
  });

  afterEach(async () => {
    vi.restoreAllMocks();
    await ctx.close();
  });

  it('seeds the DEMO workspace into the database on first start', async () => {
    const rows = await ctx.database.db
      .select({ id: workspaceRecord.id })
      .from(workspaceRecord)
      .where(eq(workspaceRecord.collection, 'projects'));

    expect(rows.map((r) => r.id)).toContain('proj-movie-01');
  });

  it('keeps created projects and changes after a restart', async () => {
    const owner = await setUpOwner(ctx);
    const created = await owner
      .post('/api/projects')
      .send({ title: 'Survives Restart', division: 'production', vertical: 'documentary' });
    await owner.post('/api/tasks/tsk-101/control').send({ action: 'cancel' });

    const again = await restart(ctx);
    const ws = await again.get('/api/workspace');

    expect(created.status).toBe(201);
    expect(ws.body.projects.map((p: { title: string }) => p.title)).toContain('Survives Restart');
    expect(ws.body.tasks.find((t: { id: string }) => t.id === 'tsk-101').blocker).toBe('Cancelled by operator.');
  });

  it('keeps list order, newest first', async () => {
    const owner = await setUpOwner(ctx);
    await owner.post('/api/projects').send({ title: 'Older One', division: 'production', vertical: 'movie' });
    await owner.post('/api/projects').send({ title: 'Newer One', division: 'production', vertical: 'movie' });

    const again = await restart(ctx);
    const titles = (await again.get('/api/workspace')).body.projects.map((p: { title: string }) => p.title);

    expect(titles.indexOf('Newer One')).toBeLessThan(titles.indexOf('Older One'));
  });

  it('records which project a stored record belongs to', async () => {
    const [row] = await ctx.database.db
      .select({ projectId: workspaceRecord.projectId })
      .from(workspaceRecord)
      .where(and(eq(workspaceRecord.collection, 'tasks'), eq(workspaceRecord.id, 'tsk-101')));

    expect(row.projectId).toBeTruthy();
  });

  it('does not report or show a change that could not be saved', async () => {
    const owner = await setUpOwner(ctx);
    vi.spyOn(ctx.database.db, 'transaction').mockRejectedValueOnce(new Error('database unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await owner.post('/api/projects').send({ title: 'Never Saved', division: 'production', vertical: 'movie' });
    const ws = await owner.get('/api/workspace');

    expect(res.status).toBe(500);
    expect(ws.body.projects.map((p: { title: string }) => p.title)).not.toContain('Never Saved');
  });

  it('a failed save does not undo another write that was made at the same time', async () => {
    const owner = await setUpOwner(ctx);
    vi.spyOn(ctx.database.db, 'transaction').mockRejectedValueOnce(new Error('database unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Either request may reach the save queue first; the one that does is the one whose save fails.
    const titlesSent = ['Project One', 'Project Two'];
    const replies = await Promise.all(
      titlesSent.map((title) => owner.post('/api/projects').send({ title, division: 'production', vertical: 'movie' }))
    );
    const titleWithStatus = (status: number) => titlesSent.filter((_, i) => replies[i].status === status);
    const again = await restart(ctx);
    const titles = (await again.get('/api/workspace')).body.projects.map((p: { title: string }) => p.title);

    expect(replies.map((r) => r.status).sort()).toEqual([201, 500]);
    expect(titles).toContain(titleWithStatus(201)[0]);
    expect(titles).not.toContain(titleWithStatus(500)[0]);
  });

  it('a repeated record id does not stop later changes from being saved', async () => {
    const owner = await setUpOwner(ctx);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const state = aiposStore.rawState();
    state.notifications.push({ ...state.notifications[0] });

    const res = await owner.post('/api/tasks/tsk-101/control').send({ action: 'cancel' });
    const again = await restart(ctx);
    const ws = (await again.get('/api/workspace')).body;

    expect(res.status).toBe(200);
    expect(ws.tasks.find((t: { id: string }) => t.id === 'tsk-101').blocker).toBe('Cancelled by operator.');
  });

  it('shows audit entries from the audit table after a restart, including the reset', async () => {
    const owner = await setUpOwner(ctx);
    await owner.post('/api/workspace/reset').send({});

    const again = await restart(ctx);
    const actions = (await again.get('/api/workspace')).body.auditEvents.map((e: { action: string }) => e.action);

    expect(actions).toContain('DEMO_WORKSPACE_RESET');
  });

  it('reset puts back the DEMO content and removes created projects', async () => {
    const owner = await setUpOwner(ctx);
    await owner.post('/api/projects').send({ title: 'Removed By Reset', division: 'production', vertical: 'movie' });
    await owner.post('/api/workspace/reset').send({});

    const again = await restart(ctx);
    const titles = (await again.get('/api/workspace')).body.projects.map((p: { title: string }) => p.title);

    expect(titles).not.toContain('Removed By Reset');
    expect(titles.length).toBe(createFreshSeed().projects.length);
  });
});

it('a server on another database does not see this workspace content', async () => {
  const a = await createTestApp();
  const owner = await setUpOwner(a);
  await owner.post('/api/projects').send({ title: 'Only In A', division: 'production', vertical: 'movie' });
  const b = await createTestApp();
  const other = await setUpOwner(b);

  const titles = (await other.get('/api/workspace')).body.projects.map((p: { title: string }) => p.title);

  expect(titles).not.toContain('Only In A');
  await a.close();
  await b.close();
});
