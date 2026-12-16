import crypto from 'node:crypto';
import { and, desc, eq, inArray, isNull } from 'drizzle-orm';
import type { AiposDatabase } from '../db/client.ts';
import { invitation, project, projectMember, session, user, workspaceMember } from '../db/schema.ts';
import { isWorkspaceRole, ROLE_LABELS, type WorkspaceRole } from './roles.ts';

export const INVITATION_TTL_DAYS = 7;

export interface MemberSummary {
  userId: string;
  name: string;
  email: string;
  role: WorkspaceRole;
  roleLabel: string;
  projectIds: string[];
  mfaEnrolled: boolean;
  joinedAt: string;
}

export interface InvitationSummary {
  id: string;
  email: string;
  role: WorkspaceRole;
  roleLabel: string;
  projectIds: string[];
  expiresAt: string;
  createdAt: string;
}

export function hashInvitationToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export async function listMembers(db: AiposDatabase, workspaceId: string): Promise<MemberSummary[]> {
  const rows = await db
    .select({
      userId: user.id,
      name: user.name,
      email: user.email,
      role: workspaceMember.role,
      mfaEnrolled: user.twoFactorEnabled,
      joinedAt: workspaceMember.createdAt,
    })
    .from(workspaceMember)
    .innerJoin(user, eq(user.id, workspaceMember.userId))
    .where(eq(workspaceMember.workspaceId, workspaceId))
    .orderBy(workspaceMember.createdAt);

  const userIds = rows.map((r) => r.userId);
  const assignments = userIds.length
    ? await db
        .select({ userId: projectMember.userId, projectId: projectMember.projectId })
        .from(projectMember)
        .innerJoin(project, eq(project.id, projectMember.projectId))
        .where(and(inArray(projectMember.userId, userIds), eq(project.workspaceId, workspaceId)))
    : [];

  return rows
    .filter((r) => isWorkspaceRole(r.role))
    .map((r) => {
      const role = r.role as WorkspaceRole;
      return {
        userId: r.userId,
        name: r.name,
        email: r.email,
        role,
        roleLabel: ROLE_LABELS[role],
        projectIds: assignments.filter((a) => a.userId === r.userId).map((a) => a.projectId),
        mfaEnrolled: r.mfaEnrolled,
        joinedAt: r.joinedAt.toISOString(),
      };
    });
}

export async function findMemberRole(db: AiposDatabase, workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
  const [row] = await db
    .select({ role: workspaceMember.role })
    .from(workspaceMember)
    .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
  return row && isWorkspaceRole(row.role) ? row.role : null;
}

/** Id of an existing user with this email, member or not. */
export async function findUserIdByEmail(db: AiposDatabase, email: string): Promise<string | null> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, email));
  return row?.id ?? null;
}

/** Keeps only ids of projects that exist in this workspace. */
export async function existingProjectIds(db: AiposDatabase, workspaceId: string, ids: readonly string[]): Promise<string[]> {
  if (ids.length === 0) return [];
  const rows = await db
    .select({ id: project.id })
    .from(project)
    .where(and(eq(project.workspaceId, workspaceId), inArray(project.id, [...ids])));
  return rows.map((r) => r.id);
}

/** Replaces a member's role and project assignments in one transaction. */
export async function updateMemberAccess(
  db: AiposDatabase,
  workspaceId: string,
  userId: string,
  change: { role?: WorkspaceRole; projectIds?: readonly string[] }
) {
  await db.transaction(async (tx) => {
    if (change.role) {
      await tx
        .update(workspaceMember)
        .set({ role: change.role })
        .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
    }
    if (change.projectIds) {
      const workspaceProjects = tx.select({ id: project.id }).from(project).where(eq(project.workspaceId, workspaceId));
      await tx
        .delete(projectMember)
        .where(and(eq(projectMember.userId, userId), inArray(projectMember.projectId, workspaceProjects)));
      if (change.projectIds.length > 0) {
        await tx
          .insert(projectMember)
          .values(change.projectIds.map((projectId) => ({ projectId, userId })))
          .onConflictDoNothing();
      }
    }
  });
}

/** Removes workspace access and signs the person out everywhere. The user row is kept for the audit trail. */
export async function removeMember(db: AiposDatabase, workspaceId: string, userId: string) {
  await db.transaction(async (tx) => {
    const workspaceProjects = tx.select({ id: project.id }).from(project).where(eq(project.workspaceId, workspaceId));
    await tx
      .delete(projectMember)
      .where(and(eq(projectMember.userId, userId), inArray(projectMember.projectId, workspaceProjects)));
    await tx
      .delete(workspaceMember)
      .where(and(eq(workspaceMember.workspaceId, workspaceId), eq(workspaceMember.userId, userId)));
    await tx.delete(session).where(eq(session.userId, userId));
  });
}

function pendingInvitationFilter(workspaceId: string) {
  return and(eq(invitation.workspaceId, workspaceId), isNull(invitation.acceptedAt), isNull(invitation.revokedAt));
}

export async function listPendingInvitations(db: AiposDatabase, workspaceId: string): Promise<InvitationSummary[]> {
  const rows = await db
    .select()
    .from(invitation)
    .where(pendingInvitationFilter(workspaceId))
    .orderBy(desc(invitation.createdAt));
  const now = Date.now();
  return rows
    .filter((r) => r.expiresAt.getTime() > now && isWorkspaceRole(r.role))
    .map((r) => {
      const role = r.role as WorkspaceRole;
      return {
        id: r.id,
        email: r.email,
        role,
        roleLabel: ROLE_LABELS[role],
        projectIds: r.projectIds,
        expiresAt: r.expiresAt.toISOString(),
        createdAt: r.createdAt.toISOString(),
      };
    });
}

/** Creates an invitation, revoking any earlier pending one for the same email. Returns the raw token once. */
export async function createInvitation(
  db: AiposDatabase,
  input: { workspaceId: string; email: string; role: WorkspaceRole; projectIds: readonly string[]; createdByUserId: string }
): Promise<{ id: string; token: string; expiresAt: Date }> {
  const token = crypto.randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + INVITATION_TTL_DAYS * 24 * 60 * 60 * 1000);
  const id = await db.transaction(async (tx) => {
    await tx
      .update(invitation)
      .set({ revokedAt: new Date() })
      .where(and(pendingInvitationFilter(input.workspaceId), eq(invitation.email, input.email)));
    const [row] = await tx
      .insert(invitation)
      .values({
        workspaceId: input.workspaceId,
        email: input.email,
        role: input.role,
        projectIds: [...input.projectIds],
        tokenHash: hashInvitationToken(token),
        expiresAt,
        createdByUserId: input.createdByUserId,
      })
      .returning({ id: invitation.id });
    return row.id;
  });
  return { id, token, expiresAt };
}

export async function revokeInvitation(db: AiposDatabase, workspaceId: string, id: string): Promise<boolean> {
  const rows = await db
    .update(invitation)
    .set({ revokedAt: new Date() })
    .where(and(pendingInvitationFilter(workspaceId), eq(invitation.id, id)))
    .returning({ id: invitation.id });
  return rows.length > 0;
}

/** A usable invitation for a token: not accepted, revoked or expired. */
export async function findUsableInvitation(db: AiposDatabase, token: string) {
  const [row] = await db.select().from(invitation).where(eq(invitation.tokenHash, hashInvitationToken(token)));
  if (!row || row.acceptedAt || row.revokedAt || row.expiresAt.getTime() <= Date.now()) return null;
  if (!isWorkspaceRole(row.role)) return null;
  return { ...row, role: row.role as WorkspaceRole };
}

/** Atomically claims an invitation; false if it was already used or revoked. */
export async function claimInvitation(db: AiposDatabase, id: string): Promise<boolean> {
  const rows = await db
    .update(invitation)
    .set({ acceptedAt: new Date() })
    .where(and(eq(invitation.id, id), isNull(invitation.acceptedAt), isNull(invitation.revokedAt)))
    .returning({ id: invitation.id });
  return rows.length > 0;
}

/** Undoes a claim when creating the account failed, so the link can be used again. */
export async function releaseInvitation(db: AiposDatabase, id: string) {
  await db.update(invitation).set({ acceptedAt: null }).where(and(eq(invitation.id, id), isNull(invitation.acceptedUserId)));
}

export async function recordInvitationUser(db: AiposDatabase, id: string, userId: string) {
  await db.update(invitation).set({ acceptedUserId: userId }).where(eq(invitation.id, id));
}
