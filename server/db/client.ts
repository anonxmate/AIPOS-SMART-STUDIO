import fs from 'node:fs';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema.ts';

export type AiposSchema = typeof schema;
export type AiposDatabase = PgDatabase<PgQueryResultHKT, AiposSchema>;

export interface DatabaseHandle {
  db: AiposDatabase;
  kind: 'postgres' | 'pglite';
  close: () => Promise<void>;
}

const MIGRATIONS_FOLDER = path.resolve(import.meta.dirname, 'migrations');
/** Any fixed number, the same on every server. */
const MIGRATION_LOCK = 7_261_016;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);
/** node-postgres checks the server's certificate in each of these. */
const VERIFIED_SSL_MODES = new Set(['require', 'verify-ca', 'verify-full']);

/**
 * Connection settings for PostgreSQL. Beyond this machine the connection must be encrypted and the
 * server's certificate checked: passwords and accounts travel over it. Supabase signs with its own
 * authority, so its certificate goes in DATABASE_CA_CERT; services with a public one need only
 * `sslmode=require`.
 */
export function postgresConnection(location: string, env: NodeJS.ProcessEnv = process.env): { connectionString: string; ssl?: { ca: string } } {
  if (!URL.canParse(location)) {
    // Not quoted: the address holds the password.
    throw new Error('DATABASE_URL is not a valid address. Special characters in the password must be percent-encoded.');
  }
  const url = new URL(location);
  // node-postgres would connect to this one instead, whatever is checked below.
  if (url.searchParams.has('host')) throw new Error('DATABASE_URL must name the server in the address, not as ?host=.');
  if (LOCAL_HOSTS.has(url.hostname)) return { connectionString: location };
  const ca = env.DATABASE_CA_CERT?.trim().replaceAll('\\n', '\n');
  if (ca) {
    // Settings in the address would replace the certificate given here.
    for (const name of [...url.searchParams.keys()]) if (/ssl/i.test(name)) url.searchParams.delete(name);
    return { connectionString: url.href, ssl: { ca } };
  }
  if (VERIFIED_SSL_MODES.has(url.searchParams.get('sslmode') ?? '') && !url.searchParams.has('uselibpqcompat')) {
    return { connectionString: location };
  }
  throw new Error('The database connection would not be safely encrypted. Set DATABASE_CA_CERT, or add sslmode=require to DATABASE_URL.');
}

/**
 * A local PGlite folder is damaged if two processes use it at once. The lock file holds the process
 * id, so one left behind by a crash is recognised and replaced.
 */
function lockFolder(location: string): () => void {
  const lock = `${location}.lock`;
  const take = () => fs.writeFileSync(lock, String(process.pid), { flag: 'wx' });
  try {
    take();
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code !== 'EEXIST') throw err;
    const holder = fs.readFileSync(lock, 'utf8');
    // Empty: another process has just created it and is about to write its id.
    if (holder === '' || isRunning(Number(holder))) {
      throw new Error(`The local database is already open in process ${holder || 'unknown'}. Stop AIPOS first. (Lock: ${lock})`, {
        cause: err,
      });
    }
    fs.rmSync(lock);
    take();
  }
  return () => fs.rmSync(lock, { force: true });
}

function isRunning(pid: number): boolean {
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0); // signal 0 only asks whether the process exists
    return true;
  } catch (err) {
    return (err as NodeJS.ErrnoException).code === 'EPERM';
  }
}

/**
 * Opens the database and applies pending migrations.
 *
 * - `postgres://…` or `postgresql://…` → a real PostgreSQL server (production, CI).
 * - `memory://` → in-process PGlite with no files (tests).
 * - anything else is a folder path for an on-disk PGlite database (local development).
 */
export async function openDatabase(location: string, options: { maxConnections?: number } = {}): Promise<DatabaseHandle> {
  if (/^postgres(ql)?:\/\//.test(location)) {
    const { Pool } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const pool = new Pool({ ...postgresConnection(location), max: options.maxConnections ?? 10 });
    // Without a listener, a connection lost while idle would stop the whole process.
    pool.on('error', (err) => console.error('[database] an idle connection was lost:', err.message));
    const db = drizzle(pool, { schema });
    try {
      // Servers starting together take turns, or they would apply the same migration twice.
      await db.transaction(async (tx) => {
        await tx.execute(sql`select pg_advisory_xact_lock(${MIGRATION_LOCK})`);
        await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
      });
    } catch (err) {
      await pool.end();
      throw err;
    }
    return { db: db as unknown as AiposDatabase, kind: 'postgres', close: () => pool.end() };
  }

  const { PGlite } = await import('@electric-sql/pglite');
  const { drizzle } = await import('drizzle-orm/pglite');
  const { migrate } = await import('drizzle-orm/pglite/migrator');
  let unlock = () => {};
  if (location !== 'memory://') {
    fs.mkdirSync(location, { recursive: true });
    unlock = lockFolder(location);
  }
  try {
    const client = new PGlite(location === 'memory://' ? undefined : location);
    const db = drizzle(client, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
    return { db: db as unknown as AiposDatabase, kind: 'pglite', close: () => client.close().finally(unlock) };
  } catch (err) {
    unlock();
    throw err;
  }
}

export function resolveDatabaseLocation(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL must be set in production.');
  }
  return path.resolve(process.cwd(), '.data', 'pglite');
}
