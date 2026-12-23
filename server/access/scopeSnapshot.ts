import type { ProjectRecords, WorkspaceSnapshot } from '../../src/types/aipos.ts';
import { aiposStore } from '../store.ts';
import { currentPrincipal, type Principal } from './requestContext.ts';

/** True when an audit scope is the project's namespace or inside it (`ns/...`), never a sibling. */
function inNamespace(scope: string, namespace: string): boolean {
  return scope === namespace || scope.startsWith(`${namespace}/`);
}

/** Project-targeted knowledge is visible only if it targets no project or one the caller may access. */
function knowledgeVisible(targetProjectIds: readonly string[] | undefined, allowed: ReadonlySet<string>): boolean {
  return !targetProjectIds || targetProjectIds.length === 0 || targetProjectIds.some((id) => allowed.has(id));
}

/**
 * Returns only what the principal may see (ADR 0002). Roles with access to all
 * projects get the full snapshot. For everyone else every field is listed
 * explicitly (no spread), so a field added to WorkspaceSnapshot fails to compile
 * here until someone decides who may see it.
 */
export function scopeSnapshot(snapshot: WorkspaceSnapshot, principal: Principal): WorkspaceSnapshot {
  const allowed = principal.projectIds;
  if (allowed === 'all') return snapshot;

  const inScope = <T extends { projectId: string }>(items: readonly T[]) => items.filter((i) => allowed.has(i.projectId));
  const projects = snapshot.projects.filter((p) => allowed.has(p.id));
  const codes = projects.map((p) => p.code);
  const namespaces = projects.map((p) => p.isolationNamespace);

  return {
    environmentMode: snapshot.environmentMode,
    geminiServerConfigured: snapshot.geminiServerConfigured,
    aiProviders: snapshot.aiProviders,
    resourceTelemetry: snapshot.resourceTelemetry,
    providers: snapshot.providers,
    roles: snapshot.roles,

    projects,
    planSteps: inScope(snapshot.planSteps),
    assets: inScope(snapshot.assets),
    characters: inScope(snapshot.characters),
    scripts: inScope(snapshot.scripts),
    scriptPackages: inScope(snapshot.scriptPackages),
    shots: inScope(snapshot.shots),
    episodes: inScope(snapshot.episodes),
    trailerCuts: inScope(snapshot.trailerCuts),
    campaignItems: inScope(snapshot.campaignItems),
    facelessChannels: snapshot.facelessChannels,
    facelessTopics: inScope(snapshot.facelessTopics),
    documentarySources: inScope(snapshot.documentarySources),
    clipCandidates: inScope(snapshot.clipCandidates),
    tasks: inScope(snapshot.tasks),
    rightsRecords: inScope(snapshot.rightsRecords),
    costLedger: inScope(snapshot.costLedger),
    approvals: snapshot.approvals.filter((a) => codes.some((code) => a.projectOrScope.startsWith(`${code} `))),
    auditEvents: snapshot.auditEvents.filter((e) => namespaces.some((ns) => inNamespace(e.scope, ns))),
    // Workspace-wide notifications are not linked to projects yet.
    notifications: [],

    // Brain: approved knowledge is shared workspace knowledge; the review queue
    // (raw submissions and pending proposals) is for Brain governors only.
    submissions: [],
    proposals: [],
    knowledgeLibrary: snapshot.knowledgeLibrary
      .filter((item) => knowledgeVisible(item.targetProjectIds, allowed))
      .map((item) =>
        item.targetProjectIds ? { ...item, targetProjectIds: item.targetProjectIds.filter((id) => allowed.has(id)) } : item
      ),
    skillPlans: snapshot.skillPlans,
    discoveryFindings: snapshot.discoveryFindings,
  };
}

/** Snapshot for the principal of the current request. */
export function scopedSnapshot(): WorkspaceSnapshot {
  const principal = currentPrincipal();
  if (!principal) {
    throw new Error('scopedSnapshot() called outside an authenticated request');
  }
  return scopeSnapshot(aiposStore.getSnapshot(), principal);
}

/**
 * One project's records, cut from an already scoped snapshot, so this answer can never
 * show more than /api/workspace would. Undefined when the project is not in the snapshot
 * (missing, or not the caller's), which callers answer with the same 404.
 */
export function projectRecords(snapshot: WorkspaceSnapshot, projectId: string): ProjectRecords | undefined {
  const project = snapshot.projects.find((p) => p.id === projectId);
  if (!project) return undefined;
  const own = <T extends { projectId: string }>(items: readonly T[]) => items.filter((i) => i.projectId === projectId);
  return {
    project,
    planSteps: own(snapshot.planSteps),
    assets: own(snapshot.assets),
    characters: own(snapshot.characters),
    scripts: own(snapshot.scripts),
    scriptPackages: own(snapshot.scriptPackages),
    shots: own(snapshot.shots),
    episodes: own(snapshot.episodes),
    trailerCuts: own(snapshot.trailerCuts),
    campaignItems: own(snapshot.campaignItems),
    facelessTopics: own(snapshot.facelessTopics),
    documentarySources: own(snapshot.documentarySources),
    clipCandidates: own(snapshot.clipCandidates),
    tasks: own(snapshot.tasks),
    rightsRecords: own(snapshot.rightsRecords),
    costLedger: own(snapshot.costLedger),
    approvals: snapshot.approvals.filter((a) => a.linkedEntityId === projectId),
  };
}
