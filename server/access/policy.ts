import { Router, type NextFunction, type Request, type RequestHandler, type Response } from 'express';
import { aiposStore, type ProjectScopedKind } from '../store.ts';
import { canAccessProject, currentPrincipal } from './requestContext.ts';
import { roleHas, type Permission } from './roles.ts';

/**
 * Authorisation for every /api route (ADR 0002), kept in one table so it can be
 * reviewed in one place. Default deny: a route with no rule here is refused by
 * `requireAuthorised`, even if a handler exists for it.
 */

type ProjectSource =
  | { from: 'param' }
  | { from: 'body' }
  | { from: 'record'; kind: ProjectScopedKind };

interface Rule {
  /** Permission required; omit for "any signed-in workspace member". */
  permission?: Permission;
  /** Where to find the project the request touches; checked against membership. */
  project?: ProjectSource;
  /** Refused when NODE_ENV is production. */
  devOnly?: boolean;
  /** Allowed while the caller still has to set up two-step sign-in. */
  allowBeforeMfa?: boolean;
}

const GLOBAL_BRAIN_SCOPE = 'brain-global';

const AUTHORISED = Symbol('aipos.authorised');

type AuthorisedRequest = Request & { [AUTHORISED]?: true };

function deny(res: Response, status: 403 | 404, message: string) {
  res.status(status).json({ error: message });
}

function resolveProjectId(req: Request, source: ProjectSource): string | undefined {
  switch (source.from) {
    case 'param':
      return String(req.params.id ?? '').trim() || undefined;
    case 'body': {
      const value = (req.body as { projectId?: unknown } | undefined)?.projectId;
      return typeof value === 'string' && value.trim() ? value.trim() : undefined;
    }
    case 'record':
      return aiposStore.projectIdOf(source.kind, String(req.params.id ?? '').trim());
  }
}

function guard(rule: Rule): RequestHandler {
  return (req: Request, res: Response, next: NextFunction) => {
    const principal = currentPrincipal();
    if (!principal) {
      res.status(401).json({ error: 'Sign in required.' });
      return;
    }
    if (principal.mfaSetupPending && !rule.allowBeforeMfa) {
      res.status(403).json({ error: 'Set up two-step sign-in to continue.', code: 'MFA_SETUP_REQUIRED' });
      return;
    }
    if (rule.devOnly && process.env.NODE_ENV === 'production') {
      deny(res, 403, 'This action is not available in production.');
      return;
    }
    if (rule.permission && !roleHas(principal.role, rule.permission)) {
      deny(res, 403, `Your role (${principal.roleLabel}) is not allowed to do this.`);
      return;
    }
    if (rule.project) {
      const projectId = resolveProjectId(req, rule.project);
      // Tasks of the shared Brain belong to no project; whoever governs the Brain controls them.
      if (projectId === GLOBAL_BRAIN_SCOPE && rule.project.from === 'record' && roleHas(principal.role, 'brain:govern')) {
        (req as AuthorisedRequest)[AUTHORISED] = true;
        next();
        return;
      }
      if (!projectId && rule.project.from === 'body') {
        res.status(400).json({ error: 'projectId is required.' });
        return;
      }
      // Unknown and not-permitted look the same, so project ids cannot be probed.
      if (!projectId || !aiposStore.hasProject(projectId) || !canAccessProject(principal, projectId)) {
        deny(res, 404, 'Not found.');
        return;
      }
    }
    (req as AuthorisedRequest)[AUTHORISED] = true;
    next();
  };
}

const member: Rule = {};
const write = (project?: ProjectSource): Rule => ({ permission: 'project:write', project });
const record = (kind: ProjectScopedKind): ProjectSource => ({ from: 'record', kind });
const param: ProjectSource = { from: 'param' };
const body: ProjectSource = { from: 'body' };

export const policyRouter = Router();

policyRouter.get('/me', guard({ allowBeforeMfa: true }));
policyRouter.get('/workspace', guard(member));
// Scoping and the projectId check happen in the handler (server/routes/collections.ts).
policyRouter.get('/collections', guard(member));
policyRouter.get('/collections/:name', guard(member));
policyRouter.post('/workspace/reset', guard({ permission: 'workspace:reset', devOnly: true }));

policyRouter.get('/projects/:id', guard({ project: param }));
policyRouter.post('/projects', guard({ permission: 'project:create' }));
policyRouter.patch('/projects/:id/control', guard(write(param)));
policyRouter.patch('/projects/:id/ad-policy', guard(write(param)));
policyRouter.post('/projects/:id/sources', guard(write(param)));
policyRouter.post('/projects/:id/assets', guard(write(param)));
policyRouter.post('/projects/:id/assets/uploads', guard(write(param)));
policyRouter.post('/projects/:id/assets/complete', guard(write(param)));
policyRouter.get('/projects/:id/assets/:assetId/file', guard({ project: param }));

policyRouter.post('/production/scripts/suggest', guard(write()));
policyRouter.post('/production/scripts/generate', guard(write(body)));
policyRouter.post('/production/scripts/written', guard(write(body)));
policyRouter.post('/production/scripts/scene', guard(write(body)));
policyRouter.post(
  '/production/scripts/:id/:action(evaluate|fine-tune|estimate-cost|toggle-saving|director-takeover)',
  guard(write(record('scriptPackage')))
);

policyRouter.post('/brain/feed', guard({ permission: 'brain:contribute' }));
policyRouter.post('/brain/skills', guard({ permission: 'brain:contribute' }));
policyRouter.post('/brain/proposals/:id/decision', guard({ permission: 'brain:govern' }));
policyRouter.put('/brain/distribution/:id', guard({ permission: 'brain:govern' }));
policyRouter.post('/brain/library/:id/status', guard({ permission: 'brain:govern' }));
policyRouter.post('/brain/discovery/:id/promote', guard({ permission: 'brain:govern' }));

policyRouter.post('/clipping/analyze', guard(write(body)));
policyRouter.post('/clipping/candidates/:id/decision', guard(write(record('clipCandidate'))));

policyRouter.post('/tasks/:id/control', guard(write(record('task'))));
policyRouter.post('/rights/:id/decision', guard({ permission: 'rights:decide', project: record('rightsRecord') }));
policyRouter.post('/approvals/:id/decision', guard({ permission: 'approval:decide' }));
policyRouter.post('/providers/:id/toggle', guard({ permission: 'provider:manage' }));
// Notifications are workspace-wide and only shown to all-project roles (scopeSnapshot.ts).
policyRouter.post('/notifications/:id/read', guard({ permission: 'project:all' }));

policyRouter.post('/production/scripts/:id/text', guard(write(record('scriptPackage'))));
policyRouter.post('/production/scripts/:id/shots', guard(write(record('scriptPackage'))));
policyRouter.post('/production/shots/:id/plan', guard(write(record('shot'))));
policyRouter.post('/production/shots/:id/takes', guard(write(record('shot'))));
policyRouter.post('/production/shots/:id/takes/:takeId/review', guard(write(record('shot'))));
policyRouter.post('/production/scripts/:id/episode/voice', guard(write(record('scriptPackage'))));
policyRouter.post('/production/episodes/:id/voice/:trackId/use', guard(write(record('episode'))));
policyRouter.post('/production/scripts/:id/episode/cuts', guard(write(record('scriptPackage'))));
policyRouter.post('/production/episodes/:id/cuts/:cutId/review', guard(write(record('episode'))));

policyRouter.post('/production/trailers/:id/toggle-moment', guard(write(record('trailerCut'))));
policyRouter.post('/production/trailers/:id/spoiler-ceiling', guard(write(record('trailerCut'))));
policyRouter.post('/production/trailers/:id/lifecycle', guard(write(record('trailerCut'))));
policyRouter.post('/production/campaigns/:id/update', guard(write(record('campaignItem'))));

policyRouter.post('/production/faceless/channels', guard(write()));
policyRouter.post('/production/faceless/topics', guard(write(body)));
policyRouter.post('/production/faceless/topics/:id/advance', guard(write(record('facelessTopic'))));

const manageMembers: Rule = { permission: 'members:manage' };
policyRouter.get('/admin/members', guard(manageMembers));
policyRouter.patch('/admin/members/:userId', guard(manageMembers));
policyRouter.post('/admin/members/:userId/remove', guard(manageMembers));
policyRouter.get('/admin/invitations', guard(manageMembers));
policyRouter.post('/admin/invitations', guard(manageMembers));
policyRouter.post('/admin/invitations/:id/revoke', guard(manageMembers));

/** Last line of defence: refuses any request no rule above approved. */
export function requireAuthorised(req: Request, res: Response, next: NextFunction) {
  if ((req as AuthorisedRequest)[AUTHORISED]) {
    next();
    return;
  }
  deny(res, 403, 'This action has no access rule and is refused.');
}
