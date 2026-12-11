import crypto from 'node:crypto';
import { asc, eq } from 'drizzle-orm';
import type { AiposDatabase } from '../db/client.ts';
import { session, twoFactor, user, workspaceMember } from '../db/schema.ts';
import { DEFAULT_WORKSPACE_ID, recordAudit } from '../access/directory.ts';
import { isWorkspaceRole, ROLE_LABELS } from '../access/roles.ts';

/**
 * Operator recovery for a lost authenticator (and lost backup codes). Deliberately not an HTTP
 * endpoint: it needs shell access to the server, so a stolen session or password cannot use it.
 * It removes the authenticator, ends every session of the account, and records an audit entry.
 * At the next sign-in the account must set up a new authenticator before anything else.
 */

export interface MfaResetResult {
  userId: string;
  name: string;
  sessionsEnded: number;
}

export class MfaResetError extends Error {}

const MIN_REASON_LENGTH = 10;

/** One line of plain text: no control characters or line breaks that could fake audit lines. */
function oneLine(value: string, max: number): string {
  return value
    .replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);
}

export async function resetTwoFactor(
  db: AiposDatabase,
  input: { email: string; reason: string; operator: string }
): Promise<MfaResetResult> {
  const email = input.email.trim().toLowerCase();
  const reason = oneLine(input.reason, 500);
  const operator = oneLine(input.operator, 100) || 'unknown';
  if (reason.length < MIN_REASON_LENGTH) {
    throw new MfaResetError(`Give a reason of at least ${MIN_REASON_LENGTH} characters; it is kept in the audit log.`);
  }
  const [account] = await db.select({ id: user.id, name: user.name }).from(user).where(eq(user.email, email));
  if (!account) throw new MfaResetError('No account has that email address.');

  const [membership] = await db
    .select({ workspaceId: workspaceMember.workspaceId, role: workspaceMember.role })
    .from(workspaceMember)
    .where(eq(workspaceMember.userId, account.id))
    .orderBy(asc(workspaceMember.workspaceId))
    .limit(1);

  // The reset and its audit entry succeed or fail together.
  const sessionsEnded = await db.transaction(async (tx) => {
    await tx.delete(twoFactor).where(eq(twoFactor.userId, account.id));
    await tx.update(user).set({ twoFactorEnabled: false, updatedAt: new Date() }).where(eq(user.id, account.id));
    const ended = await tx.delete(session).where(eq(session.userId, account.id)).returning({ id: session.id });
    await recordAudit(tx as unknown as AiposDatabase, auditRecord(account.name, membership, operator, reason, ended.length));
    return ended.length;
  });

  return { userId: account.id, name: account.name, sessionsEnded };
}

function auditRecord(
  name: string,
  membership: { workspaceId: string; role: string } | undefined,
  operator: string,
  reason: string,
  sessionsEnded: number
) {
  return {
    workspaceId: membership?.workspaceId ?? DEFAULT_WORKSPACE_ID,
    actorUserId: null,
    actorLabel: `Operator: ${operator}`,
    role: 'Server operator',
    action: 'MFA_RESET_BY_OPERATOR',
    scope: 'global://workspace/security',
    outcome: 'allowed',
    detail: `Removed two-step sign-in for ${name} (${
      membership && isWorkspaceRole(membership.role) ? ROLE_LABELS[membership.role] : 'no role'
    }); ended ${sessionsEnded} session(s). Reason: ${reason}`,
    correlationId: `corr-${crypto.randomUUID()}`,
  };
}
