import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp, type AppOptions } from '../../server/app.ts';
import { loadServerConfig } from '../../server/config.ts';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createTestApp, OWNER, setUpOwner, signIn, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

const SECRET = 'test-secret-that-is-at-least-32-characters-long';

let withCodes: TestContext;
const reopen = async (overrides: Partial<AppOptions>) =>
  (
    await createApp({
      db: withCodes.database.db,
      isProduction: false,
      authSecret: SECRET,
      baseURL: TEST_ORIGIN,
      trustedOrigins: [TEST_ORIGIN],
      rateLimit: false,
      storage: new LocalFileStorage(withCodes.filesDir),
      ...overrides,
    })
  ).app;

beforeAll(async () => {
  withCodes = await createTestApp();
  await setUpOwner(withCodes);
});
afterAll(() => withCodes.close());

describe('running without sign-in codes', () => {
  it('signs the Owner in with the password alone, and says two-step sign-in is off', async () => {
    const owner = await signIn(await reopen({ signInCodes: false }), OWNER.email, OWNER.password);

    expect((await owner.get('/api/workspace')).status).toBe(200);
    expect((await owner.get('/api/admin/members')).body.members[0].mfaEnrolled).toBe(false);
  });

  it('still refuses a wrong password', async () => {
    await expect(signIn(await reopen({ signInCodes: false }), OWNER.email, 'wrong-password-123')).rejects.toThrow('401');
  });

  it('asks for the code again, and drops the earlier sign-in, once codes are back on', async () => {
    const signedIn = await request(await reopen({ signInCodes: false }))
      .post('/api/auth/sign-in/email')
      .set('Origin', TEST_ORIGIN)
      .send({ email: OWNER.email, password: OWNER.password });
    const cookie = signedIn.get('Set-Cookie')!.map((c) => c.split(';')[0]).join('; ');
    const app = await reopen({});

    expect((await request(app).get('/api/me').set('Cookie', cookie)).status).toBe(401);
    await expect(signIn(app, OWNER.email, OWNER.password)).rejects.toThrow('needs a two-step code');
  });

  it('happens only on this computer, never in production or on a public address', async () => {
    const env = { AIPOS_FILES_DIR: path.join(os.tmpdir(), 'aipos-unused'), BETTER_AUTH_SECRET: SECRET };
    const production = { ...env, NODE_ENV: 'production', BETTER_AUTH_URL: 'http://localhost:3000', DATABASE_URL: 'postgres://db.example/aipos' };

    expect(loadServerConfig(env).signInCodes).toBe(false);
    expect(loadServerConfig(env, ['--sign-in-codes']).signInCodes).toBe(true);
    expect(loadServerConfig(production).signInCodes).toBe(true);
    expect(loadServerConfig({ ...env, APP_URL: 'https://studio.example' }).signInCodes).toBe(true);
    await expect(reopen({ signInCodes: false, isProduction: true })).rejects.toThrow('production');
  });
});
