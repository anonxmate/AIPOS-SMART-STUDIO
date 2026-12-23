import { Router } from 'express';
import type { WorkspaceSnapshot } from '../../src/types/aipos.ts';
import { scopedSnapshot } from '../access/scopeSnapshot.ts';
import { canAccessProject, currentPrincipal } from '../access/requestContext.ts';
import { aiposStore } from '../store.ts';

/**
 * Scoped reads, one list at a time (M1: the step away from downloading the whole
 * workspace with GET /api/workspace, which stays for now as the compatibility endpoint).
 *
 *   GET /api/collections/:name               the list, as the caller may see it
 *   GET /api/collections/:name?projectId=…   only that project's records
 *
 * Every answer is cut from scopedSnapshot(), the same function that scopes
 * /api/workspace, so project isolation is decided in exactly one place (ADR 0002).
 */

/** Names of the WorkspaceSnapshot fields that are lists. */
type ListName = {
  [K in keyof WorkspaceSnapshot]: WorkspaceSnapshot[K] extends readonly unknown[] ? K : never;
}[keyof WorkspaceSnapshot];

/**
 * How each list relates to projects. Typed as a complete Record, so a list added to
 * WorkspaceSnapshot fails to compile here until someone decides how it is scoped.
 * - project:   records carry projectId; ?projectId= narrows to one project
 * - projectId: the projects list itself; ?projectId= picks that project
 * - workspace: not tied to one project; ?projectId= is refused
 */
const LIST_SCOPE: Record<ListName, 'project' | 'projectId' | 'workspace'> = {
  projects: 'projectId',
  planSteps: 'project',
  assets: 'project',
  characters: 'project',
  scripts: 'project',
  scriptPackages: 'project',
  shots: 'project',
  episodes: 'project',
  trailerCuts: 'project',
  campaignItems: 'project',
  facelessTopics: 'project',
  documentarySources: 'project',
  clipCandidates: 'project',
  tasks: 'project',
  rightsRecords: 'project',
  costLedger: 'project',
  aiProviders: 'workspace',
  providers: 'workspace',
  roles: 'workspace',
  facelessChannels: 'workspace',
  approvals: 'workspace',
  notifications: 'workspace',
  auditEvents: 'workspace',
  submissions: 'workspace',
  proposals: 'workspace',
  knowledgeLibrary: 'workspace',
  skillPlans: 'workspace',
  discoveryFindings: 'workspace',
};

function isListName(value: string): value is ListName {
  return Object.prototype.hasOwnProperty.call(LIST_SCOPE, value);
}

/** Same answer for "not yours" and "does not exist", so ids cannot be probed. */
const NOT_FOUND = { error: 'Not found.' };

export const collectionsRouter = Router();

/** Longest names= value accepted; all list names together are well under this. */
const MAX_NAMES_LENGTH = 512;

/**
 *   GET /api/collections?names=a,b,c   several whole lists in one request, as the caller
 *   may see them: { lists: { a: [...], b: [...] } }. Each name once; unknown names refused.
 */
collectionsRouter.get('/collections', (req, res) => {
  const raw = req.query.names;
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MAX_NAMES_LENGTH) {
    res.status(400).json({ error: 'Give names once, as a comma-separated list.' });
    return;
  }
  const names = raw.split(',').map((n) => n.trim());
  if (names.some((n) => !isListName(n)) || new Set(names).size !== names.length) {
    res.status(400).json({ error: 'Each name must be a known list, given once.' });
    return;
  }
  const snapshot = scopedSnapshot();
  const lists = Object.fromEntries((names as ListName[]).map((n) => [n, snapshot[n]]));
  res.json({ lists });
});

collectionsRouter.get('/collections/:name', (req, res) => {
  const name = String(req.params.name);
  if (!isListName(name)) {
    res.status(404).json(NOT_FOUND);
    return;
  }

  const rawProjectId = req.query.projectId;
  if (rawProjectId !== undefined && typeof rawProjectId !== 'string') {
    res.status(400).json({ error: 'Give projectId once.' });
    return;
  }
  const projectId = rawProjectId?.trim();
  const scope = LIST_SCOPE[name];

  if (projectId !== undefined) {
    if (scope === 'workspace') {
      res.status(400).json({ error: `"${name}" is not tied to one project.` });
      return;
    }
    const principal = currentPrincipal();
    if (!principal || !projectId || !aiposStore.hasProject(projectId) || !canAccessProject(principal, projectId)) {
      res.status(404).json(NOT_FOUND);
      return;
    }
  }

  const items: readonly unknown[] = scopedSnapshot()[name];
  if (projectId === undefined) {
    res.json({ name, items });
    return;
  }
  const key = scope === 'projectId' ? 'id' : 'projectId';
  res.json({ name, items: items.filter((item) => (item as Record<string, unknown>)[key] === projectId) });
});
