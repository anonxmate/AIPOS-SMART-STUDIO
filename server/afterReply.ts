import type { Response } from 'express';
import { waitUntil } from '@vercel/functions';

/** Vercel may freeze the server once a reply is sent; this keeps it awake. Elsewhere it does nothing. */
export function keepAwakeFor(work: Promise<unknown>): void {
  waitUntil(work);
}

/** Runs `work` once the reply is over, however it ended. Call it while the request is being handled. */
export function afterReply(res: Response, work: () => Promise<unknown> | undefined): void {
  keepAwakeFor(
    new Promise<void>((resolve) => {
      res.once('close', () => {
        Promise.resolve(work())
          .catch((err: unknown) => console.error('[server] work after a reply failed:', err instanceof Error ? err.message : err))
          .finally(resolve);
      });
    })
  );
}
