import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import type { AiposAuth } from '../auth/auth.ts';
import { AccountExistsError, createAccount, newAccountSchema } from '../auth/accounts.ts';
import type { AiposDatabase } from '../db/client.ts';
import { addProjectMember, recordAudit } from '../access/directory.ts';
import {
  claimInvitation,
  existingProjectIds,
  findUsableInvitation,
  recordInvitationUser,
  releaseInvitation,
} from '../access/members.ts';
import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../access/roles.ts';

/** Public endpoints for opening and accepting an invitation link. The token is the only credential. */

const tokenSchema = z.string().regex(/^[A-Za-z0-9_-]{40,64}$/);
const acceptSchema = newAccountSchema.pick({ name: true, password: true });

const INVALID_LINK = 'This invitation link is invalid, expired, revoked or already used.';

export function createInvitationRouter(auth: AiposAuth, db: AiposDatabase): Router {
  const router = Router();

  router.get('/:token', async (req, res, next) => {
    try {
      const token = tokenSchema.safeParse(req.params.token);
      const found = token.success ? await findUsableInvitation(db, token.data) : null;
      if (!found) {
        res.status(404).json({ error: INVALID_LINK });
        return;
      }
      res.json({ email: found.email, roleLabel: ROLE_LABELS[found.role], expiresAt: found.expiresAt.toISOString() });
    } catch (err) {
      next(err);
    }
  });

  router.post('/:token/accept', async (req, res, next) => {
    try {
      const token = tokenSchema.safeParse(req.params.token);
      const found = token.success ? await findUsableInvitation(db, token.data) : null;
      if (!found || !(ASSIGNABLE_ROLES as readonly string[]).includes(found.role)) {
        res.status(404).json({ error: INVALID_LINK });
        return;
      }
      const parsed = acceptSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid details.' });
        return;
      }
      if (!(await claimInvitation(db, found.id))) {
        res.status(404).json({ error: INVALID_LINK });
        return;
      }

      let account: { id: string; name: string };
      try {
        account = await createAccount(
          auth,
          db,
          { name: parsed.data.name, email: found.email, password: parsed.data.password },
          found.workspaceId,
          found.role
        );
      } catch (err) {
        await releaseInvitation(db, found.id);
        if (err instanceof AccountExistsError) {
          res.status(409).json({ error: 'An account with this email already exists. Ask the Owner for help.' });
          return;
        }
        throw err;
      }

      await recordInvitationUser(db, found.id, account.id);
      // Projects may have been deleted since the invitation was made.
      const projectIds = await existingProjectIds(db, found.workspaceId, found.projectIds);
      for (const projectId of projectIds) {
        await addProjectMember(db, projectId, account.id);
      }
      await recordAudit(db, {
        workspaceId: found.workspaceId,
        actorUserId: account.id,
        actorLabel: account.name,
        role: ROLE_LABELS[found.role],
        action: 'INVITATION_ACCEPTED',
        scope: 'global://workspace/members',
        outcome: 'allowed',
        detail: `Accepted invitation ${found.id} as ${found.role} with ${projectIds.length} project(s).`,
        correlationId: `corr-${crypto.randomUUID()}`,
      });
      res.status(201).json({ ok: true, email: found.email });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
