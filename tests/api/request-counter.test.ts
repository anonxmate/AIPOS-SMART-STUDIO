import crypto from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openDatabase, type DatabaseHandle } from '../../server/db/client.ts';
import { requestCount } from '../../server/db/schema.ts';
import { countRequest } from '../../server/limits/requestCounter.ts';

/** CI also runs this file against a real PostgreSQL, where the requests truly overlap. */
let database: DatabaseHandle;
const MINUTE = 60_000;

beforeAll(async () => {
  database = await openDatabase(process.env.TEST_DATABASE_URL || 'memory://');
});

afterAll(() => database.close());

const newKey = () => `test:${crypto.randomUUID()}`;
const expireAll = () => database.db.update(requestCount).set({ expiresAt: sql`now() - interval '1 second'` });

it('counts simultaneous requests exactly, missing none', async () => {
  const key = newKey();

  const results = await Promise.all(Array.from({ length: 40 }, () => countRequest(database.db, key, MINUTE)));

  expect(results.map((r) => r.count).sort((a, b) => a - b)).toEqual(Array.from({ length: 40 }, (_, i) => i + 1));
});

it('keeps the first end time, so more tries do not push it back', async () => {
  const key = newKey();
  const first = await countRequest(database.db, key, MINUTE);
  const second = await countRequest(database.db, key, 10 * MINUTE);

  expect(first.msLeft).toBeGreaterThan(MINUTE - 5_000);
  expect(second.msLeft).toBeLessThanOrEqual(first.msLeft);
});

it('starts again once the time is over', async () => {
  const key = newKey();
  await countRequest(database.db, key, MINUTE);
  await countRequest(database.db, key, MINUTE);
  await expireAll();

  const next = await countRequest(database.db, key, MINUTE);

  expect(next.count).toBe(1);
  expect(next.msLeft).toBeGreaterThan(MINUTE - 5_000);
});

it('removes finished counts and keeps running ones', async () => {
  await countRequest(database.db, newKey(), MINUTE);
  await expireAll();
  const running = newKey();
  await countRequest(database.db, running, MINUTE);
  await countRequest(database.db, newKey(), MINUTE);

  const finished = await database.db.select().from(requestCount).where(sql`${requestCount.expiresAt} <= now()`);

  expect(finished).toEqual([]);
  expect((await countRequest(database.db, running, MINUTE)).count).toBe(2);
});

it('stores neither the address nor the length of a key', async () => {
  const address = `203.0.113.7-${crypto.randomUUID()}`;
  await countRequest(database.db, `${address}|/${'x'.repeat(20_000)}`, MINUTE);

  const rows = await database.db.select().from(requestCount);

  expect(rows.some((r) => r.key.includes('203.0.113.7'))).toBe(false);
  expect(rows.every((r) => r.key.length === 64)).toBe(true);
  expect(await database.db.select().from(requestCount).where(eq(requestCount.key, address))).toEqual([]);
});
