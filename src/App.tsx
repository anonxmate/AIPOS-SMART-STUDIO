import React, { useEffect, useState } from 'react';
import { MotionConfig } from 'motion/react';
import { AppShell } from './components/layout/AppShell';
import { BrainCentre } from './components/screens/BrainCentre';
import { ClippingStudio } from './components/screens/ClippingStudio';
import { CommandCentre } from './components/screens/CommandCentre';
import { ContentAndSeoStudio } from './components/screens/ContentAndSeoStudio';
import { FacelessContentStudio } from './components/screens/FacelessContentStudio';
import { OperationsScreens } from './components/screens/OperationsScreens';
import { ProductionStudio } from './components/screens/ProductionStudio';
import { ProjectWorkspace } from './components/screens/ProjectWorkspace';
import { ScriptProductionEngine } from './components/screens/ScriptProductionEngine';
import { TrailerAndCampaignStudio } from './components/screens/TrailerAndCampaignStudio';
import { ToastNotice } from './components/ui/Primitives';
import { aiposApi } from './lib/api';
import type {
  AiScriptProviderId,
  AutoLearnerConfig,
  CampaignItem,
  ClipCandidateStatus,
  ContentDistributionPackage,
  DocumentarySourceRecord,
  FacelessTopicItem,
  FacelessWorkflowStep,
  KnowledgeLibraryItem,
  LearningCourseSourceType,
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
} from './types/aipos';

export default function App() {
  const [workspace, setWorkspace] = useState<WorkspaceSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeScreen, setActiveScreen] = useState<ScreenId>('command-centre');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [scriptEngineVertical, setScriptEngineVertical] = useState<ProductionVertical>('movie');
  const [seedFacelessTopic, setSeedFacelessTopic] = useState<FacelessTopicItem | null>(null);
  const [darkMode, setDarkMode] = useState(true);
  const [notice, setNotice] = useState<{
    id: string;
    message: string;
    tone: 'success' | 'error' | 'info';
    onUndo?: () => void;
  } | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
  }, [darkMode]);

  useEffect(() => {
    let active = true;
    aiposApi
      .fetchWorkspace()
      .then((data) => {
        if (active) {
          setWorkspace(data);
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

  const showNotice = (
    message: string,
    tone: 'success' | 'error' | 'info' = 'success',
    onUndo?: () => void
  ) => {
    setNotice({ id: String(Date.now()), message, tone, onUndo });
  };

  const handleOpenProject = (projectId: string) => {
    setSelectedProjectId(projectId);
    setActiveScreen('project-workspace');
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
    setWorkspace(res.workspace);
    showNotice(
      `Cooked "${payload.title}" (${payload.targetLength}) with Viral Score & Costing ready for review.`
    );
  };

  const handleEvaluateScript = async (scriptId: string) => {
    try {
      const res = await aiposApi.evaluateScript(scriptId);
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
      showNotice('Updated production cost estimate and cost-reduction options.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Cost estimate failed.', 'error');
    }
  };

  const handleToggleCostSaving = async (scriptId: string, savingId: string) => {
    try {
      const res = await aiposApi.toggleScriptCostSaving(scriptId, savingId);
      setWorkspace(res.workspace);
      showNotice('Updated cost-reduction strategy and recalculated total cost.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle cost saving.', 'error');
    }
  };

  const handleDirectorTakeover = async (scriptId: string) => {
    try {
      const res = await aiposApi.triggerDirectorTakeover(scriptId);
      setWorkspace(res.workspace);
      showNotice('Approved! Autonomous Production Director has taken over and launched Storyboard & Voice tasks.');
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
    setWorkspace(res.workspace);
    showNotice('Appended writers-room scene block to active script package and project script.');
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
      setWorkspace(res.workspace);
      const created = res.workspace.projects[0];
      if (created) {
        setSelectedProjectId(created.id);
        setActiveScreen('project-workspace');
      }
      showNotice(`Created isolated project "${payload.title}" (DEMO).`);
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
      setWorkspace(res.workspace);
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
    setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
      showNotice(`Knowledge version marked "${status.replace('_', ' ')}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update knowledge status.', 'error');
    }
  };

  const handlePromoteDiscovery = async (id: string) => {
    try {
      const res = await aiposApi.promoteDiscoveryFinding(id);
      setWorkspace(res.workspace);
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
    setWorkspace(res.workspace);
    showNotice('Analysed source transcript; new clip candidate added to Clip Review Queue.');
  };

  const handleControlTask = async (
    taskId: string,
    action: 'pause' | 'resume' | 'retry' | 'cancel'
  ) => {
    try {
      const res = await aiposApi.controlTask(taskId, action);
      setWorkspace(res.workspace);
      showNotice(`Task orchestration updated (${action}).`);
    } catch (err) {
      const refreshed = await aiposApi.fetchWorkspace().catch(() => null);
      if (refreshed) setWorkspace(refreshed);
      showNotice(err instanceof Error ? err.message : 'Task control blocked.', 'error');
    }
  };

  const handleDecideRights = async (
    rightsId: string,
    payload: { riskState: RightsRiskState; publicationHeld: boolean; notes: string }
  ) => {
    try {
      const res = await aiposApi.decideRightsRecord(rightsId, payload);
      setWorkspace(res.workspace);
      showNotice(`Rights review saved (${payload.riskState}).`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update rights record.', 'error');
    }
  };

  const handleToggleProjectAdPolicy = async (projectId: string, enabled: boolean) => {
    try {
      const res = await aiposApi.toggleProjectAdPolicy(projectId, enabled);
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
      showNotice(`Approval gate updated to ${decision}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to process approval.', 'error');
    }
  };

  const handleToggleProvider = async (providerId: string, enabled: boolean) => {
    try {
      const res = await aiposApi.toggleProvider(providerId, enabled);
      setWorkspace(res.workspace);
      showNotice(`Provider mock approval ${enabled ? 'recorded' : 'revoked'}.`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle provider.', 'error');
    }
  };

  const handleMarkNotificationRead = async (id: string) => {
    try {
      const res = await aiposApi.markNotificationRead(id);
      setWorkspace(res.workspace);
    } catch {
      // Ignore silent read mark failure
    }
  };

  const handleResetDemo = async () => {
    try {
      const fresh = await aiposApi.resetWorkspace();
      setWorkspace(fresh);
      showNotice('Reset workspace to clean DEMO baseline.', 'info');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to reset demo data.', 'error');
    }
  };

  const handleToggleTrailerMoment = async (trailerId: string, momentId: string) => {
    try {
      const res = await aiposApi.toggleTrailerMoment(trailerId, momentId);
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
      showNotice(`Created faceless channel profile "${payload.name}" (DEMO).`);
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
      setWorkspace(res.workspace);
      showNotice(`Added faceless topic "${payload.title}" to backlog (DEMO).`);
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
      setWorkspace(res.workspace);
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
      setWorkspace(res.workspace);
      showNotice('Added primary-source claim record to isolated project register.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to add source claim.', 'error');
    }
  };

  const handleIngestCourse = async (payload: {
    title: string;
    sourceType: LearningCourseSourceType;
    url?: string;
    content?: string;
    divisionFocus: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    mode: 'demo' | 'gemini';
  }) => {
    const res = await aiposApi.ingestCourse(payload);
    setWorkspace(res.workspace);
    showNotice(`Enrolled "${payload.title}" into AIPOS Brain Academy (${res.course.lessons.length} modules).`);
  };

  const handleToggleCourseStatus = async (courseId: string) => {
    try {
      const res = await aiposApi.toggleCourseStatus(courseId);
      setWorkspace(res.workspace);
      showNotice('Updated autonomous course status.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to toggle course.', 'error');
    }
  };

  const handleApplyCourseToBrain = async (courseId: string) => {
    try {
      const res = await aiposApi.applyCourseToBrain(courseId);
      setWorkspace(res.workspace);
      showNotice(
        res.queuedForHumanReview
          ? 'Flagged course was quarantined to Proposal Review Queue for human audit.'
          : 'Applied learned playbook directly into active studio engines!'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to apply course playbook.', 'error');
    }
  };

  const handleRunLearningCycle = async (payload: {
    courseId?: string;
    lessonId?: string;
    mode: 'demo' | 'gemini';
    completeCourse?: boolean;
  }) => {
    try {
      const res = await aiposApi.runAutonomousLearningCycle(payload);
      setWorkspace(res.workspace);
      if (res.practiceRun) {
        showNotice(
          `Practiced "${res.practiceRun.lessonTitle}": ${res.practiceRun.baselineScore} -> ${res.practiceRun.postPracticeScore} (+${res.practiceRun.deltaScore})`
        );
      } else {
        showNotice('Completed autonomous study & practice drill.');
      }
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Learning cycle failed.', 'error');
    }
  };

  const handleUpdateAutoLearnerConfig = async (payload: Partial<AutoLearnerConfig>) => {
    try {
      const res = await aiposApi.updateAutoLearnerConfig(payload);
      setWorkspace(res.workspace);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Failed to update Auto-Learn config.', 'error');
    }
  };

  const handleAdvanceContentPackageStage = async (
    packageId: string,
    stage: ContentDistributionPackage['stage']
  ) => {
    try {
      const res = await aiposApi.advanceContentPackageStage(packageId, stage);
      setWorkspace(res.workspace);
      showNotice(`Content Studio package moved to "${stage.replace(/_/g, ' ')}".`);
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Content Studio stage transition blocked.', 'error');
    }
  };

  const handleRespondAudienceInteraction = async (
    interactionId: string,
    payload: { action: 'reply' | 'route_to_production'; replyText?: string }
  ) => {
    try {
      const res = await aiposApi.respondAudienceInteraction(interactionId, payload);
      setWorkspace(res.workspace);
      showNotice(
        payload.action === 'route_to_production'
          ? 'Converted audience request into a new Production Backlog Topic!'
          : 'Published reply to audience interaction queue (DEMO).'
      );
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'Audience interaction update failed.', 'error');
    }
  };

  const handleOptimizeSeoBrief = async (briefId: string, customKeyword?: string) => {
    try {
      const res = await aiposApi.optimizeSeoBrief(briefId, customKeyword);
      setWorkspace(res.workspace);
      showNotice('SEO Team tuned search title, keyword clusters & synced Content Studio package.');
    } catch (err) {
      showNotice(err instanceof Error ? err.message : 'SEO optimization failed.', 'error');
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7] p-6 dark:bg-[#0B0F17]">
        <div className="w-full max-w-md space-y-3 rounded-lg border border-[#E2E5EA] bg-white p-6 dark:border-[#1F2A3C] dark:bg-[#121824]">
          <div className="h-4 w-40 animate-pulse rounded bg-slate-200 dark:bg-[#1E293B]" />
          <div className="h-3 w-full animate-pulse rounded bg-slate-100 dark:bg-[#172030]" />
          <div className="h-3 w-3/4 animate-pulse rounded bg-slate-100 dark:bg-[#172030]" />
        </div>
      </div>
    );
  }

  if (loadError || !workspace) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F4F5F7] p-6 dark:bg-[#0B0F17]">
        <div className="max-w-md rounded-lg border border-rose-200 bg-white p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-[#121824] dark:text-rose-300">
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
        onToggleDark={() => setDarkMode((d) => !d)}
        onNavigate={(screen) => setActiveScreen(screen)}
        onOpenProject={handleOpenProject}
        onApprovalDecision={handleApprovalDecision}
        onMarkNotificationRead={handleMarkNotificationRead}
        onCreateProject={handleCreateProject}
      >
        {activeScreen === 'command-centre' && (
          <CommandCentre
            workspace={workspace}
            darkMode={darkMode}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onControlProject={handleControlProject}
            onResetDemo={handleResetDemo}
          />
        )}

        {(activeScreen === 'production-home' ||
          activeScreen === 'production-movies' ||
          activeScreen === 'production-documentaries' ||
          activeScreen === 'production-cartoons' ||
          activeScreen === 'production-real-estate') && (
          <ProductionStudio
            screen={activeScreen}
            workspace={workspace}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onOpenScriptEngine={handleOpenScriptEngine}
          />
        )}

        {activeScreen === 'production-faceless' && (
          <FacelessContentStudio
            workspace={workspace}
            onOpenScriptEngine={handleOpenScriptEngine}
            onCreateChannel={handleCreateFacelessChannel}
            onCreateTopic={handleCreateFacelessTopic}
            onAdvanceTopicStep={handleAdvanceFacelessTopicStep}
          />
        )}

        {(activeScreen === 'production-trailer' || activeScreen === 'production-campaign') && (
          <TrailerAndCampaignStudio
            screen={activeScreen}
            workspace={workspace}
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
            workspace={workspace}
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
            onAppendScene={handleAppendScene}
          />
        )}

        {(activeScreen === 'content-studio' || activeScreen === 'seo-growth') && (
          <ContentAndSeoStudio
            screen={activeScreen}
            workspace={workspace}
            onNavigate={setActiveScreen}
            onOpenProject={handleOpenProject}
            onAdvanceContentPackageStage={handleAdvanceContentPackageStage}
            onRespondAudienceInteraction={handleRespondAudienceInteraction}
            onOptimizeSeoBrief={handleOptimizeSeoBrief}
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
            workspace={workspace}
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
            workspace={workspace}
            onNavigate={setActiveScreen}
            onFeedBrain={handleFeedBrain}
            onDecideProposal={handleDecideProposal}
            onUpdateDistribution={handleUpdateDistribution}
            onUpdateKnowledgeStatus={handleUpdateKnowledgeStatus}
            onPromoteDiscovery={handlePromoteDiscovery}
            onCreateSkillPlan={handleCreateSkillPlan}
            onIngestCourse={handleIngestCourse}
            onToggleCourseStatus={handleToggleCourseStatus}
            onApplyCourseToBrain={handleApplyCourseToBrain}
            onRunLearningCycle={handleRunLearningCycle}
            onUpdateAutoLearnerConfig={handleUpdateAutoLearnerConfig}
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
            workspace={workspace}
            onOpenProject={handleOpenProject}
            onNavigate={setActiveScreen}
            onToggleProvider={handleToggleProvider}
            onControlTask={handleControlTask}
            onDecideRights={handleDecideRights}
          />
        )}

        {activeScreen === 'project-workspace' && activeProject && (
          <ProjectWorkspace
            project={activeProject}
            workspace={workspace}
            onBack={() => setActiveScreen('command-centre')}
            onNavigate={setActiveScreen}
            onOpenScriptEngine={handleOpenScriptEngine}
            onControlProject={handleControlProject}
            onControlTask={handleControlTask}
            onToggleAdPolicy={handleToggleProjectAdPolicy}
            onApprovalDecision={handleApprovalDecision}
            onAddDocumentarySource={handleAddDocumentarySource}
          />
        )}

        <ToastNotice notice={notice} onDismiss={() => setNotice(null)} />
      </AppShell>
    </MotionConfig>
  );
}
