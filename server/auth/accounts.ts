import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { user } from '../db/schema.ts';
import type { AiposDatabase } from '../db/client.ts';
import { setWorkspaceRole } from '../access/directory.ts';
import type { WorkspaceRole } from '../access/roles.ts';
import { MIN_PASSWORD_LENGTH, type AiposAuth } from './auth.ts';

export const newAccountSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters.').max(80),
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  password: z
    .string()
    .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`)
    .max(256),
});

export type NewAccount = z.infer<typeof newAccountSchema>;

export class AccountExistsError extends Error {
  constructor() {
    super('An account with this email already exists.');
  }
}

/**
 * Creates an email/password user and gives them a workspace role.
 * Mirrors Better Auth's own sign-up (sign-up.mjs) because public sign-up is disabled.
 */
export async function createAccount(
  auth: AiposAuth,
  db: AiposDatabase,
  input: NewAccount,
  workspaceId: string,
  role: WorkspaceRole
): Promise<{ id: string; email: string; name: string }> {
  const ctx = await auth.$context;
  if (await ctx.internalAdapter.findUserByEmail(input.email)) {
    throw new AccountExistsError();
  }

  const hash = await ctx.password.hash(input.password);
  const created = await ctx.internalAdapter.createUser(
    { email: input.email, name: input.name, emailVerified: false },
    { method: 'email-password' }
  );
  try {
    await ctx.internalAdapter.linkAccount({
      userId: created.id,
      providerId: 'credential',
      accountId: created.id,
      password: hash,
    });
    await setWorkspaceRole(db, workspaceId, created.id, role);
  } catch (err) {
    // Remove the half-created user so the same email can be used again (rows cascade).
    await db.delete(user).where(eq(user.id, created.id));
    throw err;
  }

  return { id: created.id, email: created.email, name: created.name };
}
