import { Router, type Request, type Response } from 'express';
import { z } from 'zod';
import type { AiposDatabase } from '../db/client.ts';
import { recordAudit, setWorkspaceRole } from '../access/directory.ts';
import {
  createInvitation,
  existingProjectIds,
  findMemberRole,
  findUserIdByEmail,
  INVITATION_TTL_DAYS,
  listMembers,
  listPendingInvitations,
  removeMember,
  revokeInvitation,
  updateMemberAccess,
} from '../access/members.ts';
import { currentPrincipal, type Principal } from '../access/requestContext.ts';
import { ASSIGNABLE_ROLES, ROLE_LABELS } from '../access/roles.ts';

/**
 * Owner-only people management (authorised by policy.ts with `members:manage`).
 * Invitations replace self sign-up: the Owner shares a one-time link.
 */

const MAX_PROJECTS = 200;

const roleSchema = z.enum(ASSIGNABLE_ROLES as unknown as [string, ...string[]]);
const projectIdsSchema = z.array(z.string().trim().min(1).max(64)).max(MAX_PROJECTS);

const inviteSchema = z.object({
  email: z.string().trim().toLowerCase().email('Enter a valid email address.').max(254),
  role: roleSchema,
  projectIds: projectIdsSchema.default([]),
});

const updateSchema = z
  .object({ role: roleSchema.optional(), projectIds: projectIdsSchema.optional() })
  .refine((v) => v.role !== undefined || v.projectIds !== undefined, 'Nothing to change.');

function principalOf(res: Response): Principal | null {
  const principal = currentPrincipal();
  if (!principal) res.status(401).json({ error: 'Sign in required.' });
  return principal ?? null;
}

function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? 'Invalid request.';
}

async function audit(db: AiposDatabase, principal: Principal, action: string, detail: string) {
  await recordAudit(db, {
    workspaceId: principal.workspaceId,
    actorUserId: principal.userId,
    actorLabel: principal.name,
    role: principal.roleLabel,
    action,
    scope: 'global://workspace/members',
    outcome: 'allowed',
    detail,
    correlationId: principal.correlationId,
  });
}

export function createAdminRouter(db: AiposDatabase, baseURL: string, signInCodes = true): Router {
  /** Nobody is shown as protected by two-step sign-in while codes are off for this run. */
  const membersNow = async (workspaceId: string) =>
    (await listMembers(db, workspaceId)).map((m) => ({ ...m, mfaEnrolled: signInCodes && m.mfaEnrolled }));
  const router = Router();

  router.get('/admin/members', async (_req, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      res.json({
        members: await membersNow(principal.workspaceId),
        assignableRoles: ASSIGNABLE_ROLES.map((id) => ({ id, label: ROLE_LABELS[id] })),
      });
    } catch (err) {
      next(err);
    }
  });

  router.patch('/admin/members/:userId', async (req: Request, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      const parsed = updateSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: firstIssue(parsed.error) });
        return;
      }
      const userId = String(req.params.userId);
      if (userId === principal.userId) {
        res.status(400).json({ error: 'You cannot change your own role or access.' });
        return;
      }
      const currentRole = await findMemberRole(db, principal.workspaceId, userId);
      if (!currentRole) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }
      if (currentRole === 'owner') {
        res.status(400).json({ error: 'The Owner’s access cannot be changed here.' });
        return;
      }
      const projectIds = parsed.data.projectIds
        ? await existingProjectIds(db, principal.workspaceId, parsed.data.projectIds)
        : undefined;
      if (projectIds && projectIds.length !== new Set(parsed.data.projectIds).size) {
        res.status(400).json({ error: 'One or more projects do not exist.' });
        return;
      }
      const role = parsed.data.role as (typeof ASSIGNABLE_ROLES)[number] | undefined;
      await updateMemberAccess(db, principal.workspaceId, userId, { role, projectIds });
      await audit(
        db,
        principal,
        'MEMBER_ACCESS_CHANGED',
        `Changed access for user ${userId}: ${role ? `role ${role}` : 'role unchanged'}; ${projectIds ? `${projectIds.length} project(s)` : 'projects unchanged'}.`
      );
      res.json({ members: await membersNow(principal.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/members/:userId/remove', async (req, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      const userId = String(req.params.userId);
      if (userId === principal.userId) {
        res.status(400).json({ error: 'You cannot remove yourself.' });
        return;
      }
      const role = await findMemberRole(db, principal.workspaceId, userId);
      if (!role) {
        res.status(404).json({ error: 'Member not found.' });
        return;
      }
      if (role === 'owner') {
        res.status(400).json({ error: 'The Owner cannot be removed.' });
        return;
      }
      await removeMember(db, principal.workspaceId, userId);
      await audit(db, principal, 'MEMBER_REMOVED', `Removed user ${userId} (${role}) and ended their sessions.`);
      res.json({ members: await membersNow(principal.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.get('/admin/invitations', async (_req, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      res.json({ invitations: await listPendingInvitations(db, principal.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/invitations', async (req, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      const parsed = inviteSchema.safeParse(req.body);
      if (!parsed.success) {
        res.status(400).json({ error: firstIssue(parsed.error) });
        return;
      }
      const members = await membersNow(principal.workspaceId);
      if (members.some((m) => m.email === parsed.data.email)) {
        res.status(409).json({ error: 'This person is already a member.' });
        return;
      }
      const requested = [...new Set(parsed.data.projectIds)];
      const projectIds = await existingProjectIds(db, principal.workspaceId, requested);
      if (projectIds.length !== requested.length) {
        res.status(400).json({ error: 'One or more projects do not exist.' });
        return;
      }
      const role = parsed.data.role as (typeof ASSIGNABLE_ROLES)[number];
      // Someone removed earlier keeps their account: the Owner restores access directly
      // (an invitation link must never attach to an existing account).
      const existingUserId = await findUserIdByEmail(db, parsed.data.email);
      if (existingUserId) {
        await setWorkspaceRole(db, principal.workspaceId, existingUserId, role);
        await updateMemberAccess(db, principal.workspaceId, existingUserId, { projectIds });
        await audit(db, principal, 'MEMBER_RESTORED', `Restored access for user ${existingUserId} as ${role} with ${projectIds.length} project(s).`);
        res.json({ restored: true, members: await membersNow(principal.workspaceId) });
        return;
      }
      const created = await createInvitation(db, {
        workspaceId: principal.workspaceId,
        email: parsed.data.email,
        role,
        projectIds,
        createdByUserId: principal.userId,
      });
      // The email stays out of the audit trail; the invitation id links the events.
      await audit(
        db,
        principal,
        'INVITATION_CREATED',
        `Created invitation ${created.id} as ${role} for ${projectIds.length} project(s); expires in ${INVITATION_TTL_DAYS} days.`
      );
      res.status(201).json({
        id: created.id,
        link: `${baseURL}/invite/${created.token}`,
        expiresAt: created.expiresAt.toISOString(),
        invitations: await listPendingInvitations(db, principal.workspaceId),
      });
    } catch (err) {
      next(err);
    }
  });

  router.post('/admin/invitations/:id/revoke', async (req, res, next) => {
    const principal = principalOf(res);
    if (!principal) return;
    try {
      const id = String(req.params.id);
      if (!z.string().uuid().safeParse(id).success || !(await revokeInvitation(db, principal.workspaceId, id))) {
        res.status(404).json({ error: 'Invitation not found or already used.' });
        return;
      }
      await audit(db, principal, 'INVITATION_REVOKED', `Revoked invitation ${id}.`);
      res.json({ invitations: await listPendingInvitations(db, principal.workspaceId) });
    } catch (err) {
      next(err);
    }
  });

  return router;
}
