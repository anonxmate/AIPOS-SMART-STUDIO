import type { RequestHandler } from 'express';
import { currentWorkspace, runWithWorkspace } from './requestWorkspace.ts';
import { WorkspaceConflictError, type WorkspacePersistence } from './workspaceState.ts';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);
/** Routes that never change workspace content (they write their own tables). */
const NON_CONTENT_PREFIXES = ['/admin/'];

/** Gives every request the newest saved workspace, whichever server saved it. */
export function bindWorkspace(persistence: Pick<WorkspacePersistence, 'current'>): RequestHandler {
  return (_req, _res, next) => {
    persistence.current().then(
      (view) => runWithWorkspace({ ...view, audit: null }, () => next()),
      (err: unknown) => next(err)
    );
  };
}

/**
 * Runs write requests one at a time on this server and holds back each reply until its changes
 * are saved. A write works on its own copy, so nobody sees a change before it is saved and a
 * failed one leaves nothing to undo. If another server saved first the caller gets a 409, and if
 * saving fails a 500, never a success. Reads are not held up.
 */
export function saveBeforeReply(persistence: Pick<WorkspacePersistence, 'current' | 'save'>): RequestHandler {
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
    // A request that ends without a reply (client gone, crash) must not hold the queue, nor give
    // up its turn before that turn has come.
    let started = false;
    let saving = false;
    res.once('close', () => {
      if (started && !saving) release();
    });

    /** Resolves to false when the client left while waiting, so there is nobody to act for. */
    const start = async (): Promise<boolean> => {
      const workspace = currentWorkspace();
      if (!workspace) throw new Error('saveBeforeReply needs bindWorkspace before it');
      await waitFor;
      if (res.closed) {
        release();
        return false;
      }
      started = true;
      const latest = await persistence.current();
      Object.assign(workspace, { ...latest, state: structuredClone(latest.state), audit: [] });

      const send = res.json.bind(res);
      res.json = (body: unknown) => {
        saving = true;
        if (res.statusCode >= 500) {
          release();
          return send(body);
        }
        persistence
          .save(workspace, res.statusCode < 400)
          .then(() => void send(body), (err: unknown) => {
            if (err instanceof WorkspaceConflictError) {
              res.status(409);
              send({ error: 'Someone else saved a change at the same moment, so yours was not applied. Try again.' });
              return;
            }
            console.error('[persistence] could not save workspace change', err);
            res.status(500);
            send({ error: 'The change could not be saved, so it was not applied. Try again.' });
          })
          .finally(() => release())
          .catch((err: unknown) => console.error('[persistence] could not send the reply', err));
        return res;
      };
      return true;
    };
    start().then((ready) => {
      if (ready) next();
    }, next);
  };
}
