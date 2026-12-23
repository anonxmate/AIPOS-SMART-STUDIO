import { and, desc, eq, sql } from 'drizzle-orm';
import type { AuditEvent, WorkspaceSnapshot } from '../../src/types/aipos.ts';
import type { AiposDatabase } from '../db/client.ts';
import { withCurrentSampleText } from '../demoContentUpdate.ts';
import { auditEvent, workspace, workspaceRecord } from '../db/schema.ts';
import type { AuditSinkEvent, RequestWorkspace } from './requestWorkspace.ts';

/**
 * Postgres is the record of the workspace's content, shared by every server on the database. A
 * server keeps a copy for speed and checks the version in the `workspace` row before using it. A
 * save goes through only if that version has not moved since the change began, so two servers can
 * never overwrite each other.
 * shortcut: the whole workspace is one unit, so two people on two servers saving at the same moment
 * conflict even on unrelated records; compare per record when that becomes common.
 */

/** Another server saved first, so this change was based on an older workspace. */
export class WorkspaceConflictError extends Error {}

export interface WorkspaceView {
  state: WorkspaceSnapshot;
  contentVersion: number;
  version: number;
}

/** Snapshot lists stored as one row per record. */
export const PERSISTED_COLLECTIONS = [
  'projects',
  'planSteps',
  'assets',
  'characters',
  'scripts',
  'scriptPackages',
  'shots',
  'episodes',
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

const toAuditRow = (event: AuditSinkEvent) => ({
  actorUserId: event.actorUserId,
  actorLabel: event.actor,
  role: event.role,
  action: event.action,
  scope: event.scope,
  outcome: event.outcome,
  detail: event.detail,
  correlationId: event.correlationId,
});

export class WorkspacePersistence {
  /** Rows as stored at the cached version, to find what a save has to write. */
  private saved = new Map<string, string>();
  private cached: WorkspaceView | null = null;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(
    private readonly db: AiposDatabase,
    private readonly workspaceId: string,
    /** Content for an empty database, and the values that are not stored. */
    private readonly seed: () => WorkspaceSnapshot
  ) {}

  /** The newest saved workspace. Shared between requests: treat it as read-only, copy it to change it. */
  async current(): Promise<WorkspaceView> {
    const known = this.ifCurrent(await this.readVersions());
    if (known) return known;
    return this.enqueue(async () => {
      const versions = await this.readVersions();
      return this.ifCurrent(versions) ?? this.load(versions);
    });
  }

  /**
   * Writes what a request changed, with its audit events, in one transaction. Rejects with
   * WorkspaceConflictError, writing nothing, when the workspace moved on since the request read it.
   * `succeeded` moves the version even if no record changed, as the reply already says it did.
   */
  save(change: RequestWorkspace, succeeded: boolean): Promise<void> {
    return this.enqueue(async () => {
      if (change.contentVersion !== this.cached?.contentVersion) throw new WorkspaceConflictError();
      const wrote = await this.writeChanges(change.state, change.contentVersion, change.audit ?? [], succeeded);
      if (wrote) {
        const state = { ...change.state, auditEvents: change.state.auditEvents.slice(0, AUDIT_EVENTS_SHOWN) };
        this.cached = { state, contentVersion: change.contentVersion + 1, version: change.version + 1 };
      }
    });
  }

  /** Tells every server and browser that who can see what has changed. Returns the new version. */
  async recordAccessChange(): Promise<number> {
    const [row] = await this.db
      .update(workspace)
      .set({ accessVersion: sql`${workspace.accessVersion} + 1` })
      .where(eq(workspace.id, this.workspaceId))
      .returning({ content: workspace.contentVersion, access: workspace.accessVersion });
    if (!row) throw new Error(`Workspace ${this.workspaceId} does not exist.`);
    return row.content + row.access;
  }

  private async readVersions(): Promise<{ contentVersion: number; version: number }> {
    const [row] = await this.db
      .select({ content: workspace.contentVersion, access: workspace.accessVersion })
      .from(workspace)
      .where(eq(workspace.id, this.workspaceId));
    if (!row) throw new Error(`Workspace ${this.workspaceId} does not exist.`);
    return { contentVersion: row.content, version: row.content + row.access };
  }

  /** The cached copy, if it is at least as new as the versions just read (both only ever grow). */
  private ifCurrent(versions: { contentVersion: number; version: number }): WorkspaceView | null {
    const { cached } = this;
    return cached && cached.contentVersion >= versions.contentVersion && cached.version >= versions.version ? cached : null;
  }

  /** `versions` must be read before the rows: rows may then be newer, which only causes another load. */
  private async load(versions: { contentVersion: number; version: number }): Promise<WorkspaceView> {
    const rows = await this.readRows();
    if (rows.length === 0) {
      this.saved.clear();
      await this.writeChanges(this.seed(), versions.contentVersion, [], true).catch((err: unknown) => {
        if (!(err instanceof WorkspaceConflictError)) throw err; // another server has just seeded it
      });
      return this.load(await this.readVersions());
    }
    const state = this.seed();
    for (const collection of PERSISTED_COLLECTIONS) {
      (state[collection] as unknown[]) = [];
    }
    const saved = new Map<string, string>();
    for (const row of rows) {
      saved.set(rowKey(row.collection, row.id), fingerprint(row));
      if ((PERSISTED_COLLECTIONS as readonly string[]).includes(row.collection)) {
        (state[row.collection as PersistedCollection] as unknown[]).push(withCurrentSampleText(row.data));
      } else if ((SINGLETONS as readonly string[]).includes(row.collection)) {
        (state as unknown as Record<string, unknown>)[row.collection] = row.data;
      }
    }
    state.auditEvents = await this.readAuditEvents();
    this.saved = saved;
    this.cached = { state, ...versions };
    return this.cached;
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

  /** Returns false when there was nothing to write. */
  private async writeChanges(
    state: WorkspaceSnapshot,
    baseVersion: number,
    audit: readonly AuditSinkEvent[],
    always: boolean
  ): Promise<boolean> {
    const rows = rowsOf(state);
    const current = new Map(rows.map((r) => [rowKey(r.collection, r.id), r]));
    const changed = rows.filter((r) => this.saved.get(rowKey(r.collection, r.id)) !== fingerprint(r));
    const removed = [...this.saved.keys()].filter((key) => !current.has(key));
    if (!always && changed.length === 0 && removed.length === 0 && audit.length === 0) return false;

    await this.db.transaction(async (tx) => {
      // First, so a second server waits here and then finds the version has moved.
      const moved = await tx
        .update(workspace)
        .set({ contentVersion: baseVersion + 1 })
        .where(and(eq(workspace.id, this.workspaceId), eq(workspace.contentVersion, baseVersion)))
        .returning({ id: workspace.id });
      if (moved.length === 0) throw new WorkspaceConflictError();
      if (audit.length > 0) {
        await tx.insert(auditEvent).values(audit.map((e) => ({ ...toAuditRow(e), workspaceId: this.workspaceId })));
      }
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
    return true;
  }
}
