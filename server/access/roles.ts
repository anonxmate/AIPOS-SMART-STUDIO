/**
 * Workspace roles and what each may do (ADR 0002). The labels match the seven
 * roles shown in the app (server/seedData.ts). This table is the single place
 * to change authority; learning content and agents can never write to it.
 */

export const WORKSPACE_ROLES = [
  'owner',
  'production_manager',
  'clipping_manager',
  'knowledge_curator',
  'editor',
  'viewer',
  'agent',
] as const;

export type WorkspaceRole = (typeof WORKSPACE_ROLES)[number];

export const ROLE_LABELS: Record<WorkspaceRole, string> = {
  owner: 'Owner / Super Admin',
  production_manager: 'Production Manager',
  clipping_manager: 'Clipping Manager',
  knowledge_curator: 'Researcher / Knowledge Curator',
  editor: 'Editor / Creative Team',
  viewer: 'Viewer / Reviewer',
  agent: 'AI Agent / Worker',
};

export type Permission =
  /** See and work in every project, not only assigned ones. */
  | 'project:all'
  | 'project:create'
  /** Change content inside an assigned project. */
  | 'project:write'
  /** Add material to the Brain or draft skill plans (goes to review). */
  | 'brain:contribute'
  /** Approve, reject, distribute, retire or promote Brain knowledge. */
  | 'brain:govern'
  /** Decide spend and release approval gates. */
  | 'approval:decide'
  | 'rights:decide'
  | 'provider:manage'
  /** Invite people, change roles and project access, remove members. */
  | 'members:manage'
  | 'workspace:reset';

const ROLE_PERMISSIONS: Record<WorkspaceRole, readonly Permission[]> = {
  owner: [
    'project:all',
    'project:create',
    'project:write',
    'brain:contribute',
    'brain:govern',
    'approval:decide',
    'rights:decide',
    'provider:manage',
    'members:manage',
    'workspace:reset',
  ],
  production_manager: ['project:create', 'project:write', 'brain:contribute', 'rights:decide'],
  clipping_manager: ['project:create', 'project:write', 'brain:contribute', 'rights:decide'],
  knowledge_curator: ['project:write', 'brain:contribute'],
  editor: ['project:write', 'brain:contribute'],
  viewer: [],
  agent: [],
};

export function isWorkspaceRole(value: unknown): value is WorkspaceRole {
  return typeof value === 'string' && (WORKSPACE_ROLES as readonly string[]).includes(value);
}

export function roleHas(role: WorkspaceRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

/** Roles that must use two-step sign-in before doing anything else (ADR 0002). */
export function roleRequiresMfa(role: WorkspaceRole): boolean {
  return role === 'owner';
}

/** Roles the Owner may give through invitations or role changes (there is one Owner). */
export const ASSIGNABLE_ROLES = WORKSPACE_ROLES.filter((r) => r !== 'owner' && r !== 'agent');
