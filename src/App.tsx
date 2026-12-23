import React, { useEffect, useRef, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AppShell } from './components/layout/AppShell';
import { BrainCentre, BRAIN_CENTRE_LISTS } from './components/screens/BrainCentre';
import { ClippingStudio, CLIPPING_STUDIO_LISTS } from './components/screens/ClippingStudio';
import { CommandCentre, COMMAND_CENTRE_LISTS } from './components/screens/CommandCentre';
import { FacelessContentStudio, FACELESS_STUDIO_LISTS } from './components/screens/FacelessContentStudio';
import { OperationsScreens, OPERATIONS_LISTS } from './components/screens/OperationsScreens';
import { PeopleAccessScreen } from './components/screens/PeopleAccessScreen';
import { ProductionStudio, PRODUCTION_STUDIO_LISTS } from './components/screens/ProductionStudio';
import { ProjectWorkspaceLoader } from './components/screens/ProjectWorkspaceLoader';
import { ScriptProductionEngine, SCRIPT_ENGINE_LISTS } from './components/screens/ScriptProductionEngine';
import { TrailerAndCampaignStudio, TRAILER_CAMPAIGN_LISTS } from './components/screens/TrailerAndCampaignStudio';
import { PlanPageScreen } from './components/screens/PlanPageScreen';
import type { ShotPlan } from './components/screens/ShotEditor';
import { GuideScreen } from './components/screens/GuideScreen';
import { VideoGenerationScreen, VIDEO_GENERATION_LISTS } from './components/screens/VideoGenerationScreen';
import { StudioScreens, STUDIO_SCREEN_LISTS } from './components/screens/StudioScreens';
import { ToastNotice } from './components/ui/Primitives';
import { aiposApi, type VersionedWorkspace, type WriteReply } from './lib/api';
import { isPlanScreen } from './data/planPages';
import { pickLists } from './lib/pickLists';
import { useAppRoute } from './lib/appRoute';
import { useDarkMode } from './lib/theme';
import type {
  AiScriptProviderId,
  CampaignItem,
  ClipCandidateStatus,
  DocumentarySourceRecord,
  FacelessTopicItem,
  FacelessWorkflowStep,
  KnowledgeLibraryItem,
  ProductionVertical,
  ProjectDivision,
  ProjectStatus,
  ProposalStatus,
  RightsRiskState,
  ScreenId,
  ScriptLengthCategory,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  WorkspaceSnapshot,
  ShotRecord,
  EditTool,
  ScriptPackage,
  VoiceTool,
  ShotTake,
  VideoTool,
} from './types/aipos';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [route, navigate] = useAppRoute();
  const activeScreen = route.screen;
  // The last project opened stays selected in the header while other screens are shown.
  const [rememberedProjectId, setRememberedProjectId] = useState<string | null>(route.projectId);
  useEffect(() => {
    if (route.projectId) setRememberedProjectId(route.projectId);
  }, [route.projectId]);
  const selectedProjectId = route.projectId ?? rememberedProjectId;
  const setActiveScreen = (screen: ScreenId) => {
    if (screen === 'project-workspace') {
      navigate(selectedProjectId ? { screen, projectId: selectedProjectId } : { screen: 'command-centre', projectId: null });
    } else {
      navigate({ screen, projectId: null });
    }
  };
  const [scriptEngineVertical, setScriptEngineVertical] = useState<ProductionVertical>('movie');
  const [seedFacelessTopic, setSeedFacelessTopic] = useState<FacelessTopicItem | null>(null);
  const [darkMode, toggleDarkMode] = useDarkMode();
  const [notice, setNotice] = useState<{
    id: string;
    message: string;
    tone: 'success' | 'error' | 'info';
    onUndo?: () => void;
  } | null>(null);

  useEffect(() => {
    let active = true;
    aiposApi
      .fetchWorkspace()
      .then((loaded) => {
        if (active) {
          adoptWorkspace(loaded);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (active) {
          setLoadError(err instanceof Error ? err.message : 'Unable to load workspace.');
          setLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, []);

  // The workspace version this view was built at (see server/access/answerWithChanges.ts).
  // null while a full reload is under way, so no change is merged into an unknown view.
  const workspaceVersion = useRef<number | null>(null);

  const adoptWorkspace = ({ snapshot, version }: VersionedWorkspace) => {
    // A slower, older reload must not replace a newer view.
    if (workspaceVersion.current !== null && version < workspaceVersion.current) return;
    workspaceVersion.current = version;
    setWorkspace(snapshot);
  };

  const reloadWorkspace = () => {
    workspaceVersion.current = null;
    aiposApi
      .fetchWorkspace()
      .then(adoptWorkspace)
      .catch(() => showNotice('Could not refresh the workspace. Reload the page to see the latest.', 'error'));
  };

  /**
   * A write answers with only what it altered. That is merged when it was built on the
   * version this view holds; otherwise something else changed too (another person, another
   * tab, an access change), so the full view is reloaded instead.
   */
  const applyChanges = (reply: WriteReply) => {
    if (workspaceVersion.current !== null && reply.baseVersion === workspaceVersion.current) {
      workspaceVersion.current = reply.version;
      setWorkspace((current) => (current ? { ...current, ...reply.changes } : current));
      return;
    }
    reloadWorkspace();
  };

  const showNotice = (
    message: string,
    tone: 'success' | 'error' | 'info' = 'success',
    onUndo?: () => void
  ) => {
    setNotice({ id: String(Date.now()), message, tone, onUndo });
  };

  const handleOpenProject = (projectId: string) => {
    navigate({ screen: 'project-workspace', projectId });
  };

  const handleOpenScriptEngine = (
    vertical?: ProductionVertical,
    seedTopic?: FacelessTopicItem
  ) => {
    if (vertical) {
      setScriptEngineVertical(vertical);
    }
    setSeedFacelessTopic(seedTopic ?? null);
    setActiveScreen('production-script-engine');
  };

  const handleSuggestIdeas = async (payload: {
    vertical: ProductionVertical;
    genreOrStyle: string;
    lengthCategory: ScriptLengthCategory;
    durationSeconds: number;
  }) => {
    const res = await aiposApi.suggestScriptIdeas(payload);
    return res.suggestions;
  };

  const handleGenerateScript = async (payload: {
    projectId: string;
    vertical: ProductionVertical;
    title: string;
    genreOrStyle: string;
    format: string;
    tone: string;
    targetLength: string;
    lengthCategory: ScriptLengthCategory;
    durationSeconds: number;
    flavoursApplied: string[];
    sparkPrompt: string;
    leadAgentTeam: string;
    providerId: AiScriptProviderId;
  }) => {
    const res = await aiposApi.generateProductionScript(payload);
    applyChanges(res);
    showNotice(
      `Cooked "${payload.title}" (${payload.targetLength}) with Viral Score & Costing ready for review.`
    );
  };

  const handleEvaluateScript = async (scriptId: string) => {
    try {
      const res = await aiposApi.evaluateScript(scriptId);
      applyChanges(res);
      showNotice('Completed Viral & Retention stress-test — suggestions awaiting your approval.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Viral evaluation failed.', 'error');
    }
  };

  const handleFineTuneScript = async (
    scriptId: string,
    payload: { acceptedSuggestionIds: string[]; customNote: string; approveAsIs: boolean }
  ) => {
    try {
      const res = await aiposApi.fineTuneScript(scriptId, payload);
      applyChanges(res);
      showNotice(
        payload.approveAsIs
          ? 'Approved script as-is — ready for Costing review.'
          : 'Approved suggestions & fine-tuned your script cleanly!'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Fine-tuning failed.', 'error');
    }
  };

  const handleEstimateCost = async (scriptId: string) => {
    try {
      const res = await aiposApi.estimateScriptCost(scriptId);
      applyChanges(res);
      showNotice('Updated production cost estimate and cost-reduction options.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Cost estimate failed.', 'error');
    }
  };

  const handleToggleCostSaving = async (scriptId: string, savingId: string) => {
    try {
      const res = await aiposApi.toggleScriptCostSaving(scriptId, savingId);
      applyChanges(res);
      showNotice('Updated cost-reduction strategy and recalculated total cost.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle cost saving.', 'error');
    }
  };

  const handleDirectorTakeover = async (scriptId: string) => {
    try {
      const res = await aiposApi.triggerDirectorTakeover(scriptId);
      applyChanges(res);
      showNotice('Approved! The Creative Director Agent has taken over and launched Storyboard & Voice tasks.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Director handover failed.', 'error');
    }
  };

  const handleAppendScene = async (payload: {
    projectId: string;
    sceneHeading: string;
    speakerOrCharacter: string;
    dialogueOrNarration: string;
    visualOrDirectionCue: string;
    videoGenerationPrompt: string;
    contextTag: 'dialogue' | 'narration' | 'evidence_quote';
  }) => {
    const res = await aiposApi.appendScriptScene(payload);
    applyChanges(res);
    showNotice('Added your scene to the script package and project script.');
  };

  const handleCreateProject = async (payload: {
    title: string;
    division: ProjectDivision;
    vertical: ProductionVertical | 'universal-clipping';
    genreOrCategory: string;
    format: string;
    budgetCapUsd: number;
    summary: string;
  }) => {
    try {
      const res = await aiposApi.createProject(payload);
      applyChanges(res);
      handleOpenProject(res.project.id);
      showNotice(`Created isolated project "${payload.title}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to create project.', 'error');
    }
  };

  const handleControlProject = async (
    projectId: string,
    payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }
  ) => {
    try {
      const res = await aiposApi.controlProject(projectId, payload);
      applyChanges(res);
      showNotice('Updated project orchestration state.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update project.', 'error');
    }
  };

  const handleFeedBrain = async (payload: {
    title: string;
    inputType: 'text' | 'url' | 'file';
    rawReference: string;
    content: string;
    mode: 'demo' | 'gemini';
  }) => {
    const res = await aiposApi.feedBrain(payload);
    applyChanges(res);
    showNotice('Submitted material to Brain Feeding Centre; proposal queued for review.');
  };

  const handleDecideProposal = async (
    proposalId: string,
    decision: ProposalStatus,
    note?: string
  ) => {
    const previous = workspace?.proposals.find((p) => p.id === proposalId)?.status;
    try {
      const res = await aiposApi.decideProposal(proposalId, decision, note);
      applyChanges(res);
      showNotice(
        `Proposal marked "${decision.replace('_', ' ')}".`,
        'success',
        previous && previous !== decision
          ? () => {
              void handleDecideProposal(proposalId, previous, '');
            }
          : undefined
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update proposal.', 'error');
    }
  };

  const handleUpdateDistribution = async (
    id: string,
    payload: {
      targetDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[];
      targetEngines: string[];
      scope: 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped';
      targetProjectIds?: string[];
    }
  ) => {
    try {
      const res = await aiposApi.updateDistribution(id, payload);
      applyChanges(res);
      showNotice('Updated Knowledge Distribution targets and scope.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to save distribution.', 'error');
    }
  };

  const handleUpdateKnowledgeStatus = async (
    id: string,
    status: KnowledgeLibraryItem['status'],
    reason?: string
  ) => {
    try {
      const res = await aiposApi.updateKnowledgeStatus(id, status, reason);
      applyChanges(res);
      showNotice(`Knowledge version marked "${status.replace('_', ' ')}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update knowledge status.', 'error');
    }
  };

  const handlePromoteDiscovery = async (id: string) => {
    try {
      const res = await aiposApi.promoteDiscoveryFinding(id);
      applyChanges(res);
      showNotice('Discovery finding staged as a Knowledge Proposal for review.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to promote discovery finding.', 'error');
    }
  };

  const handleAnalyzeClipSource = async (payload: {
    projectId: string;
    title: string;
    category: string;
    transcriptText: string;
    mode: 'demo' | 'gemini';
  }) => {
    const res = await aiposApi.analyzeClipSource(payload);
    applyChanges(res);
    showNotice('Analysed source transcript; new clip candidate added to Clip Review Queue.');
  };

  const handleControlTask = async (
    taskId: string,
    action: 'pause' | 'resume' | 'retry' | 'cancel'
  ) => {
    try {
      const res = await aiposApi.controlTask(taskId, action);
      applyChanges(res);
      showNotice(`Task orchestration updated (${action}).`);
    } catch (err) {
      reloadWorkspace();
      showNotice(err instanceof Error ? err.message : 'Task control blocked.', 'error');
    }
  };

  const handleDecideRights = async (
    rightsId: string,
    payload: { riskState: RightsRiskState; publicationHeld: boolean; notes: string }
  ) => {
    try {
      const res = await aiposApi.decideRightsRecord(rightsId, payload);
      applyChanges(res);
      showNotice(`Rights review saved (${payload.riskState}).`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update rights record.', 'error');
    }
  };

  const handleToggleProjectAdPolicy = async (projectId: string, enabled: boolean) => {
    try {
      const res = await aiposApi.toggleProjectAdPolicy(projectId, enabled);
      applyChanges(res);
      showNotice(`Project smart advertising markers ${enabled ? 'enabled' : 'disabled'}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Ad policy blocked by governance.', 'error');
    }
  };

  const handleCreateSkillPlan = async (payload: {
    skillName: string;
    targetDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    targetEngines: string[];
    objective: string;
    evaluationMetrics: string[];
  }) => {
    try {
      const res = await aiposApi.createSkillPlan(payload);
      applyChanges(res);
      showNotice(`Created skill proposal "${payload.skillName}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to create skill plan.', 'error');
    }
  };

  const handleDecideClipCandidate = async (
    candidateId: string,
    payload: { status: ClipCandidateStatus; selectedHookId?: string; reviewerNote?: string }
  ) => {
    const prevStatus = workspace?.clipCandidates.find((c) => c.id === candidateId)?.status;
    try {
      const res = await aiposApi.decideClipCandidate(candidateId, payload);
      applyChanges(res);
      showNotice(
        `Clip candidate updated (${payload.status.replace('_', ' ')}).`,
        'success',
        prevStatus && prevStatus !== payload.status
          ? () => {
              void handleDecideClipCandidate(candidateId, { status: prevStatus, reviewerNote: '' });
            }
          : undefined
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update clip candidate.', 'error');
    }
  };

  const handleApprovalDecision = async (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'pending'
  ) => {
    try {
      const res = await aiposApi.decideApproval(approvalId, decision);
      applyChanges(res);
      showNotice(`Approval gate updated to ${decision}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to process approval.', 'error');
    }
  };

  const handleToggleProvider = async (providerId: string, enabled: boolean) => {
    try {
      const res = await aiposApi.toggleProvider(providerId, enabled);
      applyChanges(res);
      showNotice(`Provider mock approval ${enabled ? 'recorded' : 'revoked'}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle provider.', 'error');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      const res = await aiposApi.markNotificationRead(id);
      applyChanges(res);
    } catch {
      // Ignore silent read mark failure
    }
  };

  const handleResetDemo = async () => {
    try {
      workspaceVersion.current = null;
      adoptWorkspace(await aiposApi.resetWorkspace());
      showNotice('Workspace reset to the sample data.', 'info');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to reset demo data.', 'error');
    }
  };

  const handleToggleTrailerMoment = async (trailerId: string, momentId: string) => {
    try {
      const res = await aiposApi.toggleTrailerMoment(trailerId, momentId);
      applyChanges(res);
      showNotice('Updated trailer moment selection sequence (DEMO).');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle trailer moment.', 'error');
    }
  };

  const handleSetTrailerSpoilerCeiling = async (
    trailerId: string,
    ceiling: TrailerSpoilerCeiling
  ) => {
    try {
      const res = await aiposApi.setTrailerSpoilerCeiling(trailerId, ceiling);
      applyChanges(res);
      showNotice(`Updated SITE spoiler ceiling to "${ceiling}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update spoiler ceiling.', 'error');
    }
  };

  const handleAdvanceTrailerLifecycle = async (
    trailerId: string,
    nextState: TrailerLifecycleState,
    verifiedPlatformConfirmation?: boolean
  ) => {
    try {
      const res = await aiposApi.advanceTrailerLifecycle(
        trailerId,
        nextState,
        verifiedPlatformConfirmation
      );
      applyChanges(res);
      showNotice(`SITE cut transitioned to "${nextState}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Lifecycle transition blocked.', 'error');
    }
  };

  const handleUpdateCampaignItem = async (
    campaignId: string,
    payload: {
      status?: CampaignItem['status'];
      approvalStatus?: CampaignItem['approvalStatus'];
      plannedDate?: string;
    }
  ) => {
    try {
      const res = await aiposApi.updateCampaignItem(campaignId, payload);
      applyChanges(res);
      showNotice('Updated anticipation campaign milestone (DEMO).');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Campaign update failed.', 'error');
    }
  };

  const handleCreateFacelessChannel = async (payload: {
    name: string;
    niche: string;
    audience: string;
    language: string;
    brandVoice: string;
    narratorVoice: string;
    cadence: string;
  }) => {
    try {
      const res = await aiposApi.createFacelessChannel(payload);
      applyChanges(res);
      showNotice(`Created faceless channel profile "${payload.name}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to create channel.', 'error');
    }
  };

  const handleCreateFacelessTopic = async (payload: {
    channelId: string;
    projectId: string;
    title: string;
    sourceEvidenceRef: string;
    nativeFormats: FacelessTopicItem['nativeFormats'];
  }) => {
    try {
      const res = await aiposApi.createFacelessTopic(payload);
      applyChanges(res);
      showNotice(`Added faceless topic "${payload.title}" to the backlog.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to create topic.', 'error');
    }
  };

  const handleAdvanceFacelessTopicStep = async (
    topicId: string,
    nextStep?: FacelessWorkflowStep
  ) => {
    try {
      const res = await aiposApi.advanceFacelessTopicStep(topicId, nextStep);
      applyChanges(res);
      showNotice('Advanced faceless production pipeline step.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to advance step.', 'error');
    }
  };

  const handleAddDocumentarySource = async (
    projectId: string,
    payload: {
      claimText: string;
      classification: DocumentarySourceRecord['classification'];
      publisher: string;
      sourceUrlOrFileId: string;
      publicationOrAccessDate: string;
      reliability: DocumentarySourceRecord['reliability'];
      conflictingEvidenceNote?: string;
    }
  ) => {
    try {
      const res = await aiposApi.addDocumentarySource(projectId, payload);
      applyChanges(res);
      showNotice('Added primary-source claim record to isolated project register.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to add source claim.', 'error');
    }
  };

  const handleUploadFile = async (projectId: string, file: File) => {
    try {
      const res = await aiposApi.uploadProjectFile(projectId, file);
      applyChanges(res);
      showNotice(`Uploaded ${res.asset.name} (${res.asset.version}).`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to upload the file.', 'error');
    }
  };

  /** Runs one shot change and reports it. Answers whether it worked. */
  const runShotChange = async (change: () => Promise<WriteReply>, done: string): Promise<boolean> => {
    try {
      applyChanges(await change());
      showNotice(done);
      return true;
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'The change could not be saved.', 'error');
      return false;
    }
  };

  const handleAddWrittenScript = (projectId: string, text: string, scriptId?: string) =>
    scriptId
      ? runShotChange(() => aiposApi.correctWrittenScript(scriptId, text), 'Script corrected. Approve it, then update its shots in Video Generation.')
      : runShotChange(() => aiposApi.addWrittenScript(projectId, text), 'Script added. Read it, then approve it.');

  const handlePrepareShots = async (scriptId: string, aspectRatio: ShotRecord['aspectRatio']) => {
    await runShotChange(() => aiposApi.prepareShots(scriptId, aspectRatio), 'Shots match the script. Open one to check its prompt.');
  };

  const handleSaveShotPlan = (shotId: string, plan: ShotPlan) =>
    runShotChange(() => aiposApi.saveShotPlan(shotId, plan), 'Shot saved.');

  const handleAddTake = (shot: ShotRecord, file: File, tool: VideoTool, creditsUsed?: number) =>
    runShotChange(async () => {
      const uploaded = await aiposApi.uploadProjectFile(shot.projectId, file);
      applyChanges(uploaded);
      return aiposApi.addShotTake(shot.id, { assetId: uploaded.asset.id, tool, creditsUsed });
    }, 'Take added. Watch it, then approve or reject it.');

  const handleReviewTake = async (shotId: string, takeId: string, decision: ShotTake['status'], note?: string) => {
    const done = { approved: 'Take approved.', rejected: 'Take rejected.', candidate: 'Take is back in review.' }[decision];
    await runShotChange(() => aiposApi.reviewShotTake(shotId, takeId, decision, note), done);
  };

  /** Uploads a file to the script's project, then records it on the episode. */
  const addEpisodeFile = (script: ScriptPackage, file: File, record: (assetId: string) => Promise<WriteReply>, done: string) =>
    runShotChange(async () => {
      const uploaded = await aiposApi.uploadProjectFile(script.projectId, file);
      applyChanges(uploaded);
      return record(uploaded.asset.id);
    }, done);

  const handleAddVoice = (script: ScriptPackage, file: File, tool: VoiceTool) =>
    addEpisodeFile(script, file, (assetId) => aiposApi.addVoiceTrack(script.id, { assetId, tool }), 'Voice track added.');

  const handleUseVoice = async (episodeId: string, trackId: string, inUse: boolean) => {
    await runShotChange(
      () => aiposApi.setVoiceTrackUse(episodeId, trackId, inUse),
      inUse ? 'Voice track is in use again.' : 'Voice track set aside. New cuts will not list it.'
    );
  };

  const handleAddCut = (script: ScriptPackage, file: File, tool: EditTool) =>
    addEpisodeFile(script, file, (assetId) => aiposApi.addEpisodeCut(script.id, { assetId, tool }), 'Cut added. Watch it, then approve or reject it.');

  const handleReviewCut = async (episodeId: string, cutId: string, decision: ShotTake['status'], note?: string) => {
    const done = { approved: 'Cut approved. It is the episode export.', rejected: 'Cut rejected.', candidate: 'Cut is back in review.' }[decision];
    await runShotChange(() => aiposApi.reviewEpisodeCut(episodeId, cutId, decision, note), done);
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8] p-6 dark:bg-[#0A0A0A]">
        <div className="w-full max-w-md space-y-3 rounded-lg border border-[#E4E4E7] bg-white p-6 dark:border-[#2A2A2A] dark:bg-[#111111]">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-[#222222]" />
          <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-[#1A1A1A]" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-[#1A1A1A]" />
        </div>
      </div>
    );
  }

  if (loadError || !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F7F8] p-6 dark:bg-[#0A0A0A]">
        <div className="max-w-md rounded-lg border border-rose-200 bg-white p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-[#111111] dark:text-rose-300">
          <div className="font-semibold">Unable to initialize AIPOS STUDIOS server state</div>
          <p className="mt-1 text-xs">{loadError}</p>
        </div>
      </div>
    );
  }

  const activeProject =
    selectedProjectId ? workspace.projects.find((p) => p.id === selectedProjectId) : undefined;

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        workspace={workspace}
        activeScreen={activeScreen}
        selectedProjectId={selectedProjectId}
        darkMode={darkMode}
        onToggleDark={toggleDarkMode}
        onNavigate={(screen) => setActiveScreen(screen)}
        onOpenProject={handleOpenProject}
        onApprovalDecision={handleApprovalDecision}
        onMarkNotificationRead={handleMarkNotificationRead}
        onCreateProject={handleCreateProject}
      >
        {activeScreen === 'command-centre' && (
          <CommandCentre
            workspace={{ ...pickLists(workspace, COMMAND_CENTRE_LISTS), resourceTelemetry: workspace.resourceTelemetry }}
            darkMode={darkMode}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onControlProject={handleControlProject}
            onResetDemo={workspace.environmentMode === 'DEMO_PROTOTYPE' ? handleResetDemo : undefined}
          />
        )}

        {(activeScreen === 'production-home' ||
          activeScreen === 'production-movies' ||
          activeScreen === 'production-documentaries' ||
          activeScreen === 'production-cartoons' ||
          activeScreen === 'production-real-estate') && (
          <ProductionStudio
            screen={activeScreen}
            workspace={pickLists(workspace, PRODUCTION_STUDIO_LISTS)}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onOpenScriptEngine={handleOpenScriptEngine}
          />
        )}

        {activeScreen === 'production-faceless' && (
          <FacelessContentStudio
            workspace={pickLists(workspace, FACELESS_STUDIO_LISTS)}
            onOpenScriptEngine={handleOpenScriptEngine}
            onCreateChannel={handleCreateFacelessChannel}
            onCreateTopic={handleCreateFacelessTopic}
            onAdvanceTopicStep={handleAdvanceFacelessTopicStep}
          />
        )}

        {(activeScreen === 'production-trailer' || activeScreen === 'production-campaign') && (
          <TrailerAndCampaignStudio
            screen={activeScreen}
            workspace={pickLists(workspace, TRAILER_CAMPAIGN_LISTS)}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onToggleTrailerMoment={handleToggleTrailerMoment}
            onSetTrailerSpoilerCeiling={handleSetTrailerSpoilerCeiling}
            onAdvanceTrailerLifecycle={handleAdvanceTrailerLifecycle}
            onUpdateCampaignItem={handleUpdateCampaignItem}
          />
        )}

        {activeScreen === 'production-script-engine' && (
          <ScriptProductionEngine
            workspace={{ ...pickLists(workspace, SCRIPT_ENGINE_LISTS), geminiServerConfigured: workspace.geminiServerConfigured }}
            initialVertical={scriptEngineVertical}
            seedTopic={seedFacelessTopic}
            onOpenProject={handleOpenProject}
            onNavigate={setActiveScreen}
            onSuggestIdeas={handleSuggestIdeas}
            onGenerateScript={handleGenerateScript}
            onEvaluateScript={handleEvaluateScript}
            onFineTuneScript={handleFineTuneScript}
            onEstimateCost={handleEstimateCost}
            onToggleCostSaving={handleToggleCostSaving}
            onDirectorTakeover={handleDirectorTakeover}
            onAddWrittenScript={handleAddWrittenScript}
            onAppendScene={handleAppendScene}
          />
        )}

        {(activeScreen === 'clipping-home' ||
          activeScreen === 'clipping-analysis' ||
          activeScreen === 'clipping-discovery' ||
          activeScreen === 'clipping-hooks' ||
          activeScreen === 'clipping-reactions' ||
          activeScreen === 'clipping-queue') && (
          <ClippingStudio
            screen={activeScreen}
            workspace={{ ...pickLists(workspace, CLIPPING_STUDIO_LISTS), geminiServerConfigured: workspace.geminiServerConfigured }}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onAnalyzeClipSource={handleAnalyzeClipSource}
            onDecideClipCandidate={handleDecideClipCandidate}
          />
        )}

        {(activeScreen === 'brain-home' ||
          activeScreen === 'brain-feeding' ||
          activeScreen === 'brain-discovery' ||
          activeScreen === 'brain-teach' ||
          activeScreen === 'brain-library' ||
          activeScreen === 'brain-lab' ||
          activeScreen === 'brain-distribution') && (
          <BrainCentre
            screen={activeScreen}
            workspace={{ ...pickLists(workspace, BRAIN_CENTRE_LISTS), geminiServerConfigured: workspace.geminiServerConfigured }}
            onNavigate={setActiveScreen}
            onFeedBrain={handleFeedBrain}
            onDecideProposal={handleDecideProposal}
            onUpdateDistribution={handleUpdateDistribution}
            onUpdateKnowledgeStatus={handleUpdateKnowledgeStatus}
            onPromoteDiscovery={handlePromoteDiscovery}
            onCreateSkillPlan={handleCreateSkillPlan}
          />
        )}

        {(activeScreen === 'provider-registry' ||
          activeScreen === 'library' ||
          activeScreen === 'team-tasks' ||
          activeScreen === 'quality-rights' ||
          activeScreen === 'cost-usage' ||
          activeScreen === 'settings') && (
          <OperationsScreens
            screen={activeScreen}
            workspace={pickLists(workspace, OPERATIONS_LISTS)}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onToggleProvider={handleToggleProvider}
            onControlTask={handleControlTask}
            onDecideRights={handleDecideRights}
          />
        )}

        {(activeScreen === 'character-universe' ||
          activeScreen === 'music-entertainment' ||
          activeScreen === 'studio-divisions') && (
          <StudioScreens
            screen={activeScreen}
            workspace={pickLists(workspace, STUDIO_SCREEN_LISTS)}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
          />
        )}

        {activeScreen === 'video-generation' && (
          <VideoGenerationScreen
            workspace={pickLists(workspace, VIDEO_GENERATION_LISTS)}
            onNavigate={setActiveScreen}
            onPrepareShots={handlePrepareShots}
            onSavePlan={handleSaveShotPlan}
            onAddTake={handleAddTake}
            onReview={handleReviewTake}
            onAddVoice={handleAddVoice}
            onUseVoice={handleUseVoice}
            onAddCut={handleAddCut}
            onReviewCut={handleReviewCut}
          />
        )}

        {activeScreen === 'guide' && <GuideScreen onNavigate={setActiveScreen} />}

        {isPlanScreen(activeScreen) && <PlanPageScreen screen={activeScreen} onNavigate={setActiveScreen} />}

        {activeScreen === 'people-access' && <PeopleAccessScreen projects={workspace.projects} />}

        {activeScreen === 'project-workspace' && activeProject && (
          <ProjectWorkspaceLoader
            key={activeProject.id}
            projectId={activeProject.id}
            revision={workspace}
            onBack={() => setActiveScreen('command-centre')}
            onNavigate={setActiveScreen}
            onOpenScriptEngine={handleOpenScriptEngine}
            onControlProject={handleControlProject}
            onControlTask={handleControlTask}
            onToggleAdPolicy={handleToggleProjectAdPolicy}
            onApprovalDecision={handleApprovalDecision}
            onAddDocumentarySource={handleAddDocumentarySource}
            onUploadFile={handleUploadFile}
          />
        )}

        {activeScreen === 'project-workspace' && !activeProject && (
          <section aria-labelledby="project-missing-heading" className="mx-auto max-w-lg py-24 text-center">
            <h1 id="project-missing-heading" className="text-lg font-semibold text-zinc-900 dark:text-zinc-100">
              Project not available
            </h1>
            <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
              This project does not exist, or you have not been given access to it. Ask the Owner if you need it.
            </p>
            <button
              type="button"
              onClick={() => setActiveScreen('command-centre')}
              className="mt-6 rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white hover:bg-zinc-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-300"
            >
              Go to Command Centre
            </button>
          </section>
        )}

        <ToastNotice notice={notice} onDismiss={() => setNotice(null)} />
      </AppShell>
    </MotionConfig>
  );
}
