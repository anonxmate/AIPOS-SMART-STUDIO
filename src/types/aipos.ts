export type PillarId = 'command' | 'production' | 'clipping' | 'brain' | 'operations';

/** Blueprint divisions and tools that have a page but do not fully work yet (src/data/planPages.ts). */
export type PlanScreenId =
  | 'asset-marketplace'
  | 'monetisation'
  | 'marketing'
  | 'ad-network'
  | 'affiliate'
  | 'customers'
  | 'audience-psychology'
  | 'community'
  | 'ai-academy'
  | 'data-reliability'
  | 'system-monitoring'
  | 'future-studios'
  | 'ideation'
  | 'storyboard'
  | 'sound-library'
  | 'subtitle-studio'
  | 'ad-insertion'
  | 'design-edit';

export type ScreenId =
  | PlanScreenId
  | 'video-generation'
  | 'guide'
  | 'command-centre'
  | 'production-home'
  | 'production-script-engine'
  | 'production-movies'
  | 'production-documentaries'
  | 'production-cartoons'
  | 'production-real-estate'
  | 'production-faceless'
  | 'production-trailer'
  | 'production-campaign'
  | 'clipping-home'
  | 'clipping-analysis'
  | 'clipping-discovery'
  | 'clipping-hooks'
  | 'clipping-reactions'
  | 'clipping-queue'
  | 'brain-home'
  | 'brain-feeding'
  | 'brain-discovery'
  | 'brain-teach'
  | 'brain-library'
  | 'brain-lab'
  | 'brain-distribution'
  | 'provider-registry'
  | 'library'
  | 'character-universe'
  | 'music-entertainment'
  | 'studio-divisions'
  | 'team-tasks'
  | 'quality-rights'
  | 'cost-usage'
  | 'settings'
  | 'people-access'
  | 'project-workspace';

export type ProjectTabId =
  | 'overview'
  | 'plan'
  | 'research'
  | 'assets'
  | 'characters'
  | 'script'
  | 'storyboard'
  | 'shot-list'
  | 'timeline'
  | 'tasks'
  | 'quality'
  | 'rights'
  | 'costs'
  | 'versions'
  | 'approvals';

export type FeatureStatus =
  | 'Implemented'
  | 'Implemented (Demo)'
  | 'Partially Implemented'
  | 'Planned'
  | 'Unavailable';

export type ProjectDivision = 'production' | 'clipping';

export type ProductionVertical = 'movie' | 'documentary' | 'cartoon' | 'real-estate' | 'faceless';

export type ProjectStatus = 'running' | 'queued' | 'paused' | 'blocked' | 'completed' | 'cancelled';

export type RightsRiskState = 'Green' | 'Amber' | 'Red';

export type TaskStatus = 'queued' | 'running' | 'blocked' | 'awaiting_approval' | 'completed' | 'failed';

export type ProposalStatus = 'awaiting_approval' | 'approved' | 'rejected' | 'returned';

export type ClipCandidateStatus = 'pending_review' | 'approved' | 'corrections_requested' | 'held_rights';

export type ApprovalCategory =
  | 'budget_threshold'
  | 'provider_enablement'
  | 'rights_risk'
  | 'knowledge_promotion'
  | 'external_publishing';

export interface ProjectSummary {
  id: string;
  code: string;
  title: string;
  division: ProjectDivision;
  vertical: ProductionVertical | 'universal-clipping';
  genreOrCategory: string;
  format: string;
  status: ProjectStatus;
  priority: 'high' | 'normal' | 'low';
  currentStage: string;
  progressPct: number;
  budgetCapUsd: number;
  reservedUsd: number;
  spentUsd: number;
  owner: string;
  manager: string;
  updatedAt: string;
  isolationNamespace: string;
  rightsState: RightsRiskState;
  activeTasksCount: number;
  blockedReason?: string;
  summary: string;
  isDemo: boolean;
  // Production-specific metadata
  targetDuration?: string;
  characterCount?: number;
  languageTracks?: string[];
  excellenceComposite?: {
    story: number;
    direction: number;
    cinematography: number;
    editing: number;
    sound: number;
    continuity: number;
    productionDesign: number;
    vfx: number;
    technical: number;
    originality: number;
    overrideActive: boolean;
    overrideReason?: string;
  };
  // Clipping-specific metadata
  sourceDuration?: string;
  candidateCount?: number;
  targetPlatforms?: string[];
  adInsertionEnabled?: boolean;
}

export interface ProjectPlanStep {
  id: string;
  projectId: string;
  order: number;
  stage: string;
  status: 'done' | 'active' | 'pending' | 'blocked';
  assignedEngine: string;
  requiresOwnerGate: boolean;
  notes: string;
}

export interface AssetRecord {
  id: string;
  projectId: string;
  name: string;
  type: 'video' | 'audio' | 'script' | 'storyboard' | 'render_proposed' | 'map_imagery' | 'subtitle' | 'source_master' | 'image' | 'document';
  version: string;
  immutableOriginal: boolean;
  storageKey: string;
  format: string;
  durationOrSize: string;
  provenanceLabel: string;
  isSyntheticOrProposed: boolean;
  createdAt: string;
  /** Only on uploaded files; DEMO assets have no stored file behind them. */
  sizeBytes?: number;
  sha256?: string;
}

export interface CharacterOrSpeaker {
  id: string;
  projectId: string;
  canonicalName: string;
  roleOrLabel: string;
  kind: 'movie_character' | 'cartoon_canonical' | 'documentary_subject' | 'speaker_diarized';
  voiceProfile: string;
  continuityRules: string;
  consentVerified: boolean;
  appearanceNotes: string;
}

export interface ScriptOrTranscriptLine {
  id: string;
  projectId: string;
  timecodeOrScene: string;
  speakerOrCharacter: string;
  text: string;
  contextTag: 'dialogue' | 'narration' | 'evidence_quote' | 'transcript_segment';
  sourceVerified?: boolean;
}

export interface ClipHookVariant {
  id: string;
  style: 'Curiosity' | 'Question' | 'Emotional' | 'Educational' | 'Bold Statement' | 'Storytelling' | 'Suspense';
  hookText: string;
  sourceTimecode: string;
  verbatimTrace: string;
  preservesContext: boolean;
}

export interface ReactionSegment {
  id: string;
  sourceTimecode: string;
  type: 'facial_expression' | 'verbal_response' | 'audience_applause' | 'participant_exchange' | 'synthetic_commentary';
  description: string;
  authenticSource: boolean;
  labelledAsGenerated: boolean;
  rightsClearedForPiP: boolean;
}

export interface ClipCandidate {
  id: string;
  projectId: string;
  projectTitle: string;
  category: string;
  title: string;
  startTimecode: string;
  endTimecode: string;
  durationSec: number;
  transcriptBefore: string;
  transcriptMoment: string;
  transcriptAfter: string;
  scoreModelVersion: string;
  estimatedViralScore: number;
  scoreConfidence: 'High' | 'Medium' | 'Low';
  scoreBreakdown: {
    attention: number;
    emotionalIntensity: number;
    curiositySuspense: number;
    shareability: number;
    relatability: number;
    entertainment: number;
    discussionPotential: number;
    standaloneStory: number;
  };
  rationale: string;
  duplicateOverlapFlag: string | null;
  hooks: ClipHookVariant[];
  selectedHookId: string;
  reactions: ReactionSegment[];
  platformProfiles: ('9:16 Shorts/Reels/TikTok' | '16:9 YouTube' | '1:1 Square' | '4:5 Feed')[];
  rightsState: RightsRiskState;
  rightsNotes: string;
  status: ClipCandidateStatus;
  reviewerNote?: string;
}

export interface TaskJob {
  id: string;
  projectId: string;
  projectTitle: string;
  division: ProjectDivision | 'brain' | 'shared';
  title: string;
  engine: string;
  providerId: string;
  status: TaskStatus;
  priority: 'high' | 'normal' | 'low';
  retries: number;
  maxRetries: number;
  idempotencyKey: string;
  estimatedCostUsd: number;
  assignee: string;
  updatedAt: string;
  blocker?: string;
}

export interface KnowledgeSourceSubmission {
  id: string;
  title: string;
  inputType: 'text' | 'url' | 'file';
  rawReference: string;
  submittedBy: string;
  submittedAt: string;
  extractionLimitations: string;
  promptInjectionScan: 'clean' | 'flagged_sanitized';
  extractionProvider: 'gemini-4-hydrogen (server)' | 'demo-structured-parser';
}

export interface KnowledgeProposal {
  id: string;
  submissionId: string;
  title: string;
  changeType: 'Knowledge update' | 'Intelligence improvement' | 'System capability expansion';
  category: string;
  sourceTitle: string;
  sourceProvenance: string;
  sourceDate: string;
  extractedClaims: {
    id: string;
    claim: string;
    classification: 'fact' | 'opinion' | 'hypothesis' | 'instruction';
    provenanceRef: string;
    confidence: number;
  }[];
  duplicateOrConflictCheck: {
    status: 'no_conflict' | 'potential_duplicate' | 'conflict_detected';
    details: string;
  };
  proposedScope: 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped';
  targetDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[];
  targetEngines: string[];
  targetProjectIds?: string[];
  sensitivity: 'Public/Internal' | 'Commercial' | 'Project-Confidential';
  status: ProposalStatus;
  version: string;
  labTestSummary: string;
  reviewerNote?: string;
  createdAt: string;
}

export interface KnowledgeLibraryItem {
  id: string;
  title: string;
  category: string;
  changeType: 'Knowledge update' | 'Intelligence improvement' | 'System capability expansion';
  version: string;
  status: 'approved_active' | 'superseded' | 'retired';
  scope: string;
  targetDivisions: string[];
  targetEngines: string[];
  targetProjectIds?: string[];
  sourceProvenance: string;
  sourceDate?: string;
  retirementReason?: string;
  confidence: number;
  approvedBy: string;
  approvedAt: string;
  usageCount: number;
}

export interface DiscoveryFinding {
  id: string;
  sourceTitle: string;
  sourceUrl: string;
  divisionFocus: 'Production Studio' | 'Clipping Studio' | 'Shared Services';
  summary: string;
  verificationNote: string;
  discoveredAt: string;
  status: 'staged_for_review' | 'promoted_to_proposal';
  linkedProposalId?: string;
}

export interface ProviderRecord {
  id: string;
  name: string;
  domain: string;
  modality: 'Video' | 'Voice' | 'LLM / Multimodal' | 'Transcription / Localization' | 'Maps / Imagery';
  preferenceRank: number;
  apiAvailability: 'Official Production API (Unverified Key)' | 'Consumer UI / No Official API' | 'Server Secret Configured (Ready)' | 'Pending Terms Verification';
  authMethod: string;
  supportedOperations: string[];
  modelVersion: string;
  pricingUnit: string;
  estimatedUnitCostUsd: number;
  rateLimitNote: string;
  dataRetentionPolicy: string;
  verificationDate: string;
  ownerApprovalEnabled: boolean;
  adapterMode: 'mock-sandbox' | 'server-gemini-optional';
  healthStatus: 'Mock / Unverified' | 'Server Ready (Optional)' | 'Unavailable';
}

export interface RightsRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  assetOrClaim: string;
  sourceOwnership: string;
  licenceEvidence: string;
  permittedUse: string;
  territoryAndTerm: string;
  riskState: RightsRiskState;
  humanReviewRequired: boolean;
  publicationHeld: boolean;
  notes: string;
  reviewerName?: string;
  reviewedAt?: string;
  /** The file this review is about, for a record opened by AIPOS (an approved episode export). */
  assetId?: string;
}

export interface CostLedgerEntry {
  id: string;
  projectId: string;
  projectTitle: string;
  providerName: string;
  operation: string;
  units: string;
  reservedUsd: number;
  settledUsd: number;
  status: 'settled_demo' | 'reserved_demo' | 'released_demo';
  timestamp: string;
}

export interface ApprovalInboxItem {
  id: string;
  category: ApprovalCategory;
  title: string;
  projectOrScope: string;
  requestedBy: string;
  requestedAt: string;
  riskSummary: string;
  estimatedFinancialImpactUsd: number;
  status: 'pending' | 'approved' | 'rejected';
  linkedEntityId?: string;
  /** The task that waits for this decision. */
  linkedTaskId?: string;
  /** How much this approval raised the project's cap, so that undo can take it back. */
  capRaisedUsd?: number;
}

export interface NotificationItem {
  id: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  detail: string;
  timestamp: string;
  read: boolean;
  targetScreen?: ScreenId;
}

export interface AuditEvent {
  id: string;
  correlationId: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  scope: string;
  outcome: 'allowed' | 'blocked' | 'pending_gate' | 'undone';
  detail: string;
}

export interface RoleDefinition {
  role: string;
  authoritySummary: string;
  canApproveSpend: boolean;
  canApproveKnowledge: boolean;
  canPublishExternally: boolean;
  canModifySecurity: boolean;
}

export interface SkillTeachingPlan {
  id: string;
  skillName: string;
  targetDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
  targetEngines: string[];
  objective: string;
  evaluationMetrics: string[];
  baselineComparison: string;
  status: 'draft_proposal' | 'lab_testing' | 'submitted_for_approval';
  createdAt: string;
}

export type AiScriptProviderId = 'demo' | 'gemini' | 'openai' | 'anthropic' | 'custom';

export type ScriptLengthCategory = 'short' | 'medium' | 'long';

export interface ConfiguredAiProviderStatus {
  id: AiScriptProviderId;
  name: string;
  model: string;
  configuredOnServer: boolean;
  envVarHint: string;
  strengthNote: string;
}

export interface ScriptSceneBlock {
  id: string;
  sceneHeading: string;
  visualOrDirectionCue: string;
  videoGenerationPrompt: string;
  voiceoverDirection: string;
  speakerOrCharacter: string;
  dialogueOrNarration: string;
  continuityOrFactNote: string;
  contextTag: 'dialogue' | 'narration' | 'evidence_quote';
}

export interface ScriptSuggestionItem {
  id: string;
  area: 'hook' | 'pacing' | 'emotion' | 'clarity' | 'visual' | 'guardrail';
  title: string;
  suggestion: string;
  projectedLiftNote: string;
  applied: boolean;
}

export interface ScriptViralCheck {
  evaluatedAt: string;
  overallReadinessScore: number;
  confidence: 'High' | 'Medium' | 'Low';
  verdictSummary: string;
  metrics: {
    hookPull: number;
    retentionPacing: number;
    emotionalPayoff: number;
    shareability: number;
    durationFit: number;
    guardrailSafety: number;
  };
  suggestions: ScriptSuggestionItem[];
  approvalStatus: 'not_evaluated' | 'awaiting_user_approval' | 'approved_finetuned' | 'approved_as_is';
}

export interface ScriptCostSavingOption {
  id: string;
  title: string;
  description: string;
  estimatedSavingsUsd: number;
  tradeoffNote: string;
  applied: boolean;
}

export interface ScriptCostEstimate {
  estimatedAt: string;
  estimatorAgent: string;
  baseCostUsd: number;
  appliedSavingsUsd: number;
  finalEstimatedCostUsd: number;
  projectBudgetCapUsd: number;
  projectRemainingBudgetUsd: number;
  withinBudget: boolean;
  lineItems: {
    category: string;
    detail: string;
    costUsd: number;
  }[];
  savingSuggestions: ScriptCostSavingOption[];
  costApprovalStatus: 'not_estimated' | 'awaiting_cost_approval' | 'approved_for_director';
}

export interface DirectorTakeoverState {
  takenOver: boolean;
  takenOverAt?: string;
  directorAgent: string;
  currentStage: string;
  assignedUnitSummary: string;
  dispatchedTaskIds: string[];
  nextActions: string[];
}

export interface ScriptPackage {
  id: string;
  projectId: string;
  projectTitle: string;
  vertical: ProductionVertical;
  title: string;
  genreOrStyle: string;
  format: string;
  tone: string;
  targetLength: string;
  lengthCategory: ScriptLengthCategory;
  durationSeconds: number;
  flavoursApplied: string[];
  version: string;
  leadAgentTeam: string;
  logline: string;
  treatmentSummary: string;
  ideaHooks: string[];
  alternateTitles: string[];
  beatSheet: { act: string; beat: string; directorNote: string }[];
  scenes: ScriptSceneBlock[];
  packagingDraft: {
    thumbnailConcept: string;
    descriptionSummary: string;
    tags: string[];
  };
  researchDossier: {
    researchInsights: string[];
    brainKnowledgeApplied: string[];
    verificationChecklist: string[];
  };
  guardrailCompliance: string;
  providerId: AiScriptProviderId;
  providerLabel: string;
  viralCheck: ScriptViralCheck;
  costEstimate: ScriptCostEstimate;
  directorTakeover: DirectorTakeoverState;
  createdAt: string;
}

/** Outside tools a video take may come from, in the Owner's order. None is connected; a person uses them. */
export const VIDEO_TOOLS = ['Google Flow', 'VidoGrid.ai', 'Kling AI', 'HunyuanVideo.org'] as const;

export type VideoTool = (typeof VIDEO_TOOLS)[number];

/** One video made for a shot. Takes are never deleted or replaced. */
export interface ShotTake {
  id: string;
  number: number;
  tool: VideoTool;
  /** The shot's prompt when this take was added. */
  prompt: string;
  assetId: string;
  status: 'candidate' | 'approved' | 'rejected';
  /** Credits the tool charged, as entered by the person. Not a cost calculated by AIPOS. */
  creditsUsed?: number;
  addedBy: string;
  addedAt: string;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ShotRecord {
  id: string;
  projectId: string;
  scriptPackageId: string;
  /** Script version the shot was prepared from. */
  scriptVersion: string;
  sceneId: string;
  number: number;
  sceneHeading: string;
  direction: string;
  dialogue: string;
  prompt: string;
  durationSec: number;
  aspectRatio: '16:9' | '9:16';
  takes: ShotTake[];
  updatedAt: string;
}

/** Where a voice track was made. AIPOS is not connected to any of these tools. */
export const VOICE_TOOLS = ['ElevenLabs', 'Fish Audio', 'Own recording', 'Other voice tool'] as const;

export type VoiceTool = (typeof VOICE_TOOLS)[number];

/** Where the finished cut was edited. AIPOS is not connected to any of these tools. */
export const EDIT_TOOLS = ['CapCut', 'DaVinci Resolve', 'Adobe Premiere Pro', 'Other editor'] as const;

export type EditTool = (typeof EDIT_TOOLS)[number];

export interface EpisodeVoiceTrack {
  id: string;
  assetId: string;
  tool: VoiceTool;
  addedBy: string;
  addedAt: string;
  /** Kept, but not used in new cuts. */
  setAside?: boolean;
}

/** A finished, edited video of the whole episode. Only an approved cut counts as the export. */
export interface EpisodeCut {
  id: string;
  number: number;
  tool: EditTool;
  assetId: string;
  /** The approved take of every shot when the cut was added: what it was edited from. */
  shotTakeIds: string[];
  /** The voice tracks in use when the cut was added. Missing on cuts added before this was recorded. */
  voiceTrackIds?: string[];
  status: 'candidate' | 'approved' | 'rejected';
  addedBy: string;
  addedAt: string;
  reviewNote?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

/** One per approved script: its voice tracks and the edited cuts of the whole episode. */
export interface EpisodeRecord {
  id: string;
  projectId: string;
  scriptPackageId: string;
  voiceTracks: EpisodeVoiceTrack[];
  cuts: EpisodeCut[];
  updatedAt: string;
}

export type TrailerType =
  | 'Mystery Teaser'
  | 'Official Main Trailer'
  | 'Trailer 2 / Final Trailer'
  | 'Character Trailer'
  | 'Genre Cut'
  | 'Social Promo'
  | 'Countdown / Premiere';

export type TrailerSpoilerCeiling = 'Teaser Safe (Act 1 Only)' | 'Main Trailer Ceiling (Mid-Act 2)' | 'Final Push (Up to Climax Setup)';

export type TrailerLifecycleState =
  | 'Draft'
  | 'Moment Selection'
  | 'Assembly'
  | 'Audio Review'
  | 'QC'
  | 'Rights Review'
  | 'Awaiting Approval'
  | 'Approved'
  | 'Exported'
  | 'Delivered to Content Team'
  | 'Published';

export interface TrailerMoment {
  id: string;
  sourceSceneRef: string;
  sourceAssetVersion: string;
  sourceTimecode: string;
  durationSec: number;
  category: 'Visual Spectacle' | 'Emotional Beat' | 'Suspense / Action' | 'Memorable Dialogue' | 'Character Intro' | 'Curiosity Reveal';
  description: string;
  creativePotentialScore: number;
  spoilerRisk: 'None (Safe)' | 'Low' | 'Moderate (Act 2)' | 'High (Protected Twist)';
  rightsStatus: RightsRiskState;
  includedInCut: boolean;
  sequenceOrder: number;
  rationale: string;
}

export interface TrailerPlatformVersion {
  platform: 'YouTube Widescreen' | 'YouTube Shorts' | 'TikTok' | 'Instagram Reels' | 'Facebook';
  aspectRatio: '16:9' | '9:16' | '4:5';
  resolutionLabel: '4K UHD (3840x2160)' | '1080p Full HD (1920x1080)' | '1080x1920 Vertical' | '1080x1350 Feed';
  nativeSourceSupported: boolean;
  durationSec: number;
  safeZoneStatus: 'Verified' | 'Adjust Captions';
  ctaCopy: string;
}

export interface TrailerCutPackage {
  id: string;
  projectId: string;
  projectTitle: string;
  title: string;
  trailerType: TrailerType;
  version: string;
  lifecycleState: TrailerLifecycleState;
  spoilerCeiling: TrailerSpoilerCeiling;
  creativeDirection: string;
  targetResolution: '4K UHD' | '1080p Full HD';
  sourceNativeResolution: '4K UHD' | '1080p Full HD';
  loudnessLufs: number;
  dialogueIntelligibilityOk: boolean;
  musicLicenceRef: string;
  rightsState: RightsRiskState;
  moments: TrailerMoment[];
  platformVersions: TrailerPlatformVersion[];
  contentTeamHandoffReady: boolean;
  adFreeMasterPreserved: boolean;
  approvedBy?: string;
  updatedAt: string;
}

export type CampaignStageKey =
  | 'Stage 1: Mystery Teaser'
  | 'Stage 2: Character Introductions'
  | 'Stage 3: Official Main Trailer'
  | 'Stage 4: Making-Of (AI Production Process)'
  | 'Stage 5: Countdown Posts'
  | 'Stage 6: Premiere Announcement'
  | 'Stage 7: Post-Release Learning';

export interface CampaignItem {
  id: string;
  projectId: string;
  projectTitle: string;
  stage: CampaignStageKey;
  title: string;
  channel: string;
  plannedDate: string;
  releaseDateTarget: string;
  owner: string;
  languageVariants: string[];
  requiredAssets: string[];
  missingAssetsAlert?: string;
  approvalStatus: 'pending' | 'approved' | 'needs_assets';
  status: 'planned' | 'ready_for_content_team' | 'awaiting_approval' | 'delivered_to_content_team';
  genuineMaterialOnlyNote: string;
  authorisedAnalyticsNote?: string;
}

export type FacelessWorkflowStep =
  | 'Topic'
  | 'Research'
  | 'Script'
  | 'Voice'
  | 'Visuals'
  | 'Video'
  | 'Edit'
  | 'Final-Audio Transcription'
  | 'Captions / Localisation'
  | 'QC'
  | 'Thumbnail'
  | 'SEO Metadata'
  | 'Approval'
  | 'Publishing Package';

export interface FacelessChannelProfile {
  id: string;
  name: string;
  niche: string;
  audience: string;
  language: string;
  brandVoice: string;
  visualIdentity: string;
  narratorVoice: string;
  contentPillars: string[];
  cadence: string;
  approvalRule: string;
}

export interface FacelessTopicItem {
  id: string;
  channelId: string;
  channelName: string;
  projectId: string;
  title: string;
  sourceEvidenceRef: string;
  relevanceScore: number;
  originalityScore: number;
  audienceFitScore: number;
  evidenceScore: number;
  channelFitScore: number;
  currentStep: FacelessWorkflowStep;
  nativeFormats: ('YouTube Long-Form 16:9' | 'YouTube Shorts 9:16' | 'TikTok 9:16' | 'Instagram Reels 9:16')[];
  authorisedMetricsNote: string;
  updatedAt: string;
}

export interface DocumentarySourceRecord {
  id: string;
  projectId: string;
  projectTitle: string;
  claimText: string;
  classification: 'Verified Fact' | 'Allegation' | 'Opinion' | 'Hypothesis' | 'Illustrative Reenactment';
  publisher: string;
  sourceUrlOrFileId: string;
  publicationOrAccessDate: string;
  reliability: 'Primary / Official' | 'Corroborated Secondary' | 'Single Unverified Source';
  verificationState: 'Verified' | 'Needs Human Review' | 'Conflicting Evidence';
  conflictingEvidenceNote?: string;
}

export interface ResourceTelemetry {
  queueDepth: number;
  workerSlotsUsed: number;
  workerSlotsTotal: number;
  transcriptionBacklogJobs: number;
  mediaProcessingJobs: number;
  storageUsedGb: number;
  storageQuotaGb: number;
  exportBacklogJobs: number;
}

/** One project and its own records: what GET /api/projects/:id returns. */
export interface ProjectRecords {
  project: ProjectSummary;
  planSteps: WorkspaceSnapshot['planSteps'];
  assets: WorkspaceSnapshot['assets'];
  characters: WorkspaceSnapshot['characters'];
  scripts: WorkspaceSnapshot['scripts'];
  scriptPackages: WorkspaceSnapshot['scriptPackages'];
  shots: WorkspaceSnapshot['shots'];
  episodes: WorkspaceSnapshot['episodes'];
  trailerCuts: WorkspaceSnapshot['trailerCuts'];
  campaignItems: WorkspaceSnapshot['campaignItems'];
  facelessTopics: WorkspaceSnapshot['facelessTopics'];
  documentarySources: WorkspaceSnapshot['documentarySources'];
  clipCandidates: WorkspaceSnapshot['clipCandidates'];
  tasks: WorkspaceSnapshot['tasks'];
  rightsRecords: WorkspaceSnapshot['rightsRecords'];
  costLedger: WorkspaceSnapshot['costLedger'];
  approvals: WorkspaceSnapshot['approvals'];
}

export interface WorkspaceSnapshot {
  /** DEMO_PROTOTYPE: a workspace filled with sample projects. REAL_WORK: the Owner's own. */
  environmentMode: 'DEMO_PROTOTYPE' | 'REAL_WORK';
  geminiServerConfigured: boolean;
  aiProviders: ConfiguredAiProviderStatus[];
  projects: ProjectSummary[];
  planSteps: ProjectPlanStep[];
  assets: AssetRecord[];
  characters: CharacterOrSpeaker[];
  scripts: ScriptOrTranscriptLine[];
  scriptPackages: ScriptPackage[];
  shots: ShotRecord[];
  episodes: EpisodeRecord[];
  trailerCuts: TrailerCutPackage[];
  campaignItems: CampaignItem[];
  facelessChannels: FacelessChannelProfile[];
  facelessTopics: FacelessTopicItem[];
  documentarySources: DocumentarySourceRecord[];
  resourceTelemetry: ResourceTelemetry;
  clipCandidates: ClipCandidate[];
  tasks: TaskJob[];
  submissions: KnowledgeSourceSubmission[];
  proposals: KnowledgeProposal[];
  knowledgeLibrary: KnowledgeLibraryItem[];
  providers: ProviderRecord[];
  rightsRecords: RightsRecord[];
  costLedger: CostLedgerEntry[];
  approvals: ApprovalInboxItem[];
  notifications: NotificationItem[];
  auditEvents: AuditEvent[];
  roles: RoleDefinition[];
  skillPlans: SkillTeachingPlan[];
  discoveryFindings: DiscoveryFinding[];
}
