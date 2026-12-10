import { AsyncLocalStorage } from 'node:async_hooks';
import type { WorkspaceRole } from './roles.ts';

/** Who is acting for the current request. Set once per request after sign-in is checked. */
export interface Principal {
  userId: string;
  name: string;
  email: string;
  workspaceId: string;
  role: WorkspaceRole;
  roleLabel: string;
  /** Project ids this principal may access; `'all'` for roles with `project:all`. */
  projectIds: ReadonlySet<string> | 'all';
  correlationId: string;
}

const storage = new AsyncLocalStorage<Principal>();

export function runAsPrincipal<T>(principal: Principal, fn: () => T): T {
  return storage.run(principal, fn);
}

export function currentPrincipal(): Principal | undefined {
  return storage.getStore();
}

export function canAccessProject(principal: Principal, projectId: string): boolean {
  return principal.projectIds === 'all' || principal.projectIds.has(projectId);
}
