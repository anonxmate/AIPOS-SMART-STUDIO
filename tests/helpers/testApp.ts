import request from 'supertest';
import type { Express } from 'express';
import { createApp, type AiposApp } from '../../server/app.ts';
import { openDatabase, type DatabaseHandle } from '../../server/db/client.ts';
import { addProjectMember, DEFAULT_WORKSPACE_ID } from '../../server/access/directory.ts';
import { createAccount } from '../../server/auth/accounts.ts';
import type { WorkspaceRole } from '../../server/access/roles.ts';

export const TEST_ORIGIN = 'http://localhost:3000';
export const OWNER = { name: 'Test Owner', email: 'owner@aipos.test', password: 'owner-password-123' };

export interface TestContext extends AiposApp {
  database: DatabaseHandle;
  close: () => Promise<void>;
}

/** Fresh app on an in-memory database. Nothing is shared between calls. */
export async function createTestApp(): Promise<TestContext> {
  const database = await openDatabase('memory://');
  const built = await createApp({
    db: database.db,
    isProduction: false,
    authSecret: 'test-secret-that-is-at-least-32-characters-long',
    baseURL: TEST_ORIGIN,
    trustedOrigins: [TEST_ORIGIN],
    setupToken: 'test-setup-token',
    rateLimit: false,
  });
  return { ...built, database, close: () => database.close() };
}

/** Signs in through the real auth endpoint and returns a cookie-carrying agent. */
export async function signIn(app: Express, email: string, password: string) {
  const agent = request.agent(app);
  const res = await agent
    .post('/api/auth/sign-in/email')
    .set('Origin', TEST_ORIGIN)
    .send({ email, password });
  if (res.status !== 200) {
    throw new Error(`sign-in failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return agent;
}

export async function setUpOwner(ctx: TestContext) {
  const res = await request(ctx.app)
    .post('/api/setup/owner')
    .set('X-AIPOS-Setup-Token', 'test-setup-token')
    .send(OWNER);
  if (res.status !== 201) {
    throw new Error(`owner setup failed (${res.status}): ${JSON.stringify(res.body)}`);
  }
  return signIn(ctx.app, OWNER.email, OWNER.password);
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
