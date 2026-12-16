import { sql } from 'drizzle-orm';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createApp, type AiposApp } from '../../server/app.ts';
import { dumpDatabase } from '../../server/backup/databaseDump.ts';
import { requestCount } from '../../server/db/schema.ts';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createTestApp, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

/** Limits must hold for the whole service, not once per copy of the server. */
describe('request limits on two servers sharing one database', () => {
  let ctx: TestContext;
  let serverB: AiposApp;

  beforeEach(async () => {
    ctx = await createTestApp({ rateLimit: true });
    serverB = await createApp({
      db: ctx.database.db,
      isProduction: false,
      authSecret: 'test-secret-that-is-at-least-32-characters-long',
      baseURL: TEST_ORIGIN,
      trustedOrigins: [TEST_ORIGIN],
      setupToken: 'test-setup-token',
      storage: new LocalFileStorage(ctx.filesDir),
    });
  });

  afterEach(() => ctx.close());

  const server = (i: number) => (i % 2 === 0 ? ctx.app : serverB.app);
  const statuses = async (times: number, send: (i: number) => request.Test) => {
    const seen: number[] = [];
    for (let i = 0; i < times; i += 1) seen.push((await send(i)).status);
    return seen;
  };
  const guess = (i: number) =>
    request(server(i))
      .post('/api/auth/sign-in/email')
      .set('Origin', TEST_ORIGIN)
      .send({ email: 'nobody@aipos.test', password: 'not-the-right-password' });

  it('slows down password guesses spread over both servers, then allows them again', async () => {
    expect(await statuses(3, guess)).toEqual([401, 401, 401]);

    for (const i of [0, 1]) {
      const refused = await guess(i);
      expect(refused.status).toBe(429);
      expect(Number(refused.headers['x-retry-after'])).toBeGreaterThan(0);
      expect(Number(refused.headers['x-retry-after'])).toBeLessThanOrEqual(10);
    }

    await ctx.database.db.update(requestCount).set({ expiresAt: sql`now() - interval '1 second'` });
    expect((await guess(1)).status).toBe(401);
  });

  it('counts Owner setup tries together', async () => {
    const trySetup = (i: number) => request(server(i)).post('/api/setup/owner').set('X-AIPOS-Setup-Token', 'wrong').send({});

    const seen = await statuses(7, trySetup);

    expect(seen.slice(0, 5)).not.toContain(429);
    expect(seen.slice(5)).toEqual([429, 429]);
  });

  it('counts invitation and upload requests together, each on its own count', async () => {
    const invitation = (i: number) => request(server(i)).get('/api/invitations/unknown-token');
    const upload = (i: number) => request(server(i)).post('/api/projects/proj-movie-01/assets/uploads').set('Origin', TEST_ORIGIN).send({});

    const invitations = await statuses(31, invitation);
    expect(invitations.slice(0, 30)).not.toContain(429);
    expect(invitations[30]).toBe(429);

    const uploads = await statuses(181, upload);
    expect(uploads.slice(0, 180)).not.toContain(429);
    expect(uploads[180]).toBe(429);
  });

  it('answers a very long sign-in path without a server error', async () => {
    const res = await request(ctx.app).get(`/api/auth/${'x'.repeat(6_000)}`);
    expect(res.status).toBe(404);
  });

  it('leaves the counts out of a backup', async () => {
    await guess(0);
    const dump = await dumpDatabase(ctx.database.db);
    expect(dump.tables.map((t) => t.name)).not.toContain('request_count');
  });
});
