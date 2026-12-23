import { Router, type RequestHandler, type Response } from 'express';
import { aiposStore, isSampleDataOn } from '../store.ts';
import { projectRecords, scopeSnapshot, scopedSnapshot } from '../access/scopeSnapshot.ts';
import { currentPrincipal } from '../access/requestContext.ts';
import { roleHas } from '../access/roles.ts';
import {
  analyzeClipSourceDemoFallback,
  analyzeClipSourceWithGemini,
  extractKnowledgeDemoFallback,
  extractKnowledgeWithGemini,
  generateInstantScriptSuggestions,
  generateProductionScriptDemoFallback,
  generateProductionScriptWithExternalProvider,
  generateProductionScriptWithGemini,
  isGeminiConfigured,
} from '../services/geminiService.ts';
import type {
  AiScriptProviderId,
  ClipCandidateStatus,
  ProductionVertical,
  ProjectDivision,
  ProjectStatus,
  ProposalStatus,
  RightsRiskState,
  ScriptLengthCategory,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  FacelessWorkflowStep,
  DocumentarySourceRecord,
  ProjectSummary,
} from '../../src/types/aipos.ts';

/** Side effects the API needs from the host app, set on `app.locals.services`. */
export interface ApiServices {
  /** Registers a new project for access control and makes its creator a member. */
  onProjectCreated(project: ProjectSummary, creatorUserId: string): Promise<void>;
}

export const apiRouter = Router();

/** Public liveness check; mounted before sign-in is required (server/app.ts). */
export const healthHandler: RequestHandler = (_req, res) => {
  res.json({
    ok: true,
    mode: isSampleDataOn() ? 'DEMO_PROTOTYPE' : 'REAL_WORK',
    geminiServerConfigured: isGeminiConfigured(),
    timestamp: new Date().toISOString(),
  });
};

apiRouter.get('/me', (_req, res) => {
  const principal = currentPrincipal();
  if (!principal) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  res.json({
    id: principal.userId,
    name: principal.name,
    email: principal.email,
    role: principal.role,
    roleLabel: principal.roleLabel,
    mfaEnrolled: principal.mfaEnrolled,
    mfaSetupPending: principal.mfaSetupPending,
    mfaReenrolmentCodeRequired: principal.mfaReenrolmentPending,
    canManageMembers: roleHas(principal.role, 'members:manage'),
  });
});

apiRouter.get('/workspace', (_req, res) => {
  res.json(scopedSnapshot());
});

apiRouter.post('/workspace/reset', (_req, res) => {
  // Reset puts back the starting content; on real work that would erase it.
  if (!isSampleDataOn()) {
    res.status(403).json({ error: 'Reset only works on a sample workspace. Your work was not changed.' });
    return;
  }
  aiposStore.resetDemoState();
  res.json(scopedSnapshot());
});

apiRouter.get('/projects/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  // Cut from the caller's scoped snapshot (ADR 0002); the policy guard has already checked membership.
  const data = projectRecords(scopedSnapshot(), id);
  if (!data) {
    res.status(404).json({ error: 'Not found.' });
    return;
  }
  res.json(data);
});

apiRouter.post('/projects', async (req, res, next) => {
  const { title, division, vertical, genreOrCategory, format, budgetCapUsd, summary } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 2) {
    res.status(400).json({ error: 'Project title must be at least 2 characters.' });
    return;
  }
  const validDivisions: ProjectDivision[] = ['production', 'clipping'];
  if (!validDivisions.includes(division)) {
    res.status(400).json({ error: 'Invalid division specified.' });
    return;
  }
  const validVerticals: (ProductionVertical | 'universal-clipping')[] = [
    'movie',
    'documentary',
    'cartoon',
    'real-estate',
    'faceless',
    'universal-clipping',
  ];
  if (!validVerticals.includes(vertical)) {
    res.status(400).json({ error: 'Invalid vertical specified.' });
    return;
  }

  const created = aiposStore.createProject({
    title: title.trim().slice(0, 120),
    division,
    vertical,
    genreOrCategory: String(genreOrCategory || 'General').slice(0, 80),
    format: String(format || 'Standard').slice(0, 80),
    budgetCapUsd: budgetCapUsd ?? 0,
    summary: String(summary || 'New isolated project workspace created in DEMO mode.').slice(0, 500),
  });

  const principal = currentPrincipal();
  if (!principal) {
    res.status(401).json({ error: 'Sign in required.' });
    return;
  }
  try {
    const services = req.app.locals.services as ApiServices;
    await services.onProjectCreated(created, principal.userId);
  } catch (err) {
    aiposStore.discardCreatedProject(created.id);
    next(err);
    return;
  }
  const visibleTo =
    principal.projectIds === 'all' ? principal : { ...principal, projectIds: new Set([...principal.projectIds, created.id]) };
  res.status(201).json({ project: created, workspace: scopeSnapshot(aiposStore.getSnapshot(), visibleTo) });
});

apiRouter.patch('/projects/:id/control', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, priority } = req.body ?? {};
  const validStatuses: ProjectStatus[] = ['running', 'queued', 'paused', 'blocked', 'completed', 'cancelled'];
  const validPriorities = ['high', 'normal', 'low'];

  if (status && !validStatuses.includes(status)) {
    res.status(400).json({ error: 'Invalid project status.' });
    return;
  }
  if (priority && !validPriorities.includes(priority)) {
    res.status(400).json({ error: 'Invalid project priority.' });
    return;
  }

  const updated = aiposStore.updateProjectControl(id, { status, priority });
  if (!updated) {
    res.status(404).json({ error: 'Project not found.' });
    return;
  }
  res.json({ project: updated, workspace: scopedSnapshot() });
});

apiRouter.patch('/projects/:id/ad-policy', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { enabled } = req.body ?? {};
  const result = aiposStore.toggleProjectAdPolicy(id, Boolean(enabled));
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ project: result.project, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/suggest', (req, res) => {
  const { vertical, genreOrStyle, lengthCategory, durationSeconds } = req.body ?? {};
  const validVerticals: ProductionVertical[] = ['movie', 'documentary', 'cartoon', 'real-estate', 'faceless'];
  const v: ProductionVertical = validVerticals.includes(vertical) ? vertical : 'movie';
  const lenCat: ScriptLengthCategory = ['short', 'medium', 'long'].includes(lengthCategory)
    ? lengthCategory
    : 'medium';
  const sec = Number(durationSeconds) > 0 ? Number(durationSeconds) : 180;

  const suggestions = generateInstantScriptSuggestions({
    vertical: v,
    genreOrStyle: String(genreOrStyle || 'General'),
    lengthCategory: lenCat,
    durationSeconds: sec,
  });
  res.json({ suggestions });
});

apiRouter.post('/production/scripts/generate', async (req, res) => {
  const {
    projectId,
    vertical,
    title,
    genreOrStyle,
    format,
    tone,
    targetLength,
    lengthCategory,
    durationSeconds,
    flavoursApplied,
    sparkPrompt,
    leadAgentTeam,
    providerId,
    mode,
  } = req.body ?? {};

  const validVerticals: ProductionVertical[] = ['movie', 'documentary', 'cartoon', 'real-estate', 'faceless'];
  if (!validVerticals.includes(vertical)) {
    res.status(400).json({ error: 'Vertical must be movie, documentary, cartoon, real-estate, or faceless.' });
    return;
  }
  if (typeof title !== 'string' || title.trim().length < 2) {
    res.status(400).json({ error: 'Please provide a working script title (minimum 2 characters).' });
    return;
  }
  if (typeof sparkPrompt !== 'string' || sparkPrompt.trim().length < 10) {
    res.status(400).json({ error: 'Please provide a story premise or creative spark (minimum 10 characters).' });
    return;
  }

  const cleanProjectId = String(projectId || 'proj-movie-01').trim();
  const cleanTitle = title.trim().slice(0, 120);
  const cleanGenre = String(genreOrStyle || 'Drama').trim().slice(0, 80);
  const cleanFormat = String(format || 'Feature Film').trim().slice(0, 80);
  const cleanTone = String(tone || 'Cinematic Suspense').trim().slice(0, 80);
  const cleanLength = String(targetLength || '10–15 min Pilot').trim().slice(0, 60);
  const cleanLenCat: ScriptLengthCategory = ['short', 'medium', 'long'].includes(lengthCategory)
    ? lengthCategory
    : 'medium';
  const cleanDuration = Math.max(15, Math.min(10800, Number(durationSeconds) || 600));
  const cleanFlavours = Array.isArray(flavoursApplied)
    ? flavoursApplied.map((f) => String(f)).slice(0, 8)
    : [];
  const cleanTeam = String(leadAgentTeam || 'Head Story & Script Director + Deep Research Team').trim().slice(0, 140);

  const selectedProvider: AiScriptProviderId = ['demo', 'gemini', 'openai', 'anthropic', 'custom'].includes(providerId)
    ? providerId
    : mode === 'gemini'
      ? 'gemini'
      : 'demo';

  if (selectedProvider === 'gemini') {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'Server GEMINI_API_KEY is not configured. Use Demo Story Engine or configure GEMINI_API_KEY in platform secrets.',
      });
      return;
    }
    try {
      const output = await generateProductionScriptWithGemini({
        vertical,
        title: cleanTitle,
        genreOrStyle: cleanGenre,
        format: cleanFormat,
        tone: cleanTone,
        targetLength: `${cleanLength} (${cleanLenCat}, ~${cleanDuration}s, Flavours: ${cleanFlavours.join(', ') || 'Standard'})`,
        sparkPrompt: sparkPrompt.trim(),
        leadAgentTeam: cleanTeam,
      });
      const pkg = aiposStore.generateScriptPackage({
        projectId: cleanProjectId,
        vertical,
        title: cleanTitle,
        genreOrStyle: cleanGenre,
        format: cleanFormat,
        tone: cleanTone,
        targetLength: cleanLength,
        lengthCategory: cleanLenCat,
        durationSeconds: cleanDuration,
        flavoursApplied: cleanFlavours,
        leadAgentTeam: cleanTeam,
        output,
        providerId: 'gemini',
        providerLabel: 'gemini-4-hydrogen (server)',
      });
      if (!pkg) {
        res.status(404).json({ error: 'Target isolated project not found.' });
        return;
      }
      res.status(201).json({ scriptPackage: pkg, workspace: scopedSnapshot() });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server Gemini script generation failed.';
      res.status(502).json({ error: `Gemini server script error: ${message}` });
      return;
    }
  }

  if (selectedProvider === 'openai' || selectedProvider === 'anthropic' || selectedProvider === 'custom') {
    try {
      const { output, providerLabel } = await generateProductionScriptWithExternalProvider({
        providerId: selectedProvider,
        vertical,
        title: cleanTitle,
        genreOrStyle: cleanGenre,
        format: cleanFormat,
        tone: cleanTone,
        targetLength: cleanLength,
        lengthCategory: cleanLenCat,
        durationSeconds: cleanDuration,
        flavoursApplied: cleanFlavours,
        sparkPrompt: sparkPrompt.trim(),
        leadAgentTeam: cleanTeam,
      });
      const pkg = aiposStore.generateScriptPackage({
        projectId: cleanProjectId,
        vertical,
        title: cleanTitle,
        genreOrStyle: cleanGenre,
        format: cleanFormat,
        tone: cleanTone,
        targetLength: cleanLength,
        lengthCategory: cleanLenCat,
        durationSeconds: cleanDuration,
        flavoursApplied: cleanFlavours,
        leadAgentTeam: cleanTeam,
        output,
        providerId: selectedProvider,
        providerLabel,
      });
      if (!pkg) {
        res.status(404).json({ error: 'Target isolated project not found.' });
        return;
      }
      res.status(201).json({ scriptPackage: pkg, workspace: scopedSnapshot() });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'External AI provider call failed.';
      res.status(400).json({ error: message });
      return;
    }
  }

  const output = generateProductionScriptDemoFallback({
    vertical,
    title: cleanTitle,
    genreOrStyle: cleanGenre,
    format: cleanFormat,
    tone: cleanTone,
    targetLength: cleanLength,
    sparkPrompt: `${sparkPrompt.trim()}${cleanFlavours.length ? ` [Flavours: ${cleanFlavours.join(', ')}]` : ''}`,
    leadAgentTeam: cleanTeam,
  });
  const pkg = aiposStore.generateScriptPackage({
    projectId: cleanProjectId,
    vertical,
    title: cleanTitle,
    genreOrStyle: cleanGenre,
    format: cleanFormat,
    tone: cleanTone,
    targetLength: cleanLength,
    lengthCategory: cleanLenCat,
    durationSeconds: cleanDuration,
    flavoursApplied: cleanFlavours,
    leadAgentTeam: cleanTeam,
    output,
    providerId: 'demo',
    providerLabel: 'demo-story-engine',
  });
  if (!pkg) {
    res.status(404).json({ error: 'Target isolated project not found.' });
    return;
  }
  res.status(201).json({ scriptPackage: pkg, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/:id/evaluate', (req, res) => {
  const pkg = aiposStore.evaluateScriptPackage(req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/:id/fine-tune', (req, res) => {
  const { acceptedSuggestionIds, customNote, approveAsIs } = req.body ?? {};
  const pkg = aiposStore.fineTuneScriptPackage({
    scriptId: req.params.id,
    acceptedSuggestionIds: Array.isArray(acceptedSuggestionIds) ? acceptedSuggestionIds.map(String) : [],
    customNote: String(customNote || ''),
    approveAsIs: Boolean(approveAsIs),
  });
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/:id/estimate-cost', (req, res) => {
  const pkg = aiposStore.estimateScriptCost(req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/:id/toggle-saving', (req, res) => {
  const { savingId } = req.body ?? {};
  if (typeof savingId !== 'string' || !savingId) {
    res.status(400).json({ error: 'savingId is required.' });
    return;
  }
  const pkg = aiposStore.toggleScriptCostSaving(req.params.id, savingId);
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/:id/director-takeover', (req, res) => {
  const result = aiposStore.triggerDirectorTakeover(req.params.id);
  if (result.error || !result.scriptPackage) {
    res.status(result.alreadyTakenOver ? 409 : 404).json({ error: result.error || 'Failed to execute Director takeover.' });
    return;
  }
  res.json({ scriptPackage: result.scriptPackage, workspace: scopedSnapshot() });
});

apiRouter.post('/production/scripts/scene', (req, res) => {
  const {
    projectId,
    sceneHeading,
    speakerOrCharacter,
    dialogueOrNarration,
    visualOrDirectionCue,
    videoGenerationPrompt,
    contextTag,
  } = req.body ?? {};

  if (typeof sceneHeading !== 'string' || sceneHeading.trim().length < 3) {
    res.status(400).json({ error: 'Scene heading must be at least 3 characters.' });
    return;
  }
  if (typeof dialogueOrNarration !== 'string' || dialogueOrNarration.trim().length < 5) {
    res.status(400).json({ error: 'Dialogue or narration must be at least 5 characters.' });
    return;
  }
  const validTag = ['dialogue', 'narration', 'evidence_quote'].includes(contextTag)
    ? contextTag
    : 'dialogue';

  const line = aiposStore.appendManualScriptScene({
    projectId: String(projectId || '').trim(),
    sceneHeading: sceneHeading.trim().slice(0, 140),
    speakerOrCharacter: String(speakerOrCharacter || 'Narrator').trim().slice(0, 100),
    dialogueOrNarration: dialogueOrNarration.trim().slice(0, 1000),
    visualOrDirectionCue: String(visualOrDirectionCue || '').trim().slice(0, 300),
    videoGenerationPrompt: String(videoGenerationPrompt || '').trim().slice(0, 400),
    contextTag: validTag,
  });
  if (!line) {
    res.status(404).json({ error: 'Target isolated project not found.' });
    return;
  }
  res.status(201).json({ line, workspace: scopedSnapshot() });
});

apiRouter.post('/brain/feed', async (req, res) => {
  const { title, inputType, rawReference, content, mode } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 2) {
    res.status(400).json({ error: 'Please provide a submission title (minimum 2 characters).' });
    return;
  }
  if (!['text', 'url', 'file'].includes(inputType)) {
    res.status(400).json({ error: 'inputType must be text, url, or file.' });
    return;
  }
  if (typeof content !== 'string' || content.trim().length < 10) {
    res.status(400).json({ error: 'Please provide source text, summary, or excerpt (minimum 10 characters).' });
    return;
  }

  const cleanRef = String(rawReference || 'Direct Owner Note').trim().slice(0, 300);
  if (inputType === 'url' && cleanRef && !/^https?:\/\//i.test(cleanRef)) {
    res.status(400).json({ error: 'URL submissions must begin with http:// or https://.' });
    return;
  }

  const requestedMode = mode === 'gemini' ? 'gemini' : 'demo';

  if (requestedMode === 'gemini') {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error:
          'Server GEMINI_API_KEY is not configured in Settings > Secrets. Use the Demo Prototype Parser or configure GEMINI_API_KEY on the server.',
      });
      return;
    }
    try {
      const extracted = await extractKnowledgeWithGemini({
        title: title.trim().slice(0, 140),
        inputType,
        content: content.trim(),
        rawReference: cleanRef,
      });
      const result = aiposStore.addKnowledgeSubmissionAndProposal({
        title: title.trim().slice(0, 140),
        inputType,
        rawReference: cleanRef,
        content: content.trim(),
        extractionProvider: 'gemini-4-hydrogen (server)',
        extracted,
      });
      res.status(201).json({ ...result, workspace: scopedSnapshot() });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server Gemini extraction failed.';
      res.status(502).json({ error: `Gemini server extraction error: ${message}` });
      return;
    }
  }

  const extracted = extractKnowledgeDemoFallback({
    title: title.trim().slice(0, 140),
    inputType,
    content: content.trim(),
    rawReference: cleanRef,
  });
  const result = aiposStore.addKnowledgeSubmissionAndProposal({
    title: title.trim().slice(0, 140),
    inputType,
    rawReference: cleanRef,
    content: content.trim(),
    extractionProvider: 'demo-structured-parser',
    extracted,
  });
  res.status(201).json({ ...result, workspace: scopedSnapshot() });
});

apiRouter.post('/brain/proposals/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { decision, note } = req.body ?? {};
  const valid: ProposalStatus[] = ['approved', 'rejected', 'returned', 'awaiting_approval'];
  if (!valid.includes(decision)) {
    res.status(400).json({ error: 'Invalid proposal decision.' });
    return;
  }
  const updated = aiposStore.decideProposal(id, decision, typeof note === 'string' ? note.slice(0, 300) : undefined);
  if (!updated) {
    res.status(404).json({ error: 'Knowledge proposal not found.' });
    return;
  }
  res.json({ proposal: updated, workspace: scopedSnapshot() });
});

apiRouter.put('/brain/distribution/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { targetDivisions, targetEngines, scope, targetProjectIds } = req.body ?? {};
  if (!Array.isArray(targetDivisions) || !Array.isArray(targetEngines)) {
    res.status(400).json({ error: 'targetDivisions and targetEngines arrays are required.' });
    return;
  }
  const updated = aiposStore.updateDistributionTargets(
    id,
    targetDivisions,
    targetEngines.map((e) => String(e).slice(0, 80)),
    scope || 'Global Brain',
    Array.isArray(targetProjectIds) ? targetProjectIds.map(String) : undefined
  );
  if (!updated) {
    res.status(404).json({ error: 'Knowledge record not found.' });
    return;
  }
  res.json({ updated, workspace: scopedSnapshot() });
});

apiRouter.post('/brain/library/:id/status', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, reason } = req.body ?? {};
  if (!['approved_active', 'superseded', 'retired'].includes(status)) {
    res.status(400).json({ error: 'Invalid knowledge version status.' });
    return;
  }
  const updated = aiposStore.updateKnowledgeItemStatus(
    id,
    status,
    typeof reason === 'string' ? reason.slice(0, 240) : undefined
  );
  if (!updated) {
    res.status(404).json({ error: 'Knowledge item not found.' });
    return;
  }
  res.json({ item: updated, workspace: scopedSnapshot() });
});

apiRouter.post('/brain/discovery/:id/promote', (req, res) => {
  const id = String(req.params.id || '').trim();
  const proposal = aiposStore.promoteDiscoveryFinding(id);
  if (!proposal) {
    res.status(404).json({ error: 'Discovery finding not found.' });
    return;
  }
  res.status(201).json({ proposal, workspace: scopedSnapshot() });
});

apiRouter.post('/brain/skills', (req, res) => {
  const { skillName, targetDivision, targetEngines, objective, evaluationMetrics } = req.body ?? {};
  if (typeof skillName !== 'string' || skillName.trim().length < 3) {
    res.status(400).json({ error: 'Skill name must be at least 3 characters.' });
    return;
  }
  const plan = aiposStore.createSkillPlan({
    skillName: skillName.trim().slice(0, 120),
    targetDivision: targetDivision || 'Both Divisions',
    targetEngines: Array.isArray(targetEngines) ? targetEngines.map(String) : ['Story Intelligence Engine'],
    objective: String(objective || '').trim().slice(0, 400),
    evaluationMetrics: Array.isArray(evaluationMetrics) ? evaluationMetrics.map(String) : ['Baseline QA pass'],
  });
  res.status(201).json({ plan, workspace: scopedSnapshot() });
});

apiRouter.post('/clipping/analyze', async (req, res) => {
  const { projectId, title, category, transcriptText, mode } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 3) {
    res.status(400).json({ error: 'Please provide a candidate clip title (minimum 3 characters).' });
    return;
  }
  if (typeof transcriptText !== 'string' || transcriptText.trim().length < 30) {
    res.status(400).json({ error: 'Please provide at least 30 characters of source transcript context.' });
    return;
  }
  const cleanProjectId = String(projectId || 'proj-clip-01').trim();
  const cleanCategory = String(category || 'Podcasts').trim().slice(0, 60);
  const requestedMode = mode === 'gemini' ? 'gemini' : 'demo';

  if (requestedMode === 'gemini') {
    if (!isGeminiConfigured()) {
      res.status(400).json({
        error: 'Server GEMINI_API_KEY is not configured. Use the Demo Analyzer or configure GEMINI_API_KEY on the server.',
      });
      return;
    }
    try {
      const analysis = await analyzeClipSourceWithGemini({
        title: title.trim().slice(0, 120),
        category: cleanCategory,
        transcriptText: transcriptText.trim(),
      });
      const candidate = aiposStore.addAnalyzedClipCandidate({
        projectId: cleanProjectId,
        category: cleanCategory,
        analysis,
        providerLabel: 'gemini-4-hydrogen (server)',
      });
      if (!candidate) {
        res.status(404).json({ error: 'Target clipping project not found.' });
        return;
      }
      res.status(201).json({ candidate, workspace: scopedSnapshot() });
      return;
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Server Gemini clip analysis failed.';
      res.status(502).json({ error: `Gemini server analysis error: ${message}` });
      return;
    }
  }

  const analysis = analyzeClipSourceDemoFallback({
    title: title.trim().slice(0, 120),
    category: cleanCategory,
    transcriptText: transcriptText.trim(),
  });
  const candidate = aiposStore.addAnalyzedClipCandidate({
    projectId: cleanProjectId,
    category: cleanCategory,
    analysis,
    providerLabel: 'clip-score-v0.4-demo',
  });
  if (!candidate) {
    res.status(404).json({ error: 'Target clipping project not found.' });
    return;
  }
  res.status(201).json({ candidate, workspace: scopedSnapshot() });
});

apiRouter.post('/clipping/candidates/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, selectedHookId, reviewerNote } = req.body ?? {};
  const valid: ClipCandidateStatus[] = ['pending_review', 'approved', 'corrections_requested', 'held_rights'];
  if (!valid.includes(status)) {
    res.status(400).json({ error: 'Invalid clip candidate status.' });
    return;
  }
  const principal = currentPrincipal();
  const gate = aiposStore.approvalFor(id);
  const changesOwnerDecision = gate && (status === 'approved' || gate.status === 'approved');
  if (changesOwnerDecision && !(principal && roleHas(principal.role, 'approval:decide'))) {
    res.status(403).json({ error: "Only the Owner can approve this clip, or change the Owner's approval." });
    return;
  }
  if (status === 'approved') {
    const hold = aiposStore.clipExportHold(id);
    if (hold) {
      res.status(409).json({ error: hold });
      return;
    }
  }
  const updated = aiposStore.decideClipCandidate(
    id,
    status,
    typeof selectedHookId === 'string' ? selectedHookId : undefined,
    typeof reviewerNote === 'string' ? reviewerNote.slice(0, 300) : undefined
  );
  if (!updated) {
    res.status(404).json({ error: 'Clip candidate not found.' });
    return;
  }
  res.json({ candidate: updated, workspace: scopedSnapshot() });
});

apiRouter.post('/tasks/:id/control', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { action } = req.body ?? {};
  if (!['pause', 'resume', 'retry', 'cancel'].includes(action)) {
    res.status(400).json({ error: 'Task action must be pause, resume, retry, or cancel.' });
    return;
  }
  const result = aiposStore.controlTask(id, action);
  if (result.error) {
    res.status(400).json({ error: result.error, workspace: scopedSnapshot() });
    return;
  }
  res.json({ task: result.task, workspace: scopedSnapshot() });
});

apiRouter.post('/rights/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { riskState, publicationHeld, notes } = req.body ?? {};
  const validRisks: RightsRiskState[] = ['Green', 'Amber', 'Red'];
  if (!validRisks.includes(riskState)) {
    res.status(400).json({ error: 'Invalid rights risk state.' });
    return;
  }
  const updated = aiposStore.decideRightsRecord(
    id,
    riskState,
    Boolean(publicationHeld),
    typeof notes === 'string' ? notes.slice(0, 350) : ''
  );
  if (!updated) {
    res.status(404).json({ error: 'Rights record not found.' });
    return;
  }
  res.json({ rightsRecord: updated, workspace: scopedSnapshot() });
});

apiRouter.post('/approvals/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { decision } = req.body ?? {};
  if (!['approved', 'rejected', 'pending'].includes(decision)) {
    res.status(400).json({ error: 'Decision must be approved, rejected, or pending.' });
    return;
  }
  const gate = aiposStore.approvalById(id);
  const hold =
    decision === 'approved' && gate?.category === 'external_publishing' && gate.linkedEntityId
      ? aiposStore.clipExportHold(gate.linkedEntityId)
      : null;
  if (hold) {
    res.status(409).json({ error: hold });
    return;
  }
  const updated = aiposStore.decideApproval(id, decision);
  if (!updated) {
    res.status(404).json({ error: 'Approval item not found.' });
    return;
  }
  res.json({ approval: updated, workspace: scopedSnapshot() });
});

apiRouter.post('/providers/:id/toggle', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { enabled } = req.body ?? {};
  const updated = aiposStore.toggleProviderApproval(id, Boolean(enabled));
  if (!updated) {
    res.status(404).json({ error: 'Provider record not found.' });
    return;
  }
  res.json({ provider: updated, workspace: scopedSnapshot() });
});

apiRouter.post('/notifications/:id/read', (req, res) => {
  const id = String(req.params.id || '').trim();
  aiposStore.markNotificationRead(id);
  res.json({ ok: true, workspace: scopedSnapshot() });
});

/** Answers with the new view, or with the rule that refused the change. */
function sendShotResult(res: Response, result: object) {
  if ('error' in result) res.status(400).json(result);
  else res.json({ ...result, workspace: scopedSnapshot() });
}

apiRouter.post('/production/scripts/written', (req, res) => {
  sendShotResult(res, aiposStore.addWrittenScript(req.body.projectId, req.body.text));
});

apiRouter.post('/production/scripts/:id/text', (req, res) => {
  sendShotResult(res, aiposStore.correctWrittenScript(req.params.id, req.body.text));
});

apiRouter.post('/production/scripts/:id/shots', (req, res) => {
  sendShotResult(res, aiposStore.prepareShots(req.params.id, req.body.aspectRatio));
});

apiRouter.post('/production/shots/:id/plan', (req, res) => {
  sendShotResult(res, aiposStore.updateShotPlan(req.params.id, req.body));
});

apiRouter.post('/production/shots/:id/takes', (req, res) => {
  sendShotResult(res, aiposStore.addShotTake(req.params.id, req.body));
});

apiRouter.post('/production/shots/:id/takes/:takeId/review', (req, res) => {
  sendShotResult(res, aiposStore.reviewShotTake(req.params.id, req.params.takeId, req.body));
});

apiRouter.post('/production/scripts/:id/episode/voice', (req, res) => {
  sendShotResult(res, aiposStore.addVoiceTrack(req.params.id, req.body));
});

apiRouter.post('/production/episodes/:id/voice/:trackId/use', (req, res) => {
  sendShotResult(res, aiposStore.setVoiceTrackUse(req.params.id, req.params.trackId, req.body.inUse));
});

apiRouter.post('/production/scripts/:id/episode/cuts', (req, res) => {
  sendShotResult(res, aiposStore.addEpisodeCut(req.params.id, req.body));
});

apiRouter.post('/production/episodes/:id/cuts/:cutId/review', (req, res) => {
  sendShotResult(res, aiposStore.reviewEpisodeCut(req.params.id, req.params.cutId, req.body));
});

apiRouter.post('/production/trailers/:id/toggle-moment', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { momentId } = req.body ?? {};
  if (typeof momentId !== 'string' || !momentId) {
    res.status(400).json({ error: 'momentId is required.' });
    return;
  }
  const trailer = aiposStore.toggleTrailerMoment(id, momentId);
  if (!trailer) {
    res.status(404).json({ error: 'Trailer or moment not found.' });
    return;
  }
  res.json({ trailer, workspace: scopedSnapshot() });
});

apiRouter.post('/production/trailers/:id/spoiler-ceiling', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { ceiling } = req.body ?? {};
  const validCeilings: TrailerSpoilerCeiling[] = [
    'Teaser Safe (Act 1 Only)',
    'Main Trailer Ceiling (Mid-Act 2)',
    'Final Push (Up to Climax Setup)',
  ];
  if (!validCeilings.includes(ceiling)) {
    res.status(400).json({ error: 'Invalid spoiler ceiling policy.' });
    return;
  }
  const trailer = aiposStore.setTrailerSpoilerCeiling(id, ceiling);
  if (!trailer) {
    res.status(404).json({ error: 'Trailer package not found.' });
    return;
  }
  res.json({ trailer, workspace: scopedSnapshot() });
});

apiRouter.post('/production/trailers/:id/lifecycle', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { nextState, verifiedPlatformConfirmation } = req.body ?? {};
  const validStates: TrailerLifecycleState[] = [
    'Draft',
    'Moment Selection',
    'Assembly',
    'Audio Review',
    'QC',
    'Rights Review',
    'Awaiting Approval',
    'Approved',
    'Exported',
    'Delivered to Content Team',
    'Published',
  ];
  if (!validStates.includes(nextState)) {
    res.status(400).json({ error: 'Invalid trailer lifecycle state.' });
    return;
  }
  const result = aiposStore.advanceTrailerLifecycle(id, nextState, Boolean(verifiedPlatformConfirmation));
  if (result.error) {
    res.status(400).json({ error: result.error, workspace: scopedSnapshot() });
    return;
  }
  res.json({ trailer: result.trailer, workspace: scopedSnapshot() });
});

apiRouter.post('/production/campaigns/:id/update', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, approvalStatus, plannedDate } = req.body ?? {};
  const result = aiposStore.updateCampaignItem(id, { status, approvalStatus, plannedDate });
  if (result.error) {
    res.status(400).json({ error: result.error, workspace: scopedSnapshot() });
    return;
  }
  res.json({ item: result.item, workspace: scopedSnapshot() });
});

apiRouter.post('/production/faceless/channels', (req, res) => {
  const { name, niche, audience, language, brandVoice, narratorVoice, cadence } = req.body ?? {};
  if (typeof name !== 'string' || name.trim().length < 2) {
    res.status(400).json({ error: 'Channel name must be at least 2 characters.' });
    return;
  }
  const channel = aiposStore.createFacelessChannel({
    name: name.trim().slice(0, 100),
    niche: String(niche || 'General Educational').slice(0, 120),
    audience: String(audience || 'Curious Learners').slice(0, 120),
    language: String(language || 'English').slice(0, 80),
    brandVoice: String(brandVoice || 'Clear, structured, evidence-first').slice(0, 200),
    narratorVoice: String(narratorVoice || 'Warm Studio Narrator (Consent-Locked)').slice(0, 120),
    cadence: String(cadence || '2 Long-Form/wk + 3 Shorts').slice(0, 80),
  });
  res.status(201).json({ channel, workspace: scopedSnapshot() });
});

apiRouter.post('/production/faceless/topics', (req, res) => {
  const { channelId, projectId, title, sourceEvidenceRef, nativeFormats } = req.body ?? {};
  if (typeof title !== 'string' || title.trim().length < 5) {
    res.status(400).json({ error: 'Topic title must be at least 5 characters.' });
    return;
  }
  const topic = aiposStore.createFacelessTopic({
    channelId: String(channelId || '').trim(),
    projectId: String(projectId || 'proj-faceless-01').trim(),
    title: title.trim().slice(0, 140),
    sourceEvidenceRef: String(sourceEvidenceRef || 'Owner Research Note (Pending Verification)').slice(0, 200),
    nativeFormats: Array.isArray(nativeFormats) ? nativeFormats : ['YouTube Long-Form 16:9', 'YouTube Shorts 9:16'],
  });
  if (!topic) {
    res.status(404).json({ error: 'Target faceless channel not found.' });
    return;
  }
  res.status(201).json({ topic, workspace: scopedSnapshot() });
});

apiRouter.post('/production/faceless/topics/:id/advance', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { nextStep } = req.body ?? {};
  const topic = aiposStore.advanceFacelessTopicStep(id, nextStep as FacelessWorkflowStep | undefined);
  if (!topic) {
    res.status(404).json({ error: 'Faceless topic not found.' });
    return;
  }
  res.json({ topic, workspace: scopedSnapshot() });
});

apiRouter.post('/projects/:id/sources', (req, res) => {
  const projectId = String(req.params.id || '').trim();
  const {
    claimText,
    classification,
    publisher,
    sourceUrlOrFileId,
    publicationOrAccessDate,
    reliability,
    conflictingEvidenceNote,
  } = req.body ?? {};
  if (typeof claimText !== 'string' || claimText.trim().length < 5) {
    res.status(400).json({ error: 'Claim text must be at least 5 characters.' });
    return;
  }
  const validClasses: DocumentarySourceRecord['classification'][] = [
    'Verified Fact',
    'Allegation',
    'Opinion',
    'Hypothesis',
    'Illustrative Reenactment',
  ];
  const record = aiposStore.addDocumentarySource(projectId, {
    claimText: claimText.trim().slice(0, 350),
    classification: validClasses.includes(classification) ? classification : 'Verified Fact',
    publisher: String(publisher || 'Independent Source').trim().slice(0, 120),
    sourceUrlOrFileId: String(sourceUrlOrFileId || 'manual://pending-ref').trim().slice(0, 220),
    publicationOrAccessDate: String(publicationOrAccessDate || new Date().toISOString().slice(0, 10)).slice(0, 20),
    reliability:
      reliability === 'Primary / Official' || reliability === 'Corroborated Secondary'
        ? reliability
        : 'Single Unverified Source',
    conflictingEvidenceNote:
      typeof conflictingEvidenceNote === 'string' && conflictingEvidenceNote.trim()
        ? conflictingEvidenceNote.trim().slice(0, 250)
        : undefined,
  });
  if (!record) {
    res.status(404).json({ error: 'Target isolated project not found.' });
    return;
  }
  res.status(201).json({ record, workspace: scopedSnapshot() });
});

