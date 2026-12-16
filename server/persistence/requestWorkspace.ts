import { AsyncLocalStorage } from 'node:async_hooks';
import type { AuditEvent, WorkspaceSnapshot } from '../../src/types/aipos.ts';

export interface AuditSinkEvent extends AuditEvent {
  actorUserId: string | null;
}

/** The workspace as one request sees it. Reads share the server's copy; a write gets its own. */
export interface RequestWorkspace {
  state: WorkspaceSnapshot;
  /** Content version `state` was read at; a save goes through only if it is still the newest. */
  contentVersion: number;
  /** What browsers compare: moves on with every content or access change. */
  version: number;
  /** Audit events of a write, saved together with it. Null for reads. */
  audit: AuditSinkEvent[] | null;
}

const storage = new AsyncLocalStorage<RequestWorkspace>();

export function runWithWorkspace<T>(workspace: RequestWorkspace, fn: () => T): T {
  return storage.run(workspace, fn);
}

export function currentWorkspace(): RequestWorkspace | undefined {
  return storage.getStore();
}
