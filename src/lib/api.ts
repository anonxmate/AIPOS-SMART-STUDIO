import type {
  AiScriptProviderId,
  AssetRecord,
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
  ScriptLengthCategory,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  ProjectRecords,
  ProjectSummary,
  ShotRecord,
  EpisodeRecord,
  EditTool,
  VoiceTool,
  ShotTake,
  VideoTool,
  WorkspaceSnapshot,
} from '../types/aipos';
import { MFA_REQUIRED_EVENT, SESSION_EXPIRED_EVENT } from './authClient';

async function send<T>(url: string, options?: RequestInit): Promise<{ data: T; version: number | null }> {
  const res = await fetch(url, {
    headers: {
      'Content-Type': 'application/json',
    },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (res.status === 401) {
    window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
  }
  if (res.status === 403 && (data as { code?: string }).code === 'MFA_SETUP_REQUIRED') {
    window.dispatchEvent(new Event(MFA_REQUIRED_EVENT));
  }
  if (!res.ok) {
    throw new Error((data && data.error) || `Request failed with status ${res.status}`);
  }
  const header = res.headers.get(WORKSPACE_VERSION_HEADER);
  return { data: data as T, version: header === null ? null : Number(header) };
}

export async function request<T>(url: string, options?: RequestInit): Promise<T> {
  return (await send<T>(url, options)).data;
}

const WORKSPACE_VERSION_HEADER = 'X-AIPOS-Workspace-Version';

/** A full workspace view and the version it was read at. */
export interface VersionedWorkspace {
  snapshot: WorkspaceSnapshot;
  version: number;
}

async function versionedWorkspace(url: string, options?: RequestInit): Promise<VersionedWorkspace> {
  const { data, version } = await send<WorkspaceSnapshot>(url, options);
  if (version === null) throw new Error('The server did not say which workspace version this is.');
  return { snapshot: data, version };
}

/**
 * Every write answers with `changes`: only the parts of the caller's workspace view that the
 * write altered (server/access/answerWithChanges.ts). Merge them over the current view.
 */
export type WorkspaceChanges = Partial<WorkspaceSnapshot>;

/** What every write answers: its changes, and the workspace version before and after. */
export interface WriteReply {
  changes: WorkspaceChanges;
  /** The version the changes apply to. */
  baseVersion: number;
  version: number;
}

/** Names of the workspace lists that GET /api/collections/:name serves. */
export type CollectionName = {
  [K in keyof WorkspaceSnapshot]: WorkspaceSnapshot[K] extends readonly unknown[] ? K : never;
}[keyof WorkspaceSnapshot];

export const aiposApi = {
  fetchWorkspace: () => versionedWorkspace('/api/workspace'),
  /** One list, scoped to what the user may see; with projectId, only that project's records. */
  fetchCollection: <K extends CollectionName>(name: K, projectId?: string) =>
    request<{ name: K; items: WorkspaceSnapshot[K] }>(
      `/api/collections/${encodeURIComponent(name)}${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`
    ),
  /** Several whole lists in one request, scoped to what the user may see. */
  fetchCollections: <K extends CollectionName>(names: readonly K[]) =>
    request<{ lists: Pick<WorkspaceSnapshot, K> }>(`/api/collections?names=${names.map(encodeURIComponent).join(',')}`),
  /** One project and only its own records (404 when missing or not the caller's). */
  fetchProject: (projectId: string) => request<ProjectRecords>(`/api/projects/${encodeURIComponent(projectId)}`),
  resetWorkspace: () => versionedWorkspace('/api/workspace/reset', { method: 'POST' }),
  createProject: (payload: {
    title: string;
    division: ProjectDivision;
    vertical: ProductionVertical | 'universal-clipping';
    genreOrCategory: string;
    format: string;
    budgetCapUsd: number;
    summary: string;
  }) => request<{ project: ProjectSummary} & WriteReply>('/api/projects', {
    method: 'POST',
    body: JSON.stringify(payload),
  }),
  controlProject: (projectId: string, payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }) =>
    request<{ project: unknown} & WriteReply>(`/api/projects/${encodeURIComponent(projectId)}/control`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),
  toggleProjectAdPolicy: (projectId: string, enabled: boolean) =>
    request<{ project: unknown} & WriteReply>(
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
    request<{ submission: unknown; proposal: unknown} & WriteReply>('/api/brain/feed', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideProposal: (proposalId: string, decision: ProposalStatus, note?: string) =>
    request<{ proposal: unknown} & WriteReply>(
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
    request<{ updated: unknown} & WriteReply>(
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
    request<{ item: unknown} & WriteReply>(
      `/api/brain/library/${encodeURIComponent(id)}/status`,
      {
        method: 'POST',
        body: JSON.stringify({ status, reason }),
      }
    ),
  promoteDiscoveryFinding: (id: string) =>
    request<{ proposal: unknown} & WriteReply>(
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
    request<{ plan: unknown} & WriteReply>('/api/brain/skills', {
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
    request<{ candidate: unknown} & WriteReply>('/api/clipping/analyze', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  decideClipCandidate: (
    candidateId: string,
    payload: { status: ClipCandidateStatus; selectedHookId?: string; reviewerNote?: string }
  ) =>
    request<{ candidate: unknown} & WriteReply>(
      `/api/clipping/candidates/${encodeURIComponent(candidateId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  controlTask: (taskId: string, action: 'pause' | 'resume' | 'retry' | 'cancel') =>
    request<{ task: unknown} & WriteReply>(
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
    request<{ rightsRecord: unknown} & WriteReply>(
      `/api/rights/${encodeURIComponent(rightsId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  decideApproval: (approvalId: string, decision: 'approved' | 'rejected' | 'pending') =>
    request<{ approval: unknown} & WriteReply>(
      `/api/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        body: JSON.stringify({ decision }),
      }
    ),
  toggleProvider: (providerId: string, enabled: boolean) =>
    request<{ provider: unknown} & WriteReply>(
      `/api/providers/${encodeURIComponent(providerId)}/toggle`,
      {
        method: 'POST',
        body: JSON.stringify({ enabled }),
      }
    ),
  markNotificationRead: (id: string) =>
    request<{ ok: boolean} & WriteReply>(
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
    request<{ scriptPackage: unknown} & WriteReply>(
      '/api/production/scripts/generate',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  evaluateScript: (scriptId: string) =>
    request<{ scriptPackage: unknown} & WriteReply>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/evaluate`,
      { method: 'POST' }
    ),
  fineTuneScript: (
    scriptId: string,
    payload: { acceptedSuggestionIds: string[]; customNote: string; approveAsIs: boolean }
  ) =>
    request<{ scriptPackage: unknown} & WriteReply>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/fine-tune`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
  estimateScriptCost: (scriptId: string) =>
    request<{ scriptPackage: unknown} & WriteReply>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/estimate-cost`,
      { method: 'POST' }
    ),
  toggleScriptCostSaving: (scriptId: string, savingId: string) =>
    request<{ scriptPackage: unknown} & WriteReply>(
      `/api/production/scripts/${encodeURIComponent(scriptId)}/toggle-saving`,
      {
        method: 'POST',
        body: JSON.stringify({ savingId }),
      }
    ),
  triggerDirectorTakeover: (scriptId: string) =>
    request<{ scriptPackage: unknown} & WriteReply>(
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
    request<{ line: unknown} & WriteReply>('/api/production/scripts/scene', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  toggleTrailerMoment: (trailerId: string, momentId: string) =>
    request<{ trailer: unknown} & WriteReply>(
      `/api/production/trailers/${encodeURIComponent(trailerId)}/toggle-moment`,
      {
        method: 'POST',
        body: JSON.stringify({ momentId }),
      }
    ),
  addWrittenScript: (projectId: string, text: string) =>
    request<{ scriptPackage: unknown } & WriteReply>('/api/production/scripts/written', {
      method: 'POST',
      body: JSON.stringify({ projectId, text }),
    }),
  correctWrittenScript: (scriptId: string, text: string) =>
    request<{ scriptPackage: unknown } & WriteReply>(`/api/production/scripts/${encodeURIComponent(scriptId)}/text`, {
      method: 'POST',
      body: JSON.stringify({ text }),
    }),
  prepareShots: (scriptId: string, aspectRatio?: ShotRecord['aspectRatio']) =>
    request<{ added: number; updated: number } & WriteReply>(`/api/production/scripts/${encodeURIComponent(scriptId)}/shots`, {
      method: 'POST',
      body: JSON.stringify({ aspectRatio }),
    }),
  saveShotPlan: (shotId: string, plan: Pick<ShotRecord, 'prompt' | 'durationSec' | 'aspectRatio'>) =>
    request<{ shot: ShotRecord } & WriteReply>(`/api/production/shots/${encodeURIComponent(shotId)}/plan`, {
      method: 'POST',
      body: JSON.stringify(plan),
    }),
  addShotTake: (shotId: string, take: { assetId: string; tool: VideoTool; creditsUsed?: number }) =>
    request<{ shot: ShotRecord } & WriteReply>(`/api/production/shots/${encodeURIComponent(shotId)}/takes`, {
      method: 'POST',
      body: JSON.stringify(take),
    }),
  reviewShotTake: (shotId: string, takeId: string, decision: ShotTake['status'], note?: string) =>
    request<{ shot: ShotRecord } & WriteReply>(
      `/api/production/shots/${encodeURIComponent(shotId)}/takes/${encodeURIComponent(takeId)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, note }) }
    ),
  addVoiceTrack: (scriptId: string, track: { assetId: string; tool: VoiceTool }) =>
    request<{ episode: EpisodeRecord } & WriteReply>(`/api/production/scripts/${encodeURIComponent(scriptId)}/episode/voice`, {
      method: 'POST',
      body: JSON.stringify(track),
    }),
  setVoiceTrackUse: (episodeId: string, trackId: string, inUse: boolean) =>
    request<{ episode: EpisodeRecord } & WriteReply>(
      `/api/production/episodes/${encodeURIComponent(episodeId)}/voice/${encodeURIComponent(trackId)}/use`,
      { method: 'POST', body: JSON.stringify({ inUse }) }
    ),
  addEpisodeCut: (scriptId: string, cut: { assetId: string; tool: EditTool }) =>
    request<{ episode: EpisodeRecord } & WriteReply>(`/api/production/scripts/${encodeURIComponent(scriptId)}/episode/cuts`, {
      method: 'POST',
      body: JSON.stringify(cut),
    }),
  reviewEpisodeCut: (episodeId: string, cutId: string, decision: ShotTake['status'], note?: string) =>
    request<{ episode: EpisodeRecord } & WriteReply>(
      `/api/production/episodes/${encodeURIComponent(episodeId)}/cuts/${encodeURIComponent(cutId)}/review`,
      { method: 'POST', body: JSON.stringify({ decision, note }) }
    ),
  setTrailerSpoilerCeiling: (trailerId: string, ceiling: TrailerSpoilerCeiling) =>
    request<{ trailer: unknown} & WriteReply>(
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
    request<{ trailer: unknown} & WriteReply>(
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
    request<{ item: unknown} & WriteReply>(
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
    request<{ channel: unknown} & WriteReply>('/api/production/faceless/channels', {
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
    request<{ topic: unknown} & WriteReply>('/api/production/faceless/topics', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  advanceFacelessTopicStep: (topicId: string, nextStep?: FacelessWorkflowStep) =>
    request<{ topic: unknown} & WriteReply>(
      `/api/production/faceless/topics/${encodeURIComponent(topicId)}/advance`,
      {
        method: 'POST',
        body: JSON.stringify({ nextStep }),
      }
    ),
  /**
   * Uploads a file; one with the same name becomes the next version. The server decides where the
   * bytes go: to itself, or straight to cloud storage through a one-time link.
   */
  uploadProjectFile: async (projectId: string, file: File): Promise<{ asset: AssetRecord } & WriteReply> => {
    const assets = `/api/projects/${encodeURIComponent(projectId)}/assets`;
    const upload = await request<{ uploadUrl: string | null; ticket?: string }>(`${assets}/uploads`, {
      method: 'POST',
      body: JSON.stringify({ name: file.name, sizeBytes: file.size }),
    });
    const bytes = { headers: { 'Content-Type': 'application/octet-stream' }, body: file };
    if (!upload.uploadUrl) {
      return request(assets, {
        method: 'POST',
        ...bytes,
        headers: { ...bytes.headers, 'X-AIPOS-File-Name': encodeURIComponent(file.name) },
      });
    }
    const sent = await fetch(upload.uploadUrl, { method: 'PUT', ...bytes, credentials: 'omit' });
    if (!sent.ok) throw new Error('The file could not be sent to storage. Try again.');
    return request(`${assets}/complete`, { method: 'POST', body: JSON.stringify({ ticket: upload.ticket }) });
  },
  projectFileUrl: (projectId: string, assetId: string) =>
    `/api/projects/${encodeURIComponent(projectId)}/assets/${encodeURIComponent(assetId)}/file`,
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
    request<{ record: unknown} & WriteReply>(
      `/api/projects/${encodeURIComponent(projectId)}/sources`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),
};

