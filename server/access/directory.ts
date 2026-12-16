import { and, count, eq } from 'drizzle-orm';
import type { AiposDatabase } from '../db/client.ts';
import { auditEvent, project, projectMember, user, workspace, workspaceMember } from '../db/schema.ts';
import { isWorkspaceRole, type WorkspaceRole } from './roles.ts';

/** Single workspace until multi-workspace support is needed (ADR 0002, D9). */
export const DEFAULT_WORKSPACE_ID = 'ws-default';
export const DEFAULT_WORKSPACE_NAME = 'AIPOS Studios';

export interface ProjectRegistration {
  id: string;
  code: string;
  title: string;
  division: string;
  isolationNamespace: string;
}

export interface Membership {
  workspaceId: string;
  role: WorkspaceRole;
}

export interface AuditRecord {
  workspaceId: string;
  actorUserId: string | null;
  actorLabel: string;
  role: string;
  action: string;
  scope: string;
  outcome: string;
  detail: string;
  correlationId: string;
}

export async function ensureWorkspace(db: AiposDatabase, id = DEFAULT_WORKSPACE_ID, name = DEFAULT_WORKSPACE_NAME) {
  await db.insert(workspace).values({ id, name }).onConflictDoNothing();
}

export async function registerProjects(
  db: AiposDatabase,
  workspaceId: string,
  projects: readonly ProjectRegistration[],
  createdByUserId: string | null = null
) {
  if (projects.length === 0) return;
  await db
    .insert(project)
    .values(projects.map((p) => ({ ...p, workspaceId, createdByUserId })))
    .onConflictDoNothing();
}

export async function addProjectMember(db: AiposDatabase, projectId: string, userId: string) {
  await db.insert(projectMember).values({ projectId, userId }).onConflictDoNothing();
}

export async function setWorkspaceRole(db: AiposDatabase, workspaceId: string, userId: string, role: WorkspaceRole) {
  await db
    .insert(workspaceMember)
    .values({ workspaceId, userId, role })
    .onConflictDoUpdate({ target: [workspaceMember.workspaceId, workspaceMember.userId], set: { role } });
}

export async function findMembership(db: AiposDatabase, userId: string): Promise<Membership | null> {
  const rows = await db
    .select({ workspaceId: workspaceMember.workspaceId, role: workspaceMember.role })
    .from(workspaceMember)
    .where(eq(workspaceMember.userId, userId))
    .limit(1);
  const row = rows[0];
  if (!row || !isWorkspaceRole(row.role)) return null;
  return { workspaceId: row.workspaceId, role: row.role };
}

export async function listProjectIdsForUser(db: AiposDatabase, workspaceId: string, userId: string): Promise<Set<string>> {
  const rows = await db
    .select({ id: projectMember.projectId })
    .from(projectMember)
    .innerJoin(project, eq(project.id, projectMember.projectId))
    .where(and(eq(projectMember.userId, userId), eq(project.workspaceId, workspaceId)));
  return new Set(rows.map((r) => r.id));
}

export async function countUsers(db: AiposDatabase): Promise<number> {
  const [row] = await db.select({ value: count() }).from(user);
  return row?.value ?? 0;
}

export async function recordAudit(db: AiposDatabase, record: AuditRecord) {
  await db.insert(auditEvent).values(record);
}
