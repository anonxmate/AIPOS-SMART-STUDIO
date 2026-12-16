import type { RequestHandler } from 'express';
import type { WorkspaceSnapshot } from '../../src/types/aipos.ts';
import type { WorkspacePersistence } from './workspaceState.ts';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Routes that never change workspace content (they write their own tables). */
const NON_CONTENT_PREFIXES = ['/admin/'];

export interface WorkspaceStateHolder {
  rawState(): WorkspaceSnapshot;
  replaceState(next: WorkspaceSnapshot): void;
}

/**
 * Runs write requests one at a time and holds back each reply until its changes are saved.
 * One at a time means a failed save can be undone by reloading from the database without
 * discarding another request's change. If saving fails the caller gets a 500, not a success.
 * Reads are not held up.
 */
export function saveBeforeReply(
  persistence: WorkspacePersistence,
  store: WorkspaceStateHolder,
  reload: () => Promise<void>
): RequestHandler {
  let previous: Promise<void> = Promise.resolve();

  return (req, res, next) => {
    if (!WRITE_METHODS.has(req.method) || NON_CONTENT_PREFIXES.some((p) => req.path.startsWith(p))) {
      next();
      return;
    }

    let release!: () => void;
    const turn = new Promise<void>((resolve) => {
      release = resolve;
    });
    const waitFor = previous;
    previous = previous.then(() => turn);
    // A request that ends without a reply (client gone, crash) must not hold the queue.
    // Once a save has started, only its end may release the turn, or a failed save could undo the next change.
    let saving = false;
    res.once('close', () => {
      if (!saving) release();
    });

    void waitFor.then(() => {
      const send = res.json.bind(res);
      res.json = (body: unknown) => {
        saving = true;
        persistence
          .save(store.rawState())
          .then(() => {
            send(body);
          })
          .catch(async (err: unknown) => {
            console.error('[persistence] could not save workspace change; reloading from database', err);
            await reload().catch((reloadErr: unknown) => console.error('[persistence] reload failed', reloadErr));
            if (!res.headersSent) {
              res.status(500);
              send({ error: 'The change could not be saved, so it was not applied. Try again.' });
            }
          })
          .finally(() => release());
        return res;
      };
      next();
    });
  };
}
