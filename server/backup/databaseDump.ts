import { sql } from 'drizzle-orm';
import type { AiposDatabase } from '../db/client.ts';

/** Signed-in sessions, half-finished sign-ins and request counts: everyone signs in again after a restore. */
const NOT_BACKED_UP = new Set(['session', 'verification', 'request_count']);
const ROWS_PER_QUERY = 500;

export interface TableDump {
  name: string;
  columns: string[];
  /** Each row as the JSON text PostgreSQL wrote, so no value is changed on the way. Sorted, as tables have no order. */
  rows: string[];
}

export interface DatabaseDump {
  /** The last migration applied; a dump goes back only into the same version. */
  migration: string;
  tables: TableDump[];
}

type Queryable = Pick<AiposDatabase, 'execute'>;

async function query<T>(db: Queryable, statement: ReturnType<typeof sql>): Promise<T[]> {
  return ((await db.execute(statement)) as unknown as { rows: T[] }).rows;
}

async function lastMigration(db: Queryable): Promise<string> {
  const [row] = await query<{ at: string | null }>(db, sql`select max(created_at)::text as at from drizzle.__drizzle_migrations`);
  return row?.at ?? 'none';
}

/** Every table, with the ones others point at first. New tables are included without a change here. */
async function tablesInOrder(db: Queryable): Promise<string[]> {
  const names = (
    await query<{ name: string }>(
      db,
      sql`select table_name as name from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1`
    )
  ).map((t) => t.name);
  const links = await query<{ child: string; parent: string }>(
    db,
    sql`select c.relname as child, p.relname as parent from pg_constraint k
        join pg_class c on c.oid = k.conrelid join pg_class p on p.oid = k.confrelid
        where k.contype = 'f' and k.connamespace = 'public'::regnamespace and k.conrelid <> k.confrelid`
  );
  const ordered: string[] = [];
  while (ordered.length < names.length) {
    const ready = names.filter(
      (n) => !ordered.includes(n) && links.every((l) => l.child !== n || ordered.includes(l.parent))
    );
    if (ready.length === 0) throw new Error('Tables point at each other in a circle; the backup cannot order them.');
    ordered.push(...ready);
  }
  return ordered;
}

/** Reads every table as it was at one moment, even while the app is in use. */
export function dumpDatabase(db: AiposDatabase): Promise<DatabaseDump> {
  return db.transaction(
    async (tx) => {
      await tx.execute(sql`set local timezone to 'UTC'`);
      const tables: TableDump[] = [];
      for (const name of await tablesInOrder(tx)) {
        if (NOT_BACKED_UP.has(name)) continue;
        const columns = (
          await query<{ name: string }>(
            tx,
            sql`select column_name as name from information_schema.columns where table_schema = 'public' and table_name = ${name} order by ordinal_position`
          )
        ).map((c) => c.name);
        // shortcut: the whole database is held in memory; write it out in parts when it passes a few hundred MB.
        const rows = await query<{ row: string }>(tx, sql`select row_to_json(t)::text as row from ${sql.identifier(name)} t`);
        tables.push({ name, columns, rows: rows.map((r) => r.row).sort() });
      }
      return { migration: await lastMigration(tx), tables };
    },
    { isolationLevel: 'repeatable read', accessMode: 'read only' }
  );
}

/** Throws unless this dump could go into `db`: same version, and not one row already there. */
export async function assertCanLoad(db: Queryable, dump: DatabaseDump): Promise<void> {
  if ((await lastMigration(db)) !== dump.migration) {
    throw new Error('This backup is from another version of AIPOS. Restore it with the version that made it, then update.');
  }
  for (const name of await tablesInOrder(db)) {
    const [found] = await query<{ found: boolean }>(db, sql`select exists(select 1 from ${sql.identifier(name)}) as found`);
    if (found.found) throw new Error(`The database is not empty (table "${name}" has data). A restore never overwrites: use a new, empty one.`);
  }
}

/** Loads a dump into an empty database, all or nothing. */
export async function loadDatabase(db: AiposDatabase, dump: DatabaseDump): Promise<void> {
  await db.transaction(async (tx) => {
    await assertCanLoad(tx, dump);
    for (const { name, columns, rows } of dump.tables) {
      const table = sql.identifier(name);
      const list = sql.join(columns.map((c) => sql.identifier(c)), sql`, `);
      for (let i = 0; i < rows.length; i += ROWS_PER_QUERY) {
        const json = `[${rows.slice(i, i + ROWS_PER_QUERY).join(',')}]`;
        await tx
          .execute(sql`insert into ${table} (${list}) select ${list} from json_populate_recordset(null::${table}, ${json}::json)`)
          .catch((err: { cause?: { code?: string } }) => {
            // Not passed on: the original error quotes the rows, with addresses and password hashes.
            throw new Error(`Table "${name}" could not be loaded (PostgreSQL code ${err.cause?.code ?? 'unknown'}).`);
          });
      }
    }
  });
}
