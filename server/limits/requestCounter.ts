import crypto from 'node:crypto';
import { eq, inArray, lte, sql } from 'drizzle-orm';
import { rateLimit, type RateLimitRequestHandler, type Store } from 'express-rate-limit';
import type { AiposDatabase } from '../db/client.ts';
import { requestCount } from '../db/schema.ts';

const FINISHED_ROWS_PER_CLEANUP = 500;

/** Keys hold an address and a path of any length; a hash has a fixed size and shows neither. */
const hashKey = (key: string) => crypto.createHash('sha256').update(key).digest('hex');

/**
 * Counts one request in the database, so every server sees the same number. One statement, so
 * simultaneous requests cannot read the same count. Times come from the database's clock.
 */
export async function countRequest(db: AiposDatabase, key: string, windowMs: number): Promise<{ count: number; msLeft: number }> {
  const isOver = sql`${requestCount.expiresAt} <= now()`;
  const [row] = await db
    .insert(requestCount)
    .values({ key: hashKey(key), count: 1, expiresAt: sql`now() + ${windowMs}::float8 * interval '1 millisecond'` })
    .onConflictDoUpdate({
      target: requestCount.key,
      set: {
        count: sql`case when ${isOver} then 1 else ${requestCount.count} + 1 end`,
        expiresAt: sql`case when ${isOver} then excluded.expires_at else ${requestCount.expiresAt} end`,
      },
    })
    .returning({
      count: requestCount.count,
      msLeft: sql<number>`extract(epoch from ${requestCount.expiresAt} - now())::float8 * 1000`.mapWith(Number),
    });
  if (row.count === 1) await removeFinished(db);
  return row;
}

/** Rows another server is using are skipped, so two cleanups cannot block each other. */
async function removeFinished(db: AiposDatabase): Promise<void> {
  const finished = db
    .select({ key: requestCount.key })
    .from(requestCount)
    .where(lte(requestCount.expiresAt, sql`now()`))
    .limit(FINISHED_ROWS_PER_CLEANUP)
    .for('update', { skipLocked: true });
  try {
    await db.delete(requestCount).where(inArray(requestCount.key, finished));
  } catch (err) {
    console.error('[limits] could not remove finished counts:', err);
  }
}

/** An Express limit counted across servers. `name` keeps its count apart from other limits. */
export function sharedLimit(db: AiposDatabase, name: string, windowMs: number, limit: number): RateLimitRequestHandler {
  const prefix = `${name}:`;
  const store: Store = {
    prefix,
    localKeys: false,
    async increment(key) {
      const { count, msLeft } = await countRequest(db, prefix + key, windowMs);
      return { totalHits: count, resetTime: new Date(Date.now() + msLeft) };
    },
    async decrement(key) {
      await db
        .update(requestCount)
        .set({ count: sql`greatest(${requestCount.count} - 1, 0)` })
        .where(eq(requestCount.key, hashKey(prefix + key)));
    },
    async resetKey(key) {
      await db.delete(requestCount).where(eq(requestCount.key, hashKey(prefix + key)));
    },
  };
  return rateLimit({ windowMs, limit, standardHeaders: 'draft-8', legacyHeaders: false, store });
}

/** The same count for Better Auth, whose rules give the window in seconds. */
export function createAuthLimitStorage(db: AiposDatabase) {
  return {
    async consume(key: string, rule: { window: number; max: number }): Promise<{ allowed: boolean; retryAfter: number | null }> {
      const { count, msLeft } = await countRequest(db, `auth:${key}`, rule.window * 1000);
      return count <= rule.max ? { allowed: true, retryAfter: null } : { allowed: false, retryAfter: Math.max(1, Math.ceil(msLeft / 1000)) };
    },
  };
}
