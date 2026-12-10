import { Router } from 'express';
import { aiposStore } from '../store.ts';
import {
  analyzeClipSourceDemoFallback,
  analyzeClipSourceWithGemini,
  extractKnowledgeDemoFallback,
  extractKnowledgeWithGemini,
  fetchPublicCourseOrDocUrl,
  generateInstantScriptSuggestions,
  generateProductionScriptDemoFallback,
  generateProductionScriptWithExternalProvider,
  generateProductionScriptWithGemini,
  isGeminiConfigured,
  parseCourseCurriculumDemoFallback,
  parseCourseCurriculumWithGemini,
} from '../services/geminiService.ts';
import type {
  AiScriptProviderId,
  ClipCandidateStatus,
  ContentDistributionPackage,
  LearningCourseSourceType,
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
} from '../../src/types/aipos.ts';

export const apiRouter = Router();

apiRouter.get('/health', (_req, res) => {
  res.json({
    ok: true,
    mode: 'DEMO_PROTOTYPE',
    geminiServerConfigured: isGeminiConfigured(),
    timestamp: new Date().toISOString(),
  });
});

apiRouter.get('/workspace', (_req, res) => {
  res.json(aiposStore.getSnapshot());
});

apiRouter.post('/workspace/reset', (_req, res) => {
  res.json(aiposStore.resetDemoState());
});

apiRouter.get('/projects/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  const data = aiposStore.getScopedProjectData(id);
  if (!data) {
    res.status(404).json({ error: `Isolated project "${id}" was not found.` });
    return;
  }
  res.json(data);
});

apiRouter.post('/projects', (req, res) => {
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
    budgetCapUsd: Number(budgetCapUsd) || 500,
    summary: String(summary || 'New isolated project workspace created in DEMO mode.').slice(0, 500),
  });

  res.status(201).json({ project: created, workspace: aiposStore.getSnapshot() });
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
  res.json({ project: updated, workspace: aiposStore.getSnapshot() });
});

apiRouter.patch('/projects/:id/ad-policy', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { enabled } = req.body ?? {};
  const result = aiposStore.toggleProjectAdPolicy(id, Boolean(enabled));
  if (result.error) {
    res.status(400).json({ error: result.error });
    return;
  }
  res.json({ project: result.project, workspace: aiposStore.getSnapshot() });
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

  const learnedRules = aiposStore.getApplicableBrainKnowledge('production', false);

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
        learnedPlaybookRules: learnedRules,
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
      res.status(201).json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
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
        learnedPlaybookRules: learnedRules,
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
      res.status(201).json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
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
    learnedPlaybookRules: learnedRules,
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
  res.status(201).json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/production/scripts/:id/evaluate', (req, res) => {
  const pkg = aiposStore.evaluateScriptPackage(req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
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
  res.json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/production/scripts/:id/estimate-cost', (req, res) => {
  const pkg = aiposStore.estimateScriptCost(req.params.id);
  if (!pkg) {
    res.status(404).json({ error: 'Script package not found.' });
    return;
  }
  res.json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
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
  res.json({ scriptPackage: pkg, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/production/scripts/:id/director-takeover', (req, res) => {
  const result = aiposStore.triggerDirectorTakeover(req.params.id);
  if (result.error || !result.scriptPackage) {
    res.status(404).json({ error: result.error || 'Failed to execute Director takeover.' });
    return;
  }
  res.json({ scriptPackage: result.scriptPackage, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ line, workspace: aiposStore.getSnapshot() });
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
      res.status(201).json({ ...result, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ ...result, workspace: aiposStore.getSnapshot() });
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
  res.json({ proposal: updated, workspace: aiposStore.getSnapshot() });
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
  res.json({ updated, workspace: aiposStore.getSnapshot() });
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
  res.json({ item: updated, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/brain/discovery/:id/promote', (req, res) => {
  const id = String(req.params.id || '').trim();
  const proposal = aiposStore.promoteDiscoveryFinding(id);
  if (!proposal) {
    res.status(404).json({ error: 'Discovery finding not found.' });
    return;
  }
  res.status(201).json({ proposal, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ plan, workspace: aiposStore.getSnapshot() });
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

  const learnedClipRules = aiposStore.getApplicableBrainKnowledge('clipping', false);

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
        learnedPlaybookRules: learnedClipRules,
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
      res.status(201).json({ candidate, workspace: aiposStore.getSnapshot() });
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
    learnedPlaybookRules: learnedClipRules,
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
  res.status(201).json({ candidate, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/clipping/candidates/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, selectedHookId, reviewerNote } = req.body ?? {};
  const valid: ClipCandidateStatus[] = ['pending_review', 'approved', 'corrections_requested', 'held_rights'];
  if (!valid.includes(status)) {
    res.status(400).json({ error: 'Invalid clip candidate status.' });
    return;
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
  res.json({ candidate: updated, workspace: aiposStore.getSnapshot() });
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
    res.status(400).json({ error: result.error, workspace: aiposStore.getSnapshot() });
    return;
  }
  res.json({ task: result.task, workspace: aiposStore.getSnapshot() });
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
  res.json({ rightsRecord: updated, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/approvals/:id/decision', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { decision } = req.body ?? {};
  if (!['approved', 'rejected', 'pending'].includes(decision)) {
    res.status(400).json({ error: 'Decision must be approved, rejected, or pending.' });
    return;
  }
  const updated = aiposStore.decideApproval(id, decision);
  if (!updated) {
    res.status(404).json({ error: 'Approval item not found.' });
    return;
  }
  res.json({ approval: updated, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/providers/:id/toggle', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { enabled } = req.body ?? {};
  const updated = aiposStore.toggleProviderApproval(id, Boolean(enabled));
  if (!updated) {
    res.status(404).json({ error: 'Provider record not found.' });
    return;
  }
  res.json({ provider: updated, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/notifications/:id/read', (req, res) => {
  const id = String(req.params.id || '').trim();
  aiposStore.markNotificationRead(id);
  res.json({ ok: true, workspace: aiposStore.getSnapshot() });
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
  res.json({ trailer, workspace: aiposStore.getSnapshot() });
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
  res.json({ trailer, workspace: aiposStore.getSnapshot() });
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
    res.status(400).json({ error: result.error, workspace: aiposStore.getSnapshot() });
    return;
  }
  res.json({ trailer: result.trailer, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/production/campaigns/:id/update', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { status, approvalStatus, plannedDate } = req.body ?? {};
  const result = aiposStore.updateCampaignItem(id, { status, approvalStatus, plannedDate });
  if (result.error) {
    res.status(400).json({ error: result.error, workspace: aiposStore.getSnapshot() });
    return;
  }
  res.json({ item: result.item, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ channel, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ topic, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/production/faceless/topics/:id/advance', (req, res) => {
  const id = String(req.params.id || '').trim();
  const { nextStep } = req.body ?? {};
  const topic = aiposStore.advanceFacelessTopicStep(id, nextStep as FacelessWorkflowStep | undefined);
  if (!topic) {
    res.status(404).json({ error: 'Faceless topic not found.' });
    return;
  }
  res.json({ topic, workspace: aiposStore.getSnapshot() });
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
  res.status(201).json({ record, workspace: aiposStore.getSnapshot() });
});

// ─── Autonomous Learning Center Endpoints (Online Courses, Docs, Self-Practice & Playbooks) ───

apiRouter.post('/brain/courses/ingest', async (req, res) => {
  const { title, sourceType, url, content, divisionFocus, mode } = req.body ?? {};
  const validSourceTypes: LearningCourseSourceType[] = [
    'online_course_url',
    'documentation_url',
    'uploaded_doc',
    'manual_curriculum',
  ];
  const cleanSourceType: LearningCourseSourceType = validSourceTypes.includes(sourceType)
    ? sourceType
    : 'manual_curriculum';

  const cleanDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions' =
    divisionFocus === 'Production Studio' || divisionFocus === 'Clipping Studio'
      ? divisionFocus
      : 'Both Divisions';

  let cleanTitle = typeof title === 'string' ? title.trim().slice(0, 140) : '';
  let rawText = typeof content === 'string' ? content.trim() : '';
  let sourceUrlOrRef = typeof url === 'string' && url.trim() ? url.trim().slice(0, 320) : 'Direct Course Notes';
  let fetchMethodNote =
    cleanSourceType === 'uploaded_doc'
      ? 'Uploaded Documentation File'
      : 'Manual Course / Syllabus Notes';

  // Safe remote course / doc fetch when an online URL is given without full pasted content
  if ((cleanSourceType === 'online_course_url' || cleanSourceType === 'documentation_url') && rawText.length < 40) {
    if (typeof url !== 'string' || !url.trim()) {
      res.status(400).json({ error: 'Please provide an online course or documentation URL (starting with https://) or paste the lesson content.' });
      return;
    }
    try {
      const fetched = await fetchPublicCourseOrDocUrl(url.trim());
      rawText = fetched.plainText;
      sourceUrlOrRef = fetched.finalUrl;
      if (!cleanTitle && fetched.extractedTitle) {
        cleanTitle = fetched.extractedTitle;
      }
      fetchMethodNote = fetched.promptInjectionDetected
        ? 'Live Public URL Fetch (Sanitized Filter Triggered)'
        : 'Live Public URL Fetch (Verified Clean)';
    } catch (err) {
      res.status(400).json({
        error: err instanceof Error ? err.message : 'Unable to fetch public course/documentation URL safely.',
      });
      return;
    }
  }

  if (rawText.length < 15) {
    res.status(400).json({ error: 'Please provide course notes, a syllabus, or a valid public course/documentation URL (minimum 15 characters).' });
    return;
  }

  if (!cleanTitle) {
    cleanTitle = sourceUrlOrRef.startsWith('http')
      ? new URL(sourceUrlOrRef).hostname.replace(/^www\./, '') + ' Curriculum'
      : 'Custom Studio Course';
  }

  const useGemini = mode === 'gemini';
  if (useGemini && !isGeminiConfigured()) {
    res.status(400).json({
      error: 'Server GEMINI_API_KEY is not configured. Switch to Demo Autonomous Trainer or configure GEMINI_API_KEY in platform secrets.',
    });
    return;
  }

  try {
    const parsed = useGemini
      ? await parseCourseCurriculumWithGemini({
          title: cleanTitle,
          sourceType: cleanSourceType,
          sourceUrlOrRef,
          rawContent: rawText,
          divisionFocus: cleanDivision,
        })
      : parseCourseCurriculumDemoFallback({
          title: cleanTitle,
          sourceType: cleanSourceType,
          sourceUrlOrRef,
          rawContent: rawText,
          divisionFocus: cleanDivision,
        });

    const course = aiposStore.ingestLearningCourse({
      sourceType: cleanSourceType,
      sourceUrlOrRef,
      fetchMethodNote,
      parsed,
    });
    res.status(201).json({ course, workspace: aiposStore.getSnapshot() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Curriculum parsing failed.';
    res.status(502).json({ error: `Course parsing error: ${message}` });
  }
});

apiRouter.post('/brain/courses/:id/toggle', (req, res) => {
  const course = aiposStore.toggleCourseStatus(String(req.params.id || '').trim());
  if (!course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  res.json({ course, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/brain/courses/:id/apply', (req, res) => {
  const result = aiposStore.applyCourseToBrain(String(req.params.id || '').trim());
  if (!result.course) {
    res.status(404).json({ error: 'Course not found.' });
    return;
  }
  res.json({ ...result, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/brain/learn/cycle', async (req, res) => {
  const { courseId, lessonId, mode, completeCourse } = req.body ?? {};
  const useGemini = mode === 'gemini';
  if (useGemini && !isGeminiConfigured()) {
    res.status(400).json({
      error: 'Server GEMINI_API_KEY is not configured. Switch to Demo Autonomous Trainer or configure GEMINI_API_KEY on the server.',
    });
    return;
  }

  try {
    if (completeCourse && typeof courseId === 'string' && courseId) {
      const runs = [];
      let lastResult = null;
      // Bounded at most 6 lessons in one batch so requests stay fast & bounded
      for (let i = 0; i < 6; i += 1) {
        const snapCourse = aiposStore.getSnapshot().learningCourses.find((c) => c.id === courseId);
        if (!snapCourse || snapCourse.lessons.every((l) => l.status === 'mastered')) break;
        const step = await aiposStore.runAutonomousLearningCycle({ courseId, useGemini });
        if (step.error) break;
        lastResult = step;
        if (step.practiceRun) runs.push(step.practiceRun);
      }
      res.json({ runs, lastResult, workspace: aiposStore.getSnapshot() });
      return;
    }

    const result = await aiposStore.runAutonomousLearningCycle({
      courseId: typeof courseId === 'string' && courseId ? courseId : undefined,
      lessonId: typeof lessonId === 'string' && lessonId ? lessonId : undefined,
      useGemini,
    });
    if (result.error) {
      res.status(400).json({ error: result.error, workspace: aiposStore.getSnapshot() });
      return;
    }
    res.json({ ...result, workspace: aiposStore.getSnapshot() });
  } catch (err) {
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Autonomous study cycle failed.',
    });
  }
});

apiRouter.post('/brain/autolearn/config', (req, res) => {
  const { enabled, autoApplyVerifiedRules, preferredMode, targetScope } = req.body ?? {};
  const updates: Record<string, unknown> = {};
  if (typeof enabled === 'boolean') updates.enabled = enabled;
  if (typeof autoApplyVerifiedRules === 'boolean') updates.autoApplyVerifiedRules = autoApplyVerifiedRules;
  if (preferredMode === 'demo' || preferredMode === 'gemini') updates.preferredMode = preferredMode;
  if (
    targetScope === 'Global Brain' ||
    targetScope === 'Production Only' ||
    targetScope === 'Clipping Only'
  ) {
    updates.targetScope = targetScope;
  }

  const config = aiposStore.updateAutoLearnerConfig(updates);
  res.json({ config, workspace: aiposStore.getSnapshot() });
});

// ─── Content Studio (External Social Pages & Audience) & SEO Team Endpoints ───

apiRouter.post('/content/packages/:id/stage', (req, res) => {
  const { stage } = req.body ?? {};
  const validStages: ContentDistributionPackage['stage'][] = [
    'received_from_production',
    'seo_packaging',
    'awaiting_owner_release_gate',
    'scheduled_demo',
    'published_verified',
  ];
  if (!validStages.includes(stage)) {
    res.status(400).json({ error: 'Invalid Content Studio package stage.' });
    return;
  }
  const result = aiposStore.advanceContentPackageStage(String(req.params.id || '').trim(), stage);
  if (result.error) {
    res.status(400).json({ error: result.error, workspace: aiposStore.getSnapshot() });
    return;
  }
  res.json({ pkg: result.pkg, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/content/interactions/:id/respond', (req, res) => {
  const { action, replyText } = req.body ?? {};
  if (action !== 'reply' && action !== 'route_to_production') {
    res.status(400).json({ error: 'Action must be reply or route_to_production.' });
    return;
  }
  const result = aiposStore.handleAudienceInteraction(
    String(req.params.id || '').trim(),
    action,
    typeof replyText === 'string' ? replyText : undefined
  );
  if (result.error) {
    res.status(404).json({ error: result.error, workspace: aiposStore.getSnapshot() });
    return;
  }
  res.json({ ...result, workspace: aiposStore.getSnapshot() });
});

apiRouter.post('/seo/briefs/:id/optimize', (req, res) => {
  const { customKeyword } = req.body ?? {};
  const brief = aiposStore.optimizeSeoBrief(
    String(req.params.id || '').trim(),
    typeof customKeyword === 'string' ? customKeyword : undefined
  );
  if (!brief) {
    res.status(404).json({ error: 'SEO optimization brief not found.' });
    return;
  }
  res.json({ brief, workspace: aiposStore.getSnapshot() });
});


