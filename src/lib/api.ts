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
  LearningCourse,
  LearningCourseSourceType,
  PracticeRunRecord,
  ProductionVertical,
  ProjectDivision,
  ProjectStatus,
  ProposalStatus,
  RightsRiskState,
  ScriptLengthCategory,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  WorkspaceSnapshot,
} from '../types/aipos';

async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed with status ${res.status}`);
  }
  return data as T;
}

export const aiposApi = {
  fetchWorkspace: () => request<WorkspaceSnapshot>('/api/workspace'),
  resetWorkspace: () => request<WorkspaceSnapshot>('/api/workspace/reset', { method: 'POST' }),
  createProject: (payload: {
    title: string;
    division: ProjectDivision;
    vertical: ProductionVertical | 'universal-clipping';
    genreOrCategory: string;
    format: string;
    budgetCapUsd: number;
    summary: string;
  }) => request<{ project: unknown; workspace: WorkspaceSnapshot }>('/api/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  controlProject: (projectId: string, payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }) =>
    request<{ project: unknown; workspace: WorkspaceSnapshot }>(`/api/projects/${encodeURIComponent(projectId)}/control`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleProjectAdPolicy: (projectId: string, enabled: boolean) =>
    request<{ project: unknown; workspace: WorkspaceSnapshot }>(
      `/api/projects/${encodeURIComponent(projectId)}/ad-policy`,
      {
        method: 'PATCH',
        body: JSON.stringify({ enabled }),
      }
    ),
  feedBrain: (payload: {
    title: string;
    inputType: 'text' | 'url' | 'file';
    rawReference: string;
    content: string;
    mode: 'demo' | 'gemini';
  }) =>
    request<{ submission: unknown; proposal: unknown; workspace: WorkspaceSnapshot }>('/api/brain/feed', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideProposal: (proposalId: string, decision: ProposalStatus, note?: string) =>
    request<{ proposal: unknown; workspace: WorkspaceSnapshot }>(
      `/api/brain/proposals/${encodeURIComponent(proposalId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision, note }),
      }
    ),
  updateDistribution: (
    id: string,
    payload: {
      targetDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[];
      targetEngines: string[];
      scope: 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped';
      targetProjectIds?: string[];
    }
  ) =>
    request<{ updated: unknown; workspace: WorkspaceSnapshot }>(
      `/api/brain/distribution/${encodeURIComponent(id)}`,
      {
        method: 'PUT',
        body: JSON.stringify(payload),
      }
    ),
  updateKnowledgeStatus: (
    id: string,
    status: KnowledgeLibraryItem['status'],
    reason?: string
  ) =>
    request<{ item: unknown; workspace: WorkspaceSnapshot }>(
      `/api/brain/library/${encodeURIComponent(id)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status, reason }),
      }
    ),
  promoteDiscoveryFinding: (id: string) =>
    request<{ proposal: unknown; workspace: WorkspaceSnapshot }>(
      `/api/brain/discovery/${encodeURIComponent(id)}/promote`,
      { method: 'POST' }
    ),
  createSkillPlan: (payload: {
    skillName: string;
    targetDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    targetEngines: string[];
    objective: string;
    evaluationMetrics: string[];
  }) =>
    request<{ plan: unknown; workspace: WorkspaceSnapshot }>('/api/brain/skills', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  analyzeClipSource: (payload: {
    projectId: string;
    title: string;
    category: string;
    transcriptText: string;
    mode: 'demo' | 'gemini';
  }) =>
    request<{ candidate: unknown; workspace: WorkspaceSnapshot }>('/api/clipping/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideClipCandidate: (
    candidateId: string,
    payload: { status: ClipCandidateStatus; selectedHookId?: string; reviewerNote?: string }
  ) =>
    request<{ candidate: unknown; workspace: WorkspaceSnapshot }>(
      `/api/clipping/candidates/${encodeURIComponent(candidateId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  controlTask: (taskId: string, action: 'pause' | 'resume' | 'retry' | 'cancel') =>
    request<{ task: unknown; workspace: WorkspaceSnapshot }>(
      `/api/tasks/${encodeURIComponent(taskId)}/control`,
      {
        method: 'POST',
        body: JSON.stringify({ action }),
      }
    ),
  decideRightsRecord: (
    rightsId: string,
    payload: { riskState: RightsRiskState; publicationHeld: boolean; notes: string }
  ) =>
    request<{ rightsRecord: unknown; workspace: WorkspaceSnapshot }>(
      `/api/rights/${encodeURIComponent(rightsId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  decideApproval: (approvalId: string, decision: 'approved' | 'rejected' | 'pending') =>
    request<{ approval: unknown; workspace: WorkspaceSnapshot }>(
      `/api/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),
  toggleProvider: (providerId: string, enabled: boolean) =>
    request<{ provider: unknown; workspace: WorkspaceSnapshot }>(
      `/api/providers/${encodeURIComponent(providerId)}/toggle`,
      {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      }
    ),
  markNotificationRead: (id: string) =>
    request<{ ok: boolean; workspace: WorkspaceSnapshot }>(
      `/api/notifications/${encodeURIComponent(id)}/read`,
      { method: 'POST' }
    ),
  suggestScriptIdeas: (payload: {
    vertical: ProductionVertical;
    genreOrStyle: string;
    lengthCategory: ScriptLengthCategory;
    durationSeconds: number;
  }) =>
    request<{
      suggestions: { title: string; spark: string; hook: string; suggestedFlavours: string[] }[];
    }>('/api/production/scripts/suggest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  generateProductionScript: (payload: {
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
    mode?: 'demo' | 'gemini';
  }) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      '/api/production/scripts/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  evaluateScript: (scriptId: string) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/evaluate`,
      { method: 'POST' }
    ),
  fineTuneScript: (
    scriptId: string,
    payload: { acceptedSuggestionIds: string[]; customNote: string; approveAsIs: boolean }
  ) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/fine-tune`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  estimateScriptCost: (scriptId: string) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/estimate-cost`,
      { method: 'POST' }
    ),
  toggleScriptCostSaving: (scriptId: string, savingId: string) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/toggle-saving`,
      {
        method: 'POST',
        body: JSON.stringify({ savingId }),
      }
    ),
  triggerDirectorTakeover: (scriptId: string) =>
    request<{ scriptPackage: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/director-takeover`,
      { method: 'POST' }
    ),
  appendScriptScene: (payload: {
    projectId: string;
    sceneHeading: string;
    speakerOrCharacter: string;
    dialogueOrNarration: string;
    visualOrDirectionCue: string;
    videoGenerationPrompt: string;
    contextTag: 'dialogue' | 'narration' | 'evidence_quote';
  }) =>
    request<{ line: unknown; workspace: WorkspaceSnapshot }>('/api/production/scripts/scene', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleTrailerMoment: (trailerId: string, momentId: string) =>
    request<{ trailer: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/trailers/${encodeURIComponent(trailerId)}/toggle-moment`,
      {
        method: 'POST',
        body: JSON.stringify({ momentId }),
      }
    ),
  setTrailerSpoilerCeiling: (trailerId: string, ceiling: TrailerSpoilerCeiling) =>
    request<{ trailer: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/trailers/${encodeURIComponent(trailerId)}/spoiler-ceiling`,
      {
        method: 'POST',
        body: JSON.stringify({ ceiling }),
      }
    ),
  advanceTrailerLifecycle: (
    trailerId: string,
    nextState: TrailerLifecycleState,
    verifiedPlatformConfirmation?: boolean
  ) =>
    request<{ trailer: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/trailers/${encodeURIComponent(trailerId)}/lifecycle`,
      {
        method: 'POST',
        body: JSON.stringify({ nextState, verifiedPlatformConfirmation }),
      }
    ),
  updateCampaignItem: (
    campaignId: string,
    payload: {
      status?: CampaignItem['status'];
      approvalStatus?: CampaignItem['approvalStatus'];
      plannedDate?: string;
    }
  ) =>
    request<{ item: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/campaigns/${encodeURIComponent(campaignId)}/update`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  createFacelessChannel: (payload: {
    name: string;
    niche: string;
    audience: string;
    language: string;
    brandVoice: string;
    narratorVoice: string;
    cadence: string;
  }) =>
    request<{ channel: unknown; workspace: WorkspaceSnapshot }>('/api/production/faceless/channels', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  createFacelessTopic: (payload: {
    channelId: string;
    projectId: string;
    title: string;
    sourceEvidenceRef: string;
    nativeFormats: FacelessTopicItem['nativeFormats'];
  }) =>
    request<{ topic: unknown; workspace: WorkspaceSnapshot }>('/api/production/faceless/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  advanceFacelessTopicStep: (topicId: string, nextStep?: FacelessWorkflowStep) =>
    request<{ topic: unknown; workspace: WorkspaceSnapshot }>(
      `/api/production/faceless/topics/${encodeURIComponent(topicId)}/advance`,
      {
        method: 'POST',
        body: JSON.stringify({ nextStep }),
      }
    ),
  addDocumentarySource: (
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
  ) =>
    request<{ record: unknown; workspace: WorkspaceSnapshot }>(
      `/api/projects/${encodeURIComponent(projectId)}/sources`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  ingestCourse: (payload: {
    title: string;
    sourceType: LearningCourseSourceType;
    url?: string;
    content?: string;
    divisionFocus: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    mode: 'demo' | 'gemini';
  }) =>
    request<{ course: LearningCourse; workspace: WorkspaceSnapshot }>('/api/brain/courses/ingest', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleCourseStatus: (courseId: string) =>
    request<{ course: LearningCourse; workspace: WorkspaceSnapshot }>(
      `/api/brain/courses/${encodeURIComponent(courseId)}/toggle`,
      { method: 'POST' }
    ),
  applyCourseToBrain: (courseId: string) =>
    request<{ course: LearningCourse; queuedForHumanReview: boolean; workspace: WorkspaceSnapshot }>(
      `/api/brain/courses/${encodeURIComponent(courseId)}/apply`,
      { method: 'POST' }
    ),
  runAutonomousLearningCycle: (payload: {
    courseId?: string;
    lessonId?: string;
    mode: 'demo' | 'gemini';
    completeCourse?: boolean;
  }) =>
    request<{ practiceRun?: PracticeRunRecord; workspace: WorkspaceSnapshot }>('/api/brain/learn/cycle', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateAutoLearnerConfig: (payload: Partial<AutoLearnerConfig>) =>
    request<{ config: AutoLearnerConfig; workspace: WorkspaceSnapshot }>('/api/brain/autolearn/config', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  advanceContentPackageStage: (packageId: string, stage: ContentDistributionPackage['stage']) =>
    request<{ pkg: unknown; workspace: WorkspaceSnapshot }>(
      `/api/content/packages/${encodeURIComponent(packageId)}/stage`,
      {
        method: 'POST',
        body: JSON.stringify({ stage }),
      }
    ),
  respondAudienceInteraction: (
    interactionId: string,
    payload: { action: 'reply' | 'route_to_production'; replyText?: string }
  ) =>
    request<{ interaction: unknown; workspace: WorkspaceSnapshot }>(
      `/api/content/interactions/${encodeURIComponent(interactionId)}/respond`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  optimizeSeoBrief: (briefId: string, customKeyword?: string) =>
    request<{ brief: unknown; workspace: WorkspaceSnapshot }>(
      `/api/seo/briefs/${encodeURIComponent(briefId)}/optimize`,
      {
        method: 'POST',
        body: JSON.stringify({ customKeyword }),
      }
    ),
};

