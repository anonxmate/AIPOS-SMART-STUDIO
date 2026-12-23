import { Router, type RequestHandler } from 'express';
import type { ZodType } from 'zod';
import * as body from '../contracts/apiRequests.ts';

/**
 * Request validation in front of the API (M1). Mirrors policy.ts: every write route needs an
 * explicit rule, and `requireValidated` refuses any write that no rule covered, so a new route
 * cannot ship without a contract. A valid body replaces `req.body` with the parsed, unknown-key-free
 * value.
 */

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function validate(schema: ZodType): RequestHandler {
  return (req, res, next) => {
    const input = req.body === undefined || req.body === null ? {} : req.body;
    const parsed = schema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0];
      const where = issue?.path.length ? `${issue.path.join('.')}: ` : '';
      res
        .status(400)
        .json({ error: `Invalid request. ${where}${issue?.message ?? 'Check the submitted fields.'}`, code: 'INVALID_REQUEST' });
      return;
    }
    // Unset (null) fields become absent so handlers apply their defaults.
    req.body = Object.fromEntries(
      Object.entries(parsed.data as Record<string, unknown>).filter(([, value]) => value !== null)
    );
    res.locals.validated = true;
    next();
  };
}

/** For routes that check their own body with Zod (server/routes/admin.ts, server/routes/files.ts). */
const handlerValidates: RequestHandler = (_req, res, next) => {
  res.locals.validated = true;
  next();
};

export const validationRouter = Router();
const v = validationRouter;

v.post('/workspace/reset', validate(body.emptyBody));

v.post('/projects', validate(body.createProjectBody));
v.patch('/projects/:id/control', validate(body.projectControlBody));
v.patch('/projects/:id/ad-policy', validate(body.enabledBody));
v.post('/projects/:id/sources', validate(body.documentarySourceBody));
v.post('/projects/:id/assets', handlerValidates); // raw file; checked in server/routes/files.ts
v.post('/projects/:id/assets/uploads', validate(body.startUploadBody));
v.post('/projects/:id/assets/complete', validate(body.completeUploadBody));

v.post('/production/scripts/suggest', validate(body.scriptSuggestBody));
v.post('/production/scripts/generate', validate(body.scriptGenerateBody));
v.post('/production/scripts/scene', validate(body.manualSceneBody));
v.post('/production/scripts/:id/fine-tune', validate(body.fineTuneBody));
v.post('/production/scripts/:id/toggle-saving', validate(body.toggleSavingBody));
v.post('/production/scripts/:id/:action(evaluate|estimate-cost|director-takeover)', validate(body.emptyBody));

v.post('/brain/feed', validate(body.brainFeedBody));
v.post('/brain/proposals/:id/decision', validate(body.proposalDecisionBody));
v.put('/brain/distribution/:id', validate(body.distributionBody));
v.post('/brain/library/:id/status', validate(body.libraryStatusBody));
v.post('/brain/discovery/:id/promote', validate(body.emptyBody));
v.post('/brain/skills', validate(body.skillPlanBody));

v.post('/clipping/analyze', validate(body.clipAnalyzeBody));
v.post('/clipping/candidates/:id/decision', validate(body.clipDecisionBody));

v.post('/tasks/:id/control', validate(body.taskControlBody));
v.post('/rights/:id/decision', validate(body.rightsDecisionBody));
v.post('/approvals/:id/decision', validate(body.approvalDecisionBody));
v.post('/providers/:id/toggle', validate(body.enabledBody));
v.post('/notifications/:id/read', validate(body.emptyBody));

v.post('/production/scripts/written', validate(body.writtenScriptBody));
v.post('/production/scripts/:id/text', validate(body.scriptTextBody));
v.post('/production/scripts/:id/shots', validate(body.prepareShotsBody));
v.post('/production/shots/:id/plan', validate(body.shotPlanBody));
v.post('/production/shots/:id/takes', validate(body.shotTakeBody));
v.post('/production/shots/:id/takes/:takeId/review', validate(body.takeReviewBody));
v.post('/production/scripts/:id/episode/voice', validate(body.voiceTrackBody));
v.post('/production/episodes/:id/voice/:trackId/use', validate(body.voiceTrackUseBody));
v.post('/production/scripts/:id/episode/cuts', validate(body.episodeCutBody));
v.post('/production/episodes/:id/cuts/:cutId/review', validate(body.takeReviewBody));

v.post('/production/trailers/:id/toggle-moment', validate(body.trailerMomentBody));
v.post('/production/trailers/:id/spoiler-ceiling', validate(body.spoilerCeilingBody));
v.post('/production/trailers/:id/lifecycle', validate(body.trailerLifecycleBody));
v.post('/production/campaigns/:id/update', validate(body.campaignUpdateBody));

v.post('/production/faceless/channels', validate(body.facelessChannelBody));
v.post('/production/faceless/topics', validate(body.facelessTopicBody));
v.post('/production/faceless/topics/:id/advance', validate(body.facelessAdvanceBody));

v.patch('/admin/members/:userId', handlerValidates);
v.post('/admin/members/:userId/remove', handlerValidates);
v.post('/admin/invitations', handlerValidates);
v.post('/admin/invitations/:id/revoke', handlerValidates);

/** Refuses any write that no validation rule covered. */
export const requireValidated: RequestHandler = (req, res, next) => {
  if (WRITE_METHODS.has(req.method) && !res.locals.validated) {
    res.status(400).json({ error: 'This request is not accepted.', code: 'NO_CONTRACT' });
    return;
  }
  next();
};
