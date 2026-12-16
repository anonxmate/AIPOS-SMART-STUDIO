import { sql } from 'drizzle-orm';
import { describe, expect, it, vi } from 'vitest';
import { openDatabase, postgresConnection } from '../../server/db/client.ts';

vi.setConfig({ testTimeout: 60_000 });

describe('database connection', () => {
  const remote = 'postgresql://aipos:p%40ss@db.example.test:6543/postgres';

  it('refuses a connection beyond this machine that is not encrypted and checked', () => {
    for (const address of [remote, `${remote}?sslmode=disable`, `${remote}?sslmode=no-verify`, `${remote}?sslmode=require&uselibpqcompat=true`]) {
      expect(() => postgresConnection(address, {})).toThrow(/not be safely encrypted/);
    }
  });

  it('accepts a public certificate, and this machine without one', () => {
    for (const address of [`${remote}?sslmode=require`, 'postgresql://aipos:x@localhost:5432/aipos', 'postgresql://aipos:x@[::1]:5432/aipos']) {
      expect(postgresConnection(address, {})).toEqual({ connectionString: address });
    }
  });

  it('checks against a given certificate, whatever the address says', () => {
    const made = postgresConnection(`${remote}?sslmode=no-verify&application_name=aipos`, { DATABASE_CA_CERT: 'line one\\nline two' });

    expect(made.ssl).toEqual({ ca: 'line one\nline two' });
    expect(made.connectionString).toBe(`${remote}?application_name=aipos`);
  });

  it('refuses an address that names another server in its settings', () => {
    expect(() => postgresConnection('postgresql://aipos:x@localhost/aipos?host=db.example.test', {})).toThrow(/not as \?host=/);
  });

  it('does not repeat the password when the address is wrong', () => {
    expect(() => postgresConnection('postgresql://aipos:secret/word@db.example.test:bad/postgres', {})).toThrow(
      expect.objectContaining({ message: expect.not.stringContaining('secret') })
    );
  });
});

it('has row-level security on every table, so only the server reads them', async () => {
  const database = await openDatabase(process.env.TEST_DATABASE_URL || 'memory://');
  try {
    const { rows } = (await database.db.execute(
      sql`select relname as name, relrowsecurity as protected from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p')`
    )) as unknown as { rows: { name: string; protected: boolean }[] };

    expect(rows.length).toBeGreaterThan(10);
    expect(rows.filter((r) => !r.protected)).toEqual([]);
  } finally {
    await database.close();
  }
});

/** Needs a real, empty PostgreSQL, so it runs in CI only. */
it.skipIf(!process.env.TEST_EMPTY_DATABASE_URL)('lets several servers start at once on a new database', async () => {
  const opened = await Promise.all(Array.from({ length: 4 }, () => openDatabase(process.env.TEST_EMPTY_DATABASE_URL!)));
  try {
    const { rows } = (await opened[0].db.execute(sql`select count(*)::int as n, count(distinct created_at)::int as different from drizzle.__drizzle_migrations`)) as unknown as {
      rows: { n: number; different: number }[];
    };
    expect(rows[0].n).toBeGreaterThan(8);
    expect(rows[0].different).toBe(rows[0].n);
  } finally {
    await Promise.all(opened.map((d) => d.close()));
  }
});
