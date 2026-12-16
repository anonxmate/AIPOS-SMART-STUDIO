import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createApp, type AiposApp } from '../../server/app.ts';
import { createTestApp, OWNER, setUpOwner, signIn, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

/** Two servers on one database, as when a host runs several copies of the app. */
describe('two servers sharing one database', () => {
  let ctx: TestContext;
  let serverB: AiposApp;
  let onA: Awaited<ReturnType<typeof setUpOwner>>;
  let onB: Awaited<ReturnType<typeof signIn>>;

  beforeEach(async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    ctx = await createTestApp();
    onA = await setUpOwner(ctx);
    serverB = await createApp({
      db: ctx.database.db,
      isProduction: false,
      authSecret: 'test-secret-that-is-at-least-32-characters-long',
      baseURL: TEST_ORIGIN,
      trustedOrigins: [TEST_ORIGIN],
      rateLimit: false,
      storage: new LocalFileStorage(ctx.filesDir),
    });
    onB = await signIn(serverB.app, OWNER.email, OWNER.password, ctx.ownerTotpUri);
  });

  afterEach(async () => {
    await ctx.close();
  });

  const newProject = (title: string) => ({ title, division: 'production', vertical: 'movie' });
  const titles = async (agent: typeof onB) =>
    ((await agent.get('/api/workspace')).body.projects as { title: string }[]).map((p) => p.title);
  const version = async (agent: typeof onB) => Number((await agent.get('/api/workspace')).headers['x-aipos-workspace-version']);

  it('shows a change made on one server on the other straight away', async () => {
    const created = await onA.post('/api/projects').send(newProject('Made On A'));

    expect(await titles(onB)).toContain('Made On A');
    expect((await onB.get(`/api/projects/${created.body.project.id}`)).status).toBe(200);
    expect((await onB.get('/api/workspace')).body.auditEvents[0].action).toBe(
      (await onA.get('/api/workspace')).body.auditEvents[0].action
    );
  });

  it('keeps changes made in turn on both servers', async () => {
    await onA.post('/api/projects').send(newProject('First On A'));
    await onB.post('/api/projects').send(newProject('Second On B'));
    await onA.patch('/api/projects/proj-movie-01/control').send({ status: 'paused' });

    for (const agent of [onA, onB]) {
      expect(await titles(agent)).toEqual(expect.arrayContaining(['First On A', 'Second On B']));
      const movie = (await agent.get('/api/projects/proj-movie-01')).body.project;
      expect(movie.status).toBe('paused');
    }
  });

  it('counts versions together, so a browser can tell that the other server changed something', async () => {
    const start = await version(onA);

    const first = await onA.patch('/api/projects/proj-movie-01/control').send({ priority: 'high' });
    const second = await onB.patch('/api/projects/proj-movie-01/control').send({ priority: 'low' });
    await onB.post('/api/admin/invitations').send({ email: 'new@aipos.test', role: 'viewer', projectIds: ['proj-movie-01'] });

    expect(first.body).toMatchObject({ baseVersion: start, version: start + 1 });
    expect(second.body).toMatchObject({ baseVersion: start + 1, version: start + 2 });
    expect(await version(onA)).toBe(start + 3);
  });

  it('refuses a change when the other server saved first, and loses nothing', async () => {
    const services = ctx.app.locals.services;
    ctx.app.locals.services = {
      ...services,
      // While A is still working on its change, B saves one.
      onProjectCreated: async () => {
        expect((await onB.post('/api/projects').send(newProject('B Was Faster'))).status).toBe(201);
      },
    };

    const late = await onA.post('/api/projects').send(newProject('A Came Second'));
    ctx.app.locals.services = services;

    expect(late.status).toBe(409);
    expect(late.body).not.toHaveProperty('changes');
    for (const agent of [onA, onB]) {
      const shown = await titles(agent);
      expect(shown).toContain('B Was Faster');
      expect(shown).not.toContain('A Came Second');
    }
    const audit = (await onA.get('/api/workspace')).body.auditEvents as { detail: string }[];
    expect(audit.some((e) => e.detail.includes('A Came Second'))).toBe(false);
    expect((await onA.post('/api/projects').send(newProject('A Tries Again'))).status).toBe(201);
  });

  it('does not show a change to others before it is saved', async () => {
    const services = ctx.app.locals.services;
    let seenDuring: string[] = [];
    ctx.app.locals.services = {
      ...services,
      onProjectCreated: async (...args: unknown[]) => {
        seenDuring = await titles(onA);
        await services.onProjectCreated(...args);
      },
    };

    const res = await onA.post('/api/projects').send(newProject('Not Yet Saved'));

    expect(res.status).toBe(201);
    expect(seenDuring).not.toContain('Not Yet Saved');
    expect(await titles(onA)).toContain('Not Yet Saved');
  });
});
