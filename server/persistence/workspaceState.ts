import { and, desc, eq, sql } from 'drizzle-orm';
import type { AuditEvent, WorkspaceSnapshot } from '../../src/types/aipos.ts';
import type { AiposDatabase } from '../db/client.ts';
import { auditEvent, workspaceRecord } from '../db/schema.ts';

/**
 * Postgres is the record of the workspace's content. The server keeps a working copy in memory for
 * reads, and every change is written to the database before the request that made it is answered.
 * One server process per database is assumed until the job queue and multi-instance work (M2).
 */

/** Snapshot lists stored as one row per record. */
export const PERSISTED_COLLECTIONS = [
  'projects',
  'planSteps',
  'assets',
  'characters',
  'scripts',
  'scriptPackages',
  'trailerCuts',
  'campaignItems',
  'facelessChannels',
  'facelessTopics',
  'documentarySources',
  'clipCandidates',
  'tasks',
  'submissions',
  'proposals',
  'knowledgeLibrary',
  'providers',
  'rightsRecords',
  'costLedger',
  'approvals',
  'notifications',
  'skillPlans',
  'discoveryFindings',
] as const satisfies readonly (keyof WorkspaceSnapshot)[];

type PersistedCollection = (typeof PERSISTED_COLLECTIONS)[number];

/** Single objects stored as one row each. */
const SINGLETONS = ['resourceTelemetry'] as const satisfies readonly (keyof WorkspaceSnapshot)[];
const SINGLETON_ID = 'singleton';
/** Rows per INSERT statement. */
const WRITE_BATCH = 200;

/** Audit entries shown on screen; the full trail stays in the audit table. */
const AUDIT_EVENTS_SHOWN = 200;

interface StoredRow {
  collection: string;
  id: string;
  projectId: string | null;
  position: number;
  data: unknown;
}

const rowKey = (collection: string, id: string) => `${collection}\u0000${id}`;

function rowsOf(state: WorkspaceSnapshot): StoredRow[] {
  const rows: StoredRow[] = [];
  for (const collection of PERSISTED_COLLECTIONS) {
    const items = state[collection] as readonly { id?: unknown; projectId?: unknown }[];
    const seen = new Set<string>();
    items.forEach((item, position) => {
      // A record without an id, or a second record with the same id, cannot be stored as its own
      // row. Keep the first (newest) one rather than letting every later save fail.
      if (typeof item.id !== 'string' || item.id === '' || seen.has(item.id)) {
        console.warn(`[persistence] skipped a ${collection} record with a missing or repeated id`);
        return;
      }
      seen.add(item.id);
      rows.push({
        collection,
        id: item.id,
        projectId: typeof item.projectId === 'string' ? item.projectId : null,
        position,
        data: item,
      });
    });
  }
  for (const name of SINGLETONS) {
    rows.push({ collection: name, id: SINGLETON_ID, projectId: null, position: 0, data: state[name] });
  }
  return rows;
}

/** Fingerprint of a row as stored, to find what changed since the last save. */
const fingerprint = (row: StoredRow) => `${row.position}|${row.projectId ?? ''}|${JSON.stringify(row.data)}`;

function toAuditEvent(row: typeof auditEvent.$inferSelect): AuditEvent {
  const outcome = (['allowed', 'blocked', 'pending_gate', 'undone'] as const).find((o) => o === row.outcome);
  return {
    id: row.id,
    correlationId: row.correlationId,
    timestamp: row.createdAt.toISOString(),
    actor: row.actorLabel,
    role: row.role,
    action: row.action,
    scope: row.scope,
    outcome: outcome ?? 'blocked',
    detail: row.detail,
  };
}

export class WorkspacePersistence {
  private saved = new Map<string, string>();
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: AiposDatabase,
    private readonly workspaceId: string
  ) {}

  /**
   * Reads the workspace from the database. When it has no content yet, `seed` is written first.
   * Values that are worked out at request time (`base`) are kept from the caller's state.
   */
  load(base: WorkspaceSnapshot, seed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    return this.enqueue(() => this.loadNow(base, seed));
  }

  private async loadNow(base: WorkspaceSnapshot, seed: () => WorkspaceSnapshot): Promise<WorkspaceSnapshot> {
    let rows = await this.readRows();
    if (rows.length === 0) {
      this.saved.clear();
      await this.writeChanges(seed());
      rows = await this.readRows();
    }
    const state: WorkspaceSnapshot = { ...base };
    for (const collection of PERSISTED_COLLECTIONS) {
      (state[collection] as unknown[]) = [];
    }
    this.saved.clear();
    for (const row of rows) {
      this.saved.set(rowKey(row.collection, row.id), fingerprint(row));
      if ((PERSISTED_COLLECTIONS as readonly string[]).includes(row.collection)) {
        (state[row.collection as PersistedCollection] as unknown[]).push(row.data);
      } else if ((SINGLETONS as readonly string[]).includes(row.collection)) {
        (state as unknown as Record<string, unknown>)[row.collection] = row.data;
      }
    }
    state.auditEvents = await this.readAuditEvents();
    return state;
  }

  /** Writes whatever changed since the last save, in one transaction. Calls are serialised. */
  save(state: WorkspaceSnapshot): Promise<void> {
    return this.enqueue(() => this.writeChanges(state));
  }

  /** Loads and saves run one after another, so the record of what is saved stays exact. */
  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const run = this.queue.then(task);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async readRows(): Promise<StoredRow[]> {
    return this.db
      .select({
        collection: workspaceRecord.collection,
        id: workspaceRecord.id,
        projectId: workspaceRecord.projectId,
        position: workspaceRecord.position,
        data: workspaceRecord.data,
      })
      .from(workspaceRecord)
      .where(eq(workspaceRecord.workspaceId, this.workspaceId))
      .orderBy(workspaceRecord.collection, workspaceRecord.position);
  }

  private async readAuditEvents(): Promise<AuditEvent[]> {
    const rows = await this.db
      .select()
      .from(auditEvent)
      .where(eq(auditEvent.workspaceId, this.workspaceId))
      .orderBy(desc(auditEvent.createdAt))
      .limit(AUDIT_EVENTS_SHOWN);
    return rows.map(toAuditEvent);
  }

  private async writeChanges(state: WorkspaceSnapshot): Promise<void> {
    const rows = rowsOf(state);
    const current = new Map(rows.map((r) => [rowKey(r.collection, r.id), r]));
    const changed = rows.filter((r) => this.saved.get(rowKey(r.collection, r.id)) !== fingerprint(r));
    const removed = [...this.saved.keys()].filter((key) => !current.has(key));
    if (changed.length === 0 && removed.length === 0) return;

    await this.db.transaction(async (tx) => {
      for (const key of removed) {
        const [collection, id] = key.split('\u0000');
        await tx
          .delete(workspaceRecord)
          .where(
            and(
              eq(workspaceRecord.workspaceId, this.workspaceId),
              eq(workspaceRecord.collection, collection),
              eq(workspaceRecord.id, id)
            )
          );
      }
      if (changed.length === 0) return;
      const updatedAt = new Date();
      for (let i = 0; i < changed.length; i += WRITE_BATCH) {
        await tx
          .insert(workspaceRecord)
          .values(changed.slice(i, i + WRITE_BATCH).map((row) => ({ ...row, workspaceId: this.workspaceId, updatedAt })))
          .onConflictDoUpdate({
            target: [workspaceRecord.workspaceId, workspaceRecord.collection, workspaceRecord.id],
            set: {
              projectId: sql.raw('excluded.project_id'),
              position: sql.raw('excluded.position'),
              data: sql.raw('excluded.data'),
              updatedAt: sql.raw('excluded.updated_at'),
            },
          });
      }
    });

    for (const key of removed) this.saved.delete(key);
    for (const row of changed) this.saved.set(rowKey(row.collection, row.id), fingerprint(row));
  }
}
