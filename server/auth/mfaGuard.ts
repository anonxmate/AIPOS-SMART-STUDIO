import { eq } from 'drizzle-orm';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import type { AiposDatabase } from '../db/client.ts';
import { workspaceMember } from '../db/schema.ts';
import { isWorkspaceRole, roleRequiresMfa } from '../access/roles.ts';

/**
 * Two-factor endpoints that need only a password-authenticated session. For roles that must
 * use two-step sign-in they would let a stolen session plus password turn MFA off or copy the
 * authenticator secret, so they are refused. Recovery is an operator procedure, not an HTTP call.
 */
export const MFA_LOCKED_PATHS: readonly string[] = [
  '/two-factor/disable',
  '/two-factor/get-totp-uri',
  '/two-factor/generate-backup-codes',
];

async function userRequiresMfa(db: AiposDatabase, userId: string): Promise<boolean> {
  const rows = await db.select({ role: workspaceMember.role }).from(workspaceMember).where(eq(workspaceMember.userId, userId));
  return rows.some((r) => isWorkspaceRole(r.role) && roleRequiresMfa(r.role));
}

/** Better Auth `hooks.before`: no trusted-device bypass, and no MFA changes for MFA-required roles. */
export function createMfaGuard(db: AiposDatabase) {
  return createAuthMiddleware(async (ctx) => {
    const path = ctx.path ?? '';
    if (path.startsWith('/two-factor/verify-') && (ctx.body as { trustDevice?: unknown } | undefined)?.trustDevice) {
      throw new APIError('BAD_REQUEST', { message: 'Remembering this device is not allowed. Enter a code each time.' });
    }
    if (MFA_LOCKED_PATHS.includes(path)) {
      const session = await getSessionFromCtx(ctx);
      if (session && (await userRequiresMfa(db, session.user.id))) {
        throw new APIError('FORBIDDEN', { message: 'Two-step sign-in cannot be changed for this role.' });
      }
    }
  });
}
