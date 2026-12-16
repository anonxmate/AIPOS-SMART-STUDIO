import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { base32 } from '@better-auth/utils/base32';
import { createOTP } from '@better-auth/utils/otp';
import type { Express } from 'express';
import { createApp, type AiposApp, type AppOptions } from '../../server/app.ts';
import { openDatabase, type DatabaseHandle } from '../../server/db/client.ts';
import { addProjectMember, DEFAULT_WORKSPACE_ID } from '../../server/access/directory.ts';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createAccount } from '../../server/auth/accounts.ts';
import type { WorkspaceRole } from '../../server/access/roles.ts';

export const TEST_ORIGIN = 'http://localhost:3000';
export const OWNER = { name: 'Test Owner', email: 'owner@aipos.test', password: 'owner-password-123' };

export interface TestContext extends AiposApp {
  database: DatabaseHandle;
  filesDir: string;
  /** Set by setUpOwner(): the Owner's authenticator, for signing in again. */
  ownerTotpUri?: string;
  close: () => Promise<void>;
}

/** Fresh app on an in-memory database. Nothing is shared between calls. */
export async function createTestApp(overrides: Partial<AppOptions> = {}): Promise<TestContext> {
  const filesDir = fs.mkdtempSync(path.join(os.tmpdir(), 'aipos-files-'));
  const database = await openDatabase('memory://');
  const built = await createApp({
    db: database.db,
    isProduction: false,
    authSecret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: TEST_ORIGIN,
    trustedOrigins: [TEST_ORIGIN],
    setupToken: 'test-setup-token',
    rateLimit: false,
    storage: new LocalFileStorage(filesDir),
    ...overrides,
  });
  return {
    ...built,
    database,
    filesDir,
    close: async () => {
      await database.close();
      fs.rmSync(filesDir, { recursive: true, force: true });
    },
  };
}

/** Current 6-digit code for an authenticator secret taken from an otpauth:// URI. */
export async function totpCode(totpUri: string): Promise<string> {
  const secret = new URL(totpUri).searchParams.get('secret');
  if (!secret) throw new Error('otpauth URI has no secret');
  return createOTP(base32.decode(secret)).totp();
}

/**
 * Signs in through the real auth endpoints and returns a cookie-carrying agent.
 * When the account has two-step sign-in, pass its otpauth URI to answer the code prompt.
 */
export async function signIn(app: Express, email: string, password: string, totpUri?: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/auth/sign-in/email').set('Origin', TEST_ORIGIN).send({ email, password });
  if (res.status !== 200) {
    throw new Error(`sign-in failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  if (res.body?.twoFactorRedirect) {
    if (!totpUri) throw new Error('sign-in needs a two-step code but no authenticator was given');
    const verify = await agent
      .post('/api/auth/two-factor/verify-totp')
      .set('Origin', TEST_ORIGIN)
      .send({ code: await totpCode(totpUri) });
    if (verify.status !== 200) {
      throw new Error(`two-step verification failed (${verify.status}): ${JSON.stringify(verify.body)}`);
    }
  }
  return agent;
}

/** Turns on authenticator-app sign-in for the agent's user and returns the otpauth URI and backup codes. */
export async function enrolMfa(agent: ReturnType<typeof request.agent>, password: string) {
  const enable = await agent.post('/api/auth/two-factor/enable').set('Origin', TEST_ORIGIN).send({ password });
  if (enable.status !== 200) throw new Error(`enable 2FA failed (${enable.status}): ${JSON.stringify(enable.body)}`);
  const { totpURI, backupCodes } = enable.body as { totpURI: string; backupCodes: string[] };
  const verify = await agent
    .post('/api/auth/two-factor/verify-totp')
    .set('Origin', TEST_ORIGIN)
    .send({ code: await totpCode(totpURI) });
  if (verify.status !== 200) throw new Error(`verify 2FA failed (${verify.status}): ${JSON.stringify(verify.body)}`);
  return { totpURI, backupCodes };
}

/** Creates the Owner via first-run setup without completing two-step setup. */
export async function setUpOwnerWithoutMfa(ctx: TestContext) {
  const res = await request(ctx.app)
    .post('/api/setup/owner')
    .set('X-AIPOS-Setup-Token', 'test-setup-token')
    .send(OWNER);
  if (res.status !== 201) {
    throw new Error(`owner setup failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return signIn(ctx.app, OWNER.email, OWNER.password);
}

/** Creates the Owner and completes two-step setup; the agent is fully signed in. */
export async function setUpOwner(ctx: TestContext) {
  const agent = await setUpOwnerWithoutMfa(ctx);
  ctx.ownerTotpUri = (await enrolMfa(agent, OWNER.password)).totpURI;
  return agent;
}

/** Creates a non-owner user with a role and project assignments, and signs them in. */
export async function createMember(ctx: TestContext, email: string, role: WorkspaceRole, projectIds: string[]) {
  const password = 'member-password-123';
  const created = await createAccount(
    ctx.auth,
    ctx.database.db,
    { name: `Member ${email}`, email, password },
    DEFAULT_WORKSPACE_ID,
    role
  );
  for (const projectId of projectIds) {
    await addProjectMember(ctx.database.db, projectId, created.id);
  }
  return signIn(ctx.app, email, password);
}
