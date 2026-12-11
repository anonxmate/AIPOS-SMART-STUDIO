import type { RequestHandler } from 'express';
import type { WorkspaceSnapshot } from '../../src/types/aipos.ts';
import { scopedSnapshot } from './scopeSnapshot.ts';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Writes that change who can see what (memberships), not workspace content. */
const ACCESS_ONLY_PREFIXES = ['/admin/'];
export const WORKSPACE_VERSION_HEADER = 'X-AIPOS-Workspace-Version';

export type WorkspaceChanges = Partial<WorkspaceSnapshot>;

/** Serialises each field of a snapshot, so later values can be compared with it. */
function fingerprint(snapshot: WorkspaceSnapshot): Map<string, string> {
  return new Map(Object.entries(snapshot).map(([key, value]) => [key, JSON.stringify(value)]));
}

/**
 * Write routes answer `{ ..., workspace: <scoped snapshot> }`. This replaces that field
 * with `changes`: only the fields of the caller's scoped view that the write altered.
 *
 * `changes` is a diff against the server just before this write, not against what the
 * client holds, so every reply also carries `baseVersion` and `version` of a workspace
 * counter that every successful write (including membership changes) moves on. A client
 * merges `changes` only when it holds `baseVersion`; otherwise it reloads the full view.
 * When something else moved the counter while this write ran, `baseVersion` is -1, which
 * no client holds. Every /api reply sends the current version in X-AIPOS-Workspace-Version.
 *
 * Mounted after saveBeforeReply, which runs content writes one at a time, so "before"
 * cannot include another content write. Both views are scoped (ADR 0002), so changes never
 * carry more than /api/workspace would show the caller. Refusals pass through untouched.
 */
export function createAnswerWithChanges(): RequestHandler {
  let version = 0;

  return (req, res, next) => {
    res.setHeader(WORKSPACE_VERSION_HEADER, String(version));
    if (!WRITE_METHODS.has(req.method)) {
      next();
      return;
    }

    if (ACCESS_ONLY_PREFIXES.some((p) => req.path.startsWith(p))) {
      const send = res.json.bind(res);
      res.json = (body: unknown) => {
        if (res.statusCode < 400) res.setHeader(WORKSPACE_VERSION_HEADER, String(++version));
        return send(body);
      };
      next();
      return;
    }

    const startVersion = version;
    const before = fingerprint(scopedSnapshot());
    const send = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.statusCode >= 400) return send(body);
      const baseVersion = version === startVersion ? startVersion : -1;
      version += 1;
      res.setHeader(WORKSPACE_VERSION_HEADER, String(version));
      if (!body || typeof body !== 'object' || !('workspace' in body)) return send(body);
      const { workspace, ...rest } = body as { workspace: WorkspaceSnapshot } & Record<string, unknown>;
      const changes: WorkspaceChanges = Object.fromEntries(
        Object.entries(workspace).filter(([key, value]) => before.get(key) !== JSON.stringify(value))
      );
      return send({ ...rest, changes, baseVersion, version });
    };
    next();
  };
}
