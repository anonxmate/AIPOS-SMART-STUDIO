import type { WorkspaceSnapshot } from '../types/aipos';

/**
 * Hands a screen only the workspace fields it declares (its `*_LISTS` constant), so a
 * screen cannot quietly start reading data it does not name. The values are the same
 * arrays the app already holds, so nothing is copied or fetched again.
 */
export function pickLists<K extends keyof WorkspaceSnapshot>(
  workspace: WorkspaceSnapshot,
  names: readonly K[]
): Pick<WorkspaceSnapshot, K> {
  return Object.fromEntries(names.map((name) => [name, workspace[name]])) as Pick<WorkspaceSnapshot, K>;
}
