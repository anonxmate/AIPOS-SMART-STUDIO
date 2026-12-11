import crypto from 'node:crypto';
import { and, eq, lt, sql } from 'drizzle-orm';
import { Router, type Request, type Response, type NextFunction } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import type { AiposAuth } from './auth.ts';
import type { AiposDatabase } from '../db/client.ts';
import { mfaReenrolment, user } from '../db/schema.ts';
import { DEFAULT_WORKSPACE_ID, findMembership, recordAudit } from '../access/directory.ts';
import { ROLE_LABELS } from '../access/roles.ts';

/**
 * Closes the password-only window after an operator resets a lost authenticator.
 *
 * The reset issues a one-time code that the operator hands over through the channel used to
 * check the person's identity. Until a new authenticator works, linking one
 * (POST /api/auth/two-factor/enable) also needs that code in the X-AIPOS-Reenrolment-Code
 * header, so someone who only knows the password cannot link their own authenticator.
 */

export const REENROLMENT_HEADER = 'X-AIPOS-Reenrolment-Code';
export const REENROLMENT_TTL_HOURS = 24;
export const REENROLMENT_MAX_FAILURES = 5;

/** No 0/O, 1/I: easy to read aloud and type. 32 symbols x 12 = 60 bits. */
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 12;
const GROUP = 4;

function normalise(code: string): string {
  return code.toUpperCase().replace(/[^A-Z0-9]/g, '');
}

function hashCode(code: string): string {
  return crypto.createHash('sha256').update(normalise(code)).digest('hex');
}

function sameHash(a: string, b: string): boolean {
  const left = Buffer.from(a, 'hex');
  const right = Buffer.from(b, 'hex');
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export function generateReenrolmentCode(): string {
  const chars = Array.from({ length: CODE_LENGTH }, () => ALPHABET[crypto.randomInt(ALPHABET.length)]);
  const groups: string[] = [];
  for (let i = 0; i < CODE_LENGTH; i += GROUP) groups.push(chars.slice(i, i + GROUP).join(''));
  return groups.join('-');
}

/** Stores a fresh code for the account (replacing any earlier one) and returns it. */
export async function issueReenrolmentCode(db: AiposDatabase, userId: string, now = new Date()): Promise<string> {
  const code = generateReenrolmentCode();
  const fresh = {
    codeHash: hashCode(code),
    expiresAt: new Date(now.getTime() + REENROLMENT_TTL_HOURS * 60 * 60 * 1000),
    failedAttempts: 0,
    createdAt: now,
  };
  await db
    .insert(mfaReenrolment)
    .values({ userId, ...fresh })
    .onConflictDoUpdate({ target: mfaReenrolment.userId, set: fresh });
  return code;
}

export async function hasPendingReenrolment(db: AiposDatabase, userId: string): Promise<boolean> {
  const rows = await db.select({ userId: mfaReenrolment.userId }).from(mfaReenrolment).where(eq(mfaReenrolment.userId, userId));
  return rows.length > 0;
}

export type ReenrolmentCheck = 'none-pending' | 'ok' | 'missing' | 'wrong' | 'expired' | 'cancelled';

/** Checks a typed code. A wrong one counts towards the limit; the limit cancels the code. */
export async function checkReenrolmentCode(
  db: AiposDatabase,
  userId: string,
  typed: string | undefined,
  now = new Date()
): Promise<ReenrolmentCheck> {
  const [row] = await db.select().from(mfaReenrolment).where(eq(mfaReenrolment.userId, userId));
  if (!row) return 'none-pending';
  if (row.failedAttempts >= REENROLMENT_MAX_FAILURES) return 'cancelled';
  if (row.expiresAt.getTime() <= now.getTime()) return 'expired';
  if (!typed || !normalise(typed)) return 'missing';
  if (sameHash(hashCode(typed), row.codeHash)) return 'ok';
  // One atomic step, so parallel guesses cannot get past the limit.
  const counted = await db
    .update(mfaReenrolment)
    .set({ failedAttempts: sql`${mfaReenrolment.failedAttempts} + 1` })
    .where(and(eq(mfaReenrolment.userId, userId), lt(mfaReenrolment.failedAttempts, REENROLMENT_MAX_FAILURES)))
    .returning({ userId: mfaReenrolment.userId });
  return counted.length > 0 ? 'wrong' : 'cancelled';
}

const REFUSALS: Record<Exclude<ReenrolmentCheck, 'ok' | 'none-pending'>, { code: string; error: string }> = {
  missing: {
    code: 'REENROLMENT_CODE_REQUIRED',
    error: 'Enter the re-enrolment code you were given when your authenticator was reset.',
  },
  wrong: { code: 'REENROLMENT_CODE_WRONG', error: 'That re-enrolment code is not right. Check it and try again.' },
  expired: {
    code: 'REENROLMENT_CODE_EXPIRED',
    error: 'That re-enrolment code has expired. Ask your administrator to reset your authenticator again.',
  },
  cancelled: {
    code: 'REENROLMENT_CODE_CANCELLED',
    error: 'That re-enrolment code was cancelled after too many wrong tries. Ask your administrator to reset your authenticator again.',
  },
};

async function auditFor(db: AiposDatabase, userId: string, action: string, outcome: 'allowed' | 'denied', detail: string) {
  const [account] = await db.select({ name: user.name }).from(user).where(eq(user.id, userId));
  const membership = await findMembership(db, userId);
  await recordAudit(db, {
    workspaceId: membership?.workspaceId ?? DEFAULT_WORKSPACE_ID,
    actorUserId: userId,
    actorLabel: account?.name ?? 'Unknown account',
    role: membership ? ROLE_LABELS[membership.role] : 'No role',
    action,
    scope: 'global://workspace/security',
    outcome,
    detail,
    correlationId: `corr-${crypto.randomUUID()}`,
  });
}

async function sessionUserId(auth: AiposAuth, req: Request): Promise<string | undefined> {
  const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
  return session?.user.id;
}

/**
 * Mounted on /api/auth before Better Auth's handler. Reads only headers, never the body,
 * which Better Auth reads itself.
 */
export function createReenrolmentGuard(auth: AiposAuth, db: AiposDatabase): Router {
  const router = Router();

  router.post('/two-factor/enable', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = await sessionUserId(auth, req);
      if (!userId) return next(); // Better Auth answers 401 itself.
      const typed = req.get(REENROLMENT_HEADER);
      const result = await checkReenrolmentCode(db, userId, typed);
      if (result === 'ok' || result === 'none-pending') return next();
      if (result !== 'missing') {
        await auditFor(db, userId, 'MFA_REENROLMENT_CODE_REJECTED', 'denied', `Re-enrolment code refused (${result}).`);
      }
      res.status(403).json(REFUSALS[result]);
    } catch (err) {
      next(err);
    }
  });

  // Once the new authenticator is confirmed, the code is no longer needed.
  router.post('/two-factor/verify-totp', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const userId = await sessionUserId(auth, req);
      if (!userId || !(await hasPendingReenrolment(db, userId))) return next();
      res.on('finish', () => {
        if (res.statusCode !== 200) return;
        void completeReenrolment(db, userId).catch((err: unknown) => {
          console.error('Could not clear the re-enrolment code:', err instanceof Error ? err.message : err);
        });
      });
      next();
    } catch (err) {
      next(err);
    }
  });

  return router;
}

async function completeReenrolment(db: AiposDatabase, userId: string): Promise<void> {
  const [account] = await db.select({ enabled: user.twoFactorEnabled }).from(user).where(eq(user.id, userId));
  if (account?.enabled !== true) return;
  const removed = await db.delete(mfaReenrolment).where(eq(mfaReenrolment.userId, userId)).returning({ userId: mfaReenrolment.userId });
  if (removed.length > 0) {
    await auditFor(db, userId, 'MFA_REENROLMENT_COMPLETED', 'allowed', 'New authenticator linked with the re-enrolment code.');
  }
}
