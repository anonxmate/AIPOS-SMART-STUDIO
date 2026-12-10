import crypto from 'node:crypto';
import { Router, type Request } from 'express';
import type { AiposDatabase } from '../db/client.ts';
import { countUsers, DEFAULT_WORKSPACE_ID, recordAudit } from '../access/directory.ts';
import { ROLE_LABELS } from '../access/roles.ts';
import { AccountExistsError, createAccount, newAccountSchema } from './accounts.ts';
import type { AiposAuth } from './auth.ts';

export interface SetupOptions {
  /** If set, owner setup must send it in the `X-AIPOS-Setup-Token` header. */
  setupToken?: string;
  /** Allow setup without a token from this machine (development only). */
  allowLoopbackSetup: boolean;
}

const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

function tokenMatches(expected: string | undefined, given: unknown): boolean {
  if (!expected || typeof given !== 'string') return false;
  const a = Buffer.from(expected);
  const b = Buffer.from(given);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function setupAllowed(req: Request, options: SetupOptions): boolean {
  if (tokenMatches(options.setupToken, req.get('x-aipos-setup-token'))) return true;
  return options.allowLoopbackSetup && LOOPBACK.has(req.socket.remoteAddress ?? '');
}

/**
 * First-run setup: creates the single Owner account when no user exists yet.
 * After that it is permanently closed; further accounts are created by the Owner.
 */
export function createSetupRouter(auth: AiposAuth, db: AiposDatabase, options: SetupOptions): Router {
  const router = Router();
  let inFlight: Promise<unknown> = Promise.resolve();

  router.get('/status', async (_req, res, next) => {
    try {
      res.json({ needsOwner: (await countUsers(db)) === 0 });
    } catch (err) {
      next(err);
    }
  });

  router.post('/owner', async (req, res, next) => {
    // Serialise attempts so two first-run requests cannot both create an owner.
    const attempt = inFlight.then(async () => {
      if ((await countUsers(db)) > 0) {
        res.status(409).json({ error: 'Setup is already complete. Sign in instead.' });
        return;
      }
      if (!setupAllowed(req, options)) {
        res.status(403).json({ error: 'Owner setup needs the setup token configured on the server.' });
        return;
      }
      const parsed = newAccountSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid details.' });
        return;
      }
      const owner = await createAccount(auth, db, parsed.data, DEFAULT_WORKSPACE_ID, 'owner');
      await recordAudit(db, {
        workspaceId: DEFAULT_WORKSPACE_ID,
        actorUserId: owner.id,
        actorLabel: owner.name,
        role: ROLE_LABELS.owner,
        action: 'OWNER_ACCOUNT_CREATED',
        scope: 'global://workspace',
        outcome: 'allowed',
        detail: 'First-run setup created the Owner account.',
        correlationId: `corr-${crypto.randomUUID()}`,
      });
      res.status(201).json({ ok: true });
    });
    inFlight = attempt.catch(() => undefined);
    try {
      await attempt;
    } catch (err) {
      if (err instanceof AccountExistsError) {
        res.status(409).json({ error: err.message });
        return;
      }
      next(err);
    }
  });

  return router;
}
