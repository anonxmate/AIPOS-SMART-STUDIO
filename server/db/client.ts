import fs from 'node:fs';
import path from 'node:path';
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
export async function openDatabase(location: string): Promise<DatabaseHandle> {
  if (/^postgres(ql)?:\/\//.test(location)) {
    const { Pool } = await import('pg');
    const { drizzle } = await import('drizzle-orm/node-postgres');
    const { migrate } = await import('drizzle-orm/node-postgres/migrator');
    const pool = new Pool({ connectionString: location, max: 10 });
    const db = drizzle(pool, { schema });
    await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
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
