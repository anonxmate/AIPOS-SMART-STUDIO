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
  if (location !== 'memory://') {
    fs.mkdirSync(location, { recursive: true });
  }
  const client = new PGlite(location === 'memory://' ? undefined : location);
  const db = drizzle(client, { schema });
  await migrate(db, { migrationsFolder: MIGRATIONS_FOLDER });
  return { db: db as unknown as AiposDatabase, kind: 'pglite', close: () => client.close() };
}

export function resolveDatabaseLocation(env: NodeJS.ProcessEnv = process.env): string {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  if (env.NODE_ENV === 'production') {
    throw new Error('DATABASE_URL must be set in production.');
  }
  return path.resolve(process.cwd(), '.data', 'pglite');
}
