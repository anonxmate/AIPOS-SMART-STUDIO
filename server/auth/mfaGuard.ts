import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { APIError, createAuthMiddleware, getSessionFromCtx } from 'better-auth/api';
import type { AiposDatabase } from '../db/client.ts';
import { workspaceMember } from '../db/schema.ts';
import { DEFAULT_WORKSPACE_ID, recordAudit } from '../access/directory.ts';
import { isWorkspaceRole, ROLE_LABELS, roleRequiresMfa } from '../access/roles.ts';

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

/** Two-factor endpoints whose outcome is written to the audit log. */
const AUDITED_PATHS: Readonly<Record<string, string>> = {
  '/two-factor/enable': 'authenticator setup started',
  '/two-factor/verify-totp': 'authenticator code',
  '/two-factor/verify-backup-code': 'backup code',
};

const MFA_SCOPE = 'global://workspace/security';
/** Rejected codes with no identifiable user are recorded at most once per window (Better Auth limits attempts). */
const UNIDENTIFIED_WINDOW_MS = 60_000;
let lastUnidentifiedRecordAt = 0;

interface Actor {
  userId: string;
  name: string;
}

async function membershipOf(db: AiposDatabase, userId: string) {
  const rows = await db
    .select({ workspaceId: workspaceMember.workspaceId, role: workspaceMember.role })
    .from(workspaceMember)
    .where(eq(workspaceMember.userId, userId));
  return rows.filter((r) => isWorkspaceRole(r.role));
}

async function audit(db: AiposDatabase, actor: Actor | null, action: string, outcome: 'allowed' | 'denied', detail: string) {
  const membership = actor ? (await membershipOf(db, actor.userId))[0] : undefined;
  const role = membership && isWorkspaceRole(membership.role) ? ROLE_LABELS[membership.role] : 'Unknown';
  await recordAudit(db, {
    workspaceId: membership?.workspaceId ?? DEFAULT_WORKSPACE_ID,
    actorUserId: actor?.userId ?? null,
    actorLabel: actor?.name ?? 'Unidentified sign-in attempt',
    role,
    action,
    scope: MFA_SCOPE,
    outcome,
    detail,
    correlationId: `corr-${crypto.randomUUID()}`,
  });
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
      if (!session) return;
      const memberships = await membershipOf(db, session.user.id);
      if (memberships.some((m) => isWorkspaceRole(m.role) && roleRequiresMfa(m.role))) {
        await audit(db, { userId: session.user.id, name: session.user.name }, 'MFA_CHANGE_BLOCKED', 'denied', `Refused ${path}.`);
        throw new APIError('FORBIDDEN', { message: 'Two-step sign-in cannot be changed for this role.' });
      }
    }
  });
}

/**
 * Better Auth `hooks.after`: records two-step setup and code checks. A rejected code at sign-in has
 * no signed-in user yet, so it is recorded without an actor.
 */
export function createMfaAudit(db: AiposDatabase) {
  return createAuthMiddleware(async (ctx) => {
    const path = ctx.path ?? '';
    const what = AUDITED_PATHS[path];
    if (!what) return;
    try {
      await recordMfaEvent(db, ctx, path, what);
    } catch (err) {
      // Auditing must not turn a correct code into a failed sign-in.
      console.error('[audit] could not record two-step sign-in event', err);
    }
  });
}

type AuthHookContext = Parameters<Parameters<typeof createAuthMiddleware>[0]>[0];

async function recordMfaEvent(db: AiposDatabase, ctx: AuthHookContext, path: string, what: string) {
  {
    const failed = ctx.context.returned instanceof APIError;
    // Setup happens inside an existing session; the sign-in code step has none yet.
    const hadSession = /session_token=/.test(ctx.headers?.get('cookie') ?? '');
    const newUser = ctx.context.newSession?.user;
    const existing = newUser ? null : await getSessionFromCtx(ctx).catch(() => null);
    const user = newUser ?? existing?.user;
    const actor = user ? { userId: user.id, name: user.name } : null;
    const stage = hadSession ? 'during setup' : 'at sign-in';
    if (!actor && failed) {
      const now = Date.now();
      if (now - lastUnidentifiedRecordAt < UNIDENTIFIED_WINDOW_MS) return;
      lastUnidentifiedRecordAt = now;
    }

    if (path === '/two-factor/enable') {
      await audit(db, actor, failed ? 'MFA_SETUP_REFUSED' : 'MFA_SETUP_STARTED', failed ? 'denied' : 'allowed', `Two-step sign-in: ${what}.`);
      return;
    }
    await audit(
      db,
      actor,
      failed ? 'MFA_CODE_REJECTED' : 'MFA_CODE_ACCEPTED',
      failed ? 'denied' : 'allowed',
      `Two-step sign-in: ${what} ${failed ? 'rejected' : 'accepted'} ${stage}.`
    );
  }
}
