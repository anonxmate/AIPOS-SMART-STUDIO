import crypto from 'crypto';
import type {
  AssetRecord,
  ApprovalInboxItem,
  AuditEvent,
  ClipCandidate,
  ClipCandidateStatus,
  KnowledgeLibraryItem,
  KnowledgeProposal,
  ProjectDivision,
  ProjectStatus,
  ProjectSummary,
  ProductionVertical,
  ProposalStatus,
  RightsRiskState,
  ScriptLengthCategory,
  ScriptPackage,
  ShotRecord,
  EpisodeRecord,
  RightsRecord,
  EditTool,
  VoiceTool,
  VideoTool,
  SkillTeachingPlan,
  TrailerCutPackage,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  CampaignItem,
  FacelessChannelProfile,
  FacelessTopicItem,
  FacelessWorkflowStep,
  DocumentarySourceRecord,
  WorkspaceSnapshot,
  AiScriptProviderId,
} from '../src/types/aipos.ts';
import { createInitialSeedData, withoutSampleWork } from './seedData.ts';
import {
  applyFineTuneToScriptPackage,
  buildCostEstimateForScript,
  evaluateScriptViralPotential,
  getConfiguredAiProviders,
  isGeminiConfigured,
  type ClipAnalysisOutput,
  type ScriptGenerationOutput,
} from './services/geminiService.ts';
import { currentPrincipal } from './access/requestContext.ts';
import { currentWorkspace, type AuditSinkEvent } from './persistence/requestWorkspace.ts';
import type { StoredFile } from './storage/fileStorage.ts';
import {
  isScriptApproved,
  shotsForScript,
  shotsToUpdate,
  withNewTake,
  withShotPlan,
  withTakeReview,
  type Refusal,
  type TakeReview,
} from './production/shots.ts';
import { readScriptText } from './production/scriptText.ts';
import { newEpisode, takeHeldByApprovedCut, withCutReview, withNewCut, withVoiceTrack, withVoiceTrackUse } from './production/episodes.ts';

/** Kinds of stored record that belong to a project, for access checks. */
export type ProjectScopedKind =
  | 'scriptPackage'
  | 'clipCandidate'
  | 'task'
  | 'rightsRecord'
  | 'shot'
  | 'episode'
  | 'trailerCut'
  | 'campaignItem'
  | 'facelessTopic';

export type AuditSink = (event: AuditSinkEvent) => void;

/** Name recorded on actions: the signed-in user, or an explicit system label. */
function actorName(): string {
  return currentPrincipal()?.name ?? 'System (no signed-in user)';
}

/** Sample projects and records go in only with AIPOS_SAMPLE_DATA=on (tests and demonstrations). */
export const isSampleDataOn = () => process.env.AIPOS_SAMPLE_DATA === 'on';

/** Content for a new workspace: empty, or the sample workspace when sample data is on. */
export function createFreshSeed(): WorkspaceSnapshot {
  const seed = createInitialSeedData(isGeminiConfigured(), getConfiguredAiProviders());
  return isSampleDataOn() ? seed : { ...withoutSampleWork(seed), environmentMode: 'REAL_WORK' };
}

const OVER_BUDGET = 'Over remaining project budget cap — Owner approval gate queued.';
const CANCELLED = 'Cancelled by operator.';

class AiposStore {
  /** Used outside requests (start-up); inside one, the request's own workspace is used. */
  private startupState: WorkspaceSnapshot;
  private auditSink: AuditSink | null = null;

  constructor() {
    this.startupState = createFreshSeed();
  }

  private get state(): WorkspaceSnapshot {
    return currentWorkspace()?.state ?? this.startupState;
  }

  private set state(next: WorkspaceSnapshot) {
    const workspace = currentWorkspace();
    if (workspace) workspace.state = next;
    else this.startupState = next;
  }

  public getSnapshot(): WorkspaceSnapshot {
    const queuedCount = this.state.tasks.filter((t) => t.status === 'queued' || t.status === 'awaiting_approval').length;
    const runningCount = this.state.tasks.filter((t) => t.status === 'running').length;
    // A new object: the state may be shared by every request, and live values are not content to save.
    return {
      ...this.state,
      geminiServerConfigured: isGeminiConfigured(),
      aiProviders: getConfiguredAiProviders(),
      resourceTelemetry: {
        ...this.state.resourceTelemetry,
        queueDepth: queuedCount,
        workerSlotsUsed: Math.min(this.state.resourceTelemetry.workerSlotsTotal, Math.max(1, runningCount)),
      },
    };
  }

  /** The state as held, without refreshing computed fields; for saving and loading. */
  public rawState(): WorkspaceSnapshot {
    return this.state;
  }

  /** Replaces the working copy, e.g. with what was loaded from the database. */
  public replaceState(next: WorkspaceSnapshot) {
    this.state = next;
  }

  public resetDemoState(): WorkspaceSnapshot {
    // The audit trail is kept: a reset is itself an audited action, not a rewrite of history.
    const auditEvents = this.state.auditEvents;
    this.state = { ...createFreshSeed(), auditEvents };
    this.logAudit(actorName(), 'Owner / Super Admin', 'DEMO_WORKSPACE_RESET', 'global://workspace', 'allowed', 'Reset workspace to clean DEMO baseline.');
    return this.state;
  }

  /** Receives every audit event, e.g. to persist it. Pass null to detach. */
  public setAuditSink(sink: AuditSink | null) {
    this.auditSink = sink;
  }

  /** Project that owns a stored record, or undefined if the record does not exist. */
  public projectIdOf(kind: ProjectScopedKind, id: string): string | undefined {
    const collections: Record<ProjectScopedKind, readonly { id: string; projectId: string }[]> = {
      scriptPackage: this.state.scriptPackages,
      clipCandidate: this.state.clipCandidates,
      task: this.state.tasks,
      rightsRecord: this.state.rightsRecords,
      shot: this.state.shots,
      episode: this.state.episodes,
      trailerCut: this.state.trailerCuts,
      campaignItem: this.state.campaignItems,
      facelessTopic: this.state.facelessTopics,
    };
    return collections[kind].find((item) => item.id === id)?.projectId;
  }

  /** Undo a just-created project when persisting its access record failed. */
  public discardCreatedProject(projectId: string) {
    this.state.projects = this.state.projects.filter((p) => p.id !== projectId);
    this.state.planSteps = this.state.planSteps.filter((s) => s.projectId !== projectId);
  }

  public hasProject(projectId: string): boolean {
    return this.state.projects.some((p) => p.id === projectId);
  }

  public createProject(input: {
    title: string;
    division: ProjectDivision;
    vertical: ProductionVertical | 'universal-clipping';
    genreOrCategory: string;
    format: string;
    budgetCapUsd: number;
    summary: string;
  }): ProjectSummary {
    const id = `proj-${crypto.randomUUID().slice(0, 8)}`;
    const prefix =
      input.division === 'clipping'
        ? 'CLP-UNI'
        : input.vertical === 'movie'
          ? 'PRD-MOV'
          : input.vertical === 'documentary'
            ? 'PRD-DOC'
            : input.vertical === 'cartoon'
              ? 'PRD-ANI'
              : input.vertical === 'faceless'
                ? 'PRD-FAC'
                : 'PRD-RED';
    const usedCodes = new Set(this.state.projects.map((p) => p.code));
    let seq = this.state.projects.length + 1;
    while (usedCodes.has(`${prefix}-${String(seq).padStart(3, '0')}`)) seq += 1;
    const num = String(seq).padStart(3, '0');
    const slug = input.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
      .slice(0, 28);

    const newProject: ProjectSummary = {
      id,
      code: `${prefix}-${num}`,
      title: input.title,
      division: input.division,
      vertical: input.vertical,
      genreOrCategory: input.genreOrCategory,
      format: input.format,
      status: 'queued',
      priority: 'normal',
      currentStage: input.division === 'clipping' ? 'Import authorised source' : 'Idea & Research',
      progressPct: 8,
      budgetCapUsd: input.budgetCapUsd,
      reservedUsd: 0,
      spentUsd: 0,
      owner: actorName(),
      manager: input.division === 'clipping' ? 'Clipping Manager Agent (AI)' : 'Production Manager Agent (AI)',
      updatedAt: new Date().toISOString(),
      // The id suffix keeps namespaces unique even when titles repeat (access filtering relies on it).
      isolationNamespace: `iso://${input.division}/${slug ? `${slug}-` : ''}${id.slice('proj-'.length)}`,
      rightsState: 'Green',
      activeTasksCount: 1,
      summary: input.summary,
      isDemo: false,
      languageTracks: input.division === 'production' ? ['English'] : undefined,
      targetPlatforms: input.division === 'clipping' ? ['YouTube Shorts', 'TikTok'] : undefined,
    };

    this.state.projects.unshift(newProject);
    this.state.planSteps.push({
      id: `ps-${crypto.randomUUID().slice(0, 6)}`,
      projectId: id,
      order: 1,
      stage: newProject.currentStage,
      status: 'active',
      assignedEngine: input.division === 'clipping' ? 'Universal Content Intelligence' : 'Story Intelligence Engine',
      requiresOwnerGate: false,
      notes: 'Initial isolated project container created in DEMO workspace.',
    });

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'PROJECT_CREATED',
      newProject.isolationNamespace,
      'allowed',
      `Created isolated ${input.division} project ${newProject.code} (${newProject.title}).`
    );

    return newProject;
  }

  public updateProjectControl(
    projectId: string,
    updates: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }
  ): ProjectSummary | null {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) return null;

    if (updates.status) {
      project.status = updates.status;
    }
    if (updates.priority) {
      project.priority = updates.priority;
    }
    project.updatedAt = new Date().toISOString();

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'PROJECT_CONTROL_UPDATED',
      project.isolationNamespace,
      'allowed',
      `Updated ${project.code}: status=${project.status}, priority=${project.priority}.`
    );

    return project;
  }

  public addKnowledgeSubmissionAndProposal(input: {
    title: string;
    inputType: 'text' | 'url' | 'file';
    rawReference: string;
    content: string;
    extractionProvider: 'gemini-4-hydrogen (server)' | 'demo-structured-parser';
    extracted: {
      title: string;
      category: string;
      changeType: 'Knowledge update' | 'Intelligence improvement' | 'System capability expansion';
      extractionLimitations: string;
      promptInjectionDetected: boolean;
      claims: {
        claim: string;
        classification: 'fact' | 'opinion' | 'hypothesis' | 'instruction';
        provenanceRef: string;
        confidence: number;
      }[];
      suggestedDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[];
      suggestedEngines: string[];
    };
  }) {
    const submissionId = `sub-${crypto.randomUUID().slice(0, 6)}`;
    const proposalId = `prop-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();

    const submission = {
      id: submissionId,
      title: input.title,
      inputType: input.inputType,
      rawReference: input.rawReference,
      submittedBy: actorName(),
      submittedAt: now,
      extractionLimitations: input.extracted.extractionLimitations,
      promptInjectionScan: (input.extracted.promptInjectionDetected ? 'flagged_sanitized' : 'clean') as
        | 'clean'
        | 'flagged_sanitized',
      extractionProvider: input.extractionProvider,
    };

    const existingConflict = this.state.knowledgeLibrary.find((k) =>
      k.category.toLowerCase().includes(input.extracted.category.toLowerCase())
    );

    const proposal: KnowledgeProposal = {
      id: proposalId,
      submissionId,
      title: input.extracted.title || input.title,
      changeType: input.extracted.changeType,
      category: input.extracted.category,
      sourceTitle: input.title,
      sourceProvenance: `${input.rawReference} (Submitted ${now.slice(0, 10)})`,
      sourceDate: now.slice(0, 10),
      extractedClaims: input.extracted.claims.map((c, idx) => ({
        id: `cl-${submissionId}-${idx + 1}`,
        ...c,
      })),
      duplicateOrConflictCheck: existingConflict
        ? {
            status: 'potential_duplicate',
            details: `Related active item found: ${existingConflict.id.toUpperCase()} (${existingConflict.title}). Review overlap before distribution.`,
          }
        : {
            status: 'no_conflict',
            details: 'No direct duplicate or conflicting rule detected in Knowledge Library.',
          },
      proposedScope:
        input.extracted.suggestedDivisions.length > 1
          ? 'Global Brain'
          : input.extracted.suggestedDivisions[0] === 'Clipping Studio'
            ? 'Clipping Only'
            : 'Production Only',
      targetDivisions: input.extracted.suggestedDivisions,
      targetEngines: input.extracted.suggestedEngines,
      sensitivity: 'Public/Internal',
      status: 'awaiting_approval',
      version: 'v1.0-draft',
      labTestSummary: 'Pending Brain Training Laboratory baseline test.',
      createdAt: now,
    };

    this.state.submissions.unshift(submission);
    this.state.proposals.unshift(proposal);
    this.state.approvals.unshift({
      id: `apr-${crypto.randomUUID().slice(0, 6)}`,
      category: 'knowledge_promotion',
      title: `Review Brain Proposal: ${proposal.title}`,
      projectOrScope: `AIPOS Brain Centre · ${proposal.proposedScope}`,
      requestedBy: 'Brain Feeding Centre',
      requestedAt: now,
      riskSummary: input.extracted.promptInjectionDetected
        ? 'Prompt-injection pattern detected and quarantined in untrusted input; verify claims manually.'
        : 'Requires Owner/Curator verification of provenance before distribution.',
      estimatedFinancialImpactUsd: 0,
      status: 'pending',
      linkedEntityId: proposalId,
    });

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'BRAIN_FEED_SUBMITTED',
      `brain://proposals/${proposalId}`,
      input.extracted.promptInjectionDetected ? 'pending_gate' : 'allowed',
      `Ingested ${input.inputType} submission (${input.extractionProvider}); injectionScan=${submission.promptInjectionScan}.`
    );

    return { submission, proposal };
  }

  public decideProposal(
    proposalId: string,
    decision: ProposalStatus,
    note?: string
  ): KnowledgeProposal | null {
    const proposal = this.state.proposals.find((p) => p.id === proposalId);
    if (!proposal) return null;

    proposal.status = decision;
    if (note !== undefined) proposal.reviewerNote = note;

    if (decision === 'approved') {
      const existingIdx = this.state.knowledgeLibrary.findIndex((k) => k.id === `kn-${proposal.id}`);
      const item = {
        id: `kn-${proposal.id}`,
        title: proposal.title,
        category: proposal.category,
        changeType: proposal.changeType,
        version: proposal.version.replace('-draft', '').replace('-candidate', '') || 'v1.0',
        status: 'approved_active' as const,
        scope: proposal.proposedScope,
        targetDivisions: [...proposal.targetDivisions],
        targetEngines: [...proposal.targetEngines],
        sourceProvenance: proposal.sourceProvenance,
        confidence: proposal.extractedClaims[0]?.confidence ?? 85,
        approvedBy: actorName(),
        approvedAt: new Date().toISOString(),
        usageCount: 0,
      };
      if (existingIdx >= 0) {
        this.state.knowledgeLibrary[existingIdx] = item;
      } else {
        this.state.knowledgeLibrary.unshift(item);
      }
    } else if (decision === 'awaiting_approval') {
      // Undo support: remove promoted item if reverted back to awaiting_approval
      this.state.knowledgeLibrary = this.state.knowledgeLibrary.filter((k) => k.id !== `kn-${proposal.id}`);
    }

    const linkedApproval = this.state.approvals.find((a) => a.linkedEntityId === proposalId);
    if (linkedApproval) {
      linkedApproval.status =
        decision === 'approved' ? 'approved' : decision === 'awaiting_approval' ? 'pending' : 'rejected';
    }

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      `KNOWLEDGE_PROPOSAL_${decision.toUpperCase()}`,
      `brain://proposals/${proposalId}`,
      decision === 'awaiting_approval' ? 'undone' : 'allowed',
      `Proposal "${proposal.title}" set to ${decision}.${note ? ` Note: ${note}` : ''}`
    );

    return proposal;
  }

  public updateDistributionTargets(
    knowledgeOrProposalId: string,
    targetDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[],
    targetEngines: string[],
    scope: 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped',
    targetProjectIds?: string[]
  ) {
    const proposal = this.state.proposals.find((p) => p.id === knowledgeOrProposalId);
    if (proposal) {
      proposal.targetDivisions = targetDivisions;
      proposal.targetEngines = targetEngines;
      proposal.proposedScope = scope;
      if (targetProjectIds) proposal.targetProjectIds = targetProjectIds;
    }

    const libItem = this.state.knowledgeLibrary.find((k) => k.id === knowledgeOrProposalId);
    if (libItem) {
      libItem.targetDivisions = targetDivisions;
      libItem.targetEngines = targetEngines;
      libItem.scope = scope;
      if (targetProjectIds) libItem.targetProjectIds = targetProjectIds;
    }

    if (!proposal && !libItem) return null;

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'KNOWLEDGE_DISTRIBUTION_UPDATED',
      `brain://distribution/${knowledgeOrProposalId}`,
      'allowed',
      `Scoped distribution updated (${scope}) -> Divisions: [${targetDivisions.join(', ')}]; Engines: [${targetEngines.join(', ')}]${targetProjectIds?.length ? `; Projects: [${targetProjectIds.join(', ')}]` : ''}.`
    );

    return proposal || libItem;
  }

  public updateKnowledgeItemStatus(
    id: string,
    status: KnowledgeLibraryItem['status'],
    reason?: string
  ): KnowledgeLibraryItem | null {
    const item = this.state.knowledgeLibrary.find((k) => k.id === id);
    if (!item) return null;
    item.status = status;
    if (status === 'retired' || status === 'superseded') {
      item.retirementReason = reason || 'Retired via Brain Version Control.';
    } else {
      item.retirementReason = undefined;
    }

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      `KNOWLEDGE_VERSION_${status.toUpperCase()}`,
      `brain://library/${id}`,
      status === 'approved_active' ? 'undone' : 'allowed',
      `Knowledge item ${item.id} (${item.version}) marked ${status}.${reason ? ` Reason: ${reason}` : ''}`
    );

    return item;
  }

  public promoteDiscoveryFinding(findingId: string) {
    const finding = this.state.discoveryFindings.find((d) => d.id === findingId);
    if (!finding) return null;
    if (finding.linkedProposalId) {
      const existing = this.state.proposals.find((p) => p.id === finding.linkedProposalId);
      if (existing) return existing;
    }

    const proposalId = `prop-${crypto.randomUUID().slice(0, 6)}`;
    const now = new Date().toISOString();
    const proposal: KnowledgeProposal = {
      id: proposalId,
      submissionId: finding.id,
      title: finding.sourceTitle,
      changeType: 'Knowledge update',
      category: finding.divisionFocus,
      sourceTitle: finding.sourceTitle,
      sourceProvenance: `${finding.sourceUrl} (Discovery Intelligence ${now.slice(0, 10)})`,
      sourceDate: now.slice(0, 10),
      extractedClaims: [
        {
          id: `cl-${proposalId}-1`,
          claim: finding.summary,
          classification: 'hypothesis',
          provenanceRef: finding.sourceUrl,
          confidence: 78,
        },
      ],
      duplicateOrConflictCheck: {
        status: 'no_conflict',
        details: finding.verificationNote,
      },
      proposedScope:
        finding.divisionFocus === 'Clipping Studio'
          ? 'Clipping Only'
          : finding.divisionFocus === 'Production Studio'
            ? 'Production Only'
            : 'Global Brain',
      targetDivisions: [finding.divisionFocus],
      targetEngines:
        finding.divisionFocus === 'Clipping Studio'
          ? ['Clip Enhancement Engine', 'Universal Content Intelligence']
          : ['Subtitles & Localization Engine', 'Quality & Rights Gate'],
      sensitivity: 'Public/Internal',
      status: 'awaiting_approval',
      version: 'v1.0-discovery',
      labTestSummary: 'Staged from Discovery Intelligence; awaiting baseline verification.',
      createdAt: now,
    };

    finding.status = 'promoted_to_proposal';
    finding.linkedProposalId = proposalId;
    this.state.proposals.unshift(proposal);
    this.state.approvals.unshift({
      id: `apr-${crypto.randomUUID().slice(0, 6)}`,
      category: 'knowledge_promotion',
      title: `Review Discovery Proposal: ${proposal.title}`,
      projectOrScope: `AIPOS Brain Centre · ${proposal.proposedScope}`,
      requestedBy: 'Discovery Intelligence',
      requestedAt: now,
      riskSummary: 'Surfaced from approved public discovery feed; requires Owner gate before Brain promotion.',
      estimatedFinancialImpactUsd: 0,
      status: 'pending',
      linkedEntityId: proposalId,
    });

    this.logAudit(
      actorName(),
      'Researcher / Knowledge Curator',
      'DISCOVERY_PROMOTED_TO_PROPOSAL',
      `brain://proposals/${proposalId}`,
      'pending_gate',
      `Promoted discovery finding "${finding.sourceTitle}" to proposal ${proposalId} for human review.`
    );

    return proposal;
  }

  public createSkillPlan(input: {
    skillName: string;
    targetDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    targetEngines: string[];
    objective: string;
    evaluationMetrics: string[];
  }): SkillTeachingPlan {
    const plan: SkillTeachingPlan = {
      id: `skl-${crypto.randomUUID().slice(0, 6)}`,
      skillName: input.skillName,
      targetDivision: input.targetDivision,
      targetEngines: input.targetEngines,
      objective: input.objective,
      evaluationMetrics: input.evaluationMetrics,
      baselineComparison: 'Baseline benchmark queued in Brain Training Laboratory.',
      status: 'submitted_for_approval',
      createdAt: new Date().toISOString(),
    };
    this.state.skillPlans.unshift(plan);
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'SKILL_PLAN_CREATED',
      `brain://skills/${plan.id}`,
      'pending_gate',
      `Created structured skill teaching proposal "${plan.skillName}".`
    );
    return plan;
  }

  private isPublicationHeld(projectId: string): boolean {
    return this.state.rightsRecords.some((r) => r.projectId === projectId && (r.riskState === 'Red' || r.publicationHeld));
  }

  /** A new hold takes back earlier approvals, so nothing approved before it can still go out. */
  private withdrawExportApprovals(projectId: string) {
    for (const clip of this.state.clipCandidates) {
      if (clip.projectId !== projectId || clip.status !== 'approved') continue;
      clip.status = 'held_rights';
      const gate = this.approvalFor(clip.id);
      if (gate) gate.status = 'pending';
    }
    for (const trailer of this.state.trailerCuts) {
      if (trailer.projectId !== projectId || !['Approved', 'Exported', 'Delivered to Content Team'].includes(trailer.lifecycleState)) continue;
      trailer.lifecycleState = 'Rights Review';
      trailer.contentTeamHandoffReady = false;
    }
  }

  /** Why this clip may not be approved for export yet, or null when nothing is in the way. */
  public clipExportHold(candidateId: string): string | null {
    const candidate = this.state.clipCandidates.find((c) => c.id === candidateId);
    if (!candidate) return null;
    const held = candidate.rightsState === 'Red' || this.isPublicationHeld(candidate.projectId);
    return held ? 'This clip is on a rights hold. Clear it in Quality & Rights first.' : null;
  }

  public approvalFor(entityId: string): ApprovalInboxItem | undefined {
    return this.state.approvals.find((a) => a.linkedEntityId === entityId);
  }

  public approvalById(approvalId: string): ApprovalInboxItem | undefined {
    return this.state.approvals.find((a) => a.id === approvalId);
  }

  public decideClipCandidate(
    candidateId: string,
    status: ClipCandidateStatus,
    selectedHookId?: string,
    reviewerNote?: string
  ) {
    const candidate = this.state.clipCandidates.find((c) => c.id === candidateId);
    if (!candidate) return null;

    if (selectedHookId && candidate.hooks.some((h) => h.id === selectedHookId)) {
      candidate.selectedHookId = selectedHookId;
    }
    candidate.status = status;
    if (reviewerNote !== undefined) {
      candidate.reviewerNote = reviewerNote;
    }

    const linkedApproval = this.state.approvals.find((a) => a.linkedEntityId === candidateId);
    if (linkedApproval) {
      linkedApproval.status =
        status === 'approved' ? 'approved' : status === 'pending_review' ? 'pending' : 'rejected';
    }

    this.logAudit(
      actorName(),
      'Clipping Manager',
      `CLIP_CANDIDATE_${status.toUpperCase()}`,
      `iso://clip/${candidate.projectId}/${candidateId}`,
      status === 'pending_review' ? 'undone' : 'allowed',
      `Candidate "${candidate.title}" (${candidate.startTimecode}–${candidate.endTimecode}) updated to ${status}.`
    );

    return candidate;
  }

  public decideApproval(approvalId: string, decision: 'approved' | 'rejected' | 'pending'): ApprovalInboxItem | null {
    const item = this.state.approvals.find((a) => a.id === approvalId);
    if (!item) return null;
    const previous = item.status;
    item.status = decision;
    if (item.category === 'budget_threshold') this.applyBudgetDecision(item, previous);

    if (item.linkedEntityId && item.category === 'knowledge_promotion') {
      const prop = this.state.proposals.find((p) => p.id === item.linkedEntityId);
      if (prop) {
        this.decideProposal(
          prop.id,
          decision === 'approved' ? 'approved' : decision === 'rejected' ? 'rejected' : 'awaiting_approval'
        );
      }
    }

    if (item.linkedEntityId && item.category === 'external_publishing') {
      const cand = this.state.clipCandidates.find((c) => c.id === item.linkedEntityId);
      if (cand) {
        cand.status = decision === 'approved' ? 'approved' : decision === 'rejected' ? 'corrections_requested' : 'pending_review';
      }
    }

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      `APPROVAL_GATE_${decision.toUpperCase()}`,
      `gate://${approvalId}`,
      decision === 'pending' ? 'undone' : 'allowed',
      `${item.title} -> ${decision}.`
    );

    return item;
  }

  /** Reserves the approved money, raising the cap only by what does not fit, or takes it back; then updates the waiting task. */
  private applyBudgetDecision(item: ApprovalInboxItem, previous: ApprovalInboxItem['status']) {
    if (item.status === previous) return;
    const project = this.state.projects.find((p) => p.id === item.linkedEntityId);
    const amount = item.estimatedFinancialImpactUsd;
    if (project && item.status === 'approved') {
      const missing = project.spentUsd + project.reservedUsd + amount - project.budgetCapUsd;
      item.capRaisedUsd = Number(Math.max(0, missing).toFixed(2));
      project.budgetCapUsd = Number((project.budgetCapUsd + item.capRaisedUsd).toFixed(2));
      project.reservedUsd = Number((project.reservedUsd + amount).toFixed(2));
    } else if (project && previous === 'approved') {
      project.budgetCapUsd = Number((project.budgetCapUsd - (item.capRaisedUsd ?? 0)).toFixed(2));
      project.reservedUsd = Number((project.reservedUsd - amount).toFixed(2));
      item.capRaisedUsd = undefined;
    }
    const task = this.state.tasks.find((t) => t.id === item.linkedTaskId);
    if (!task || task.status === 'completed' || task.blocker === CANCELLED) return;
    if (item.status === 'approved') {
      const heldByRights = project?.rightsState === 'Red';
      task.status = heldByRights ? 'blocked' : 'running';
      task.blocker = heldByRights ? 'Held by a rights review.' : undefined;
    } else if (item.status === 'rejected') {
      task.status = 'failed';
      task.blocker = 'The additional budget was refused.';
    } else {
      task.status = 'awaiting_approval';
      task.blocker = OVER_BUDGET;
    }
    task.updatedAt = new Date().toISOString();
  }

  public toggleProviderApproval(providerId: string, enabled: boolean) {
    const provider = this.state.providers.find((p) => p.id === providerId);
    if (!provider) return null;
    provider.ownerApprovalEnabled = enabled;
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'PROVIDER_APPROVAL_TOGGLED',
      `provider://${providerId}`,
      'allowed',
      `Provider ${provider.name} owner approval set to ${enabled} (adapter remains ${provider.adapterMode}).`
    );
    return provider;
  }

  public addAnalyzedClipCandidate(input: {
    projectId: string;
    category: string;
    analysis: ClipAnalysisOutput;
    providerLabel: string;
  }): ClipCandidate | null {
    const project = this.state.projects.find((p) => p.id === input.projectId && p.division === 'clipping');
    if (!project) return null;

    const candId = `clip-cand-${crypto.randomUUID().slice(0, 6)}`;
    const b = input.analysis.scoreBreakdown;
    const composite = Math.round(
      b.attention * 0.15 +
        b.emotionalIntensity * 0.15 +
        b.curiositySuspense * 0.15 +
        b.shareability * 0.15 +
        b.relatability * 0.1 +
        b.entertainment * 0.1 +
        b.discussionPotential * 0.1 +
        b.standaloneStory * 0.1
    );

    const candidate: ClipCandidate = {
      id: candId,
      projectId: project.id,
      projectTitle: project.title,
      category: input.category,
      title: input.analysis.title,
      startTimecode: input.analysis.startTimecode,
      endTimecode: input.analysis.endTimecode,
      durationSec: Math.max(10, Math.min(180, input.analysis.durationSec || 45)),
      transcriptBefore: input.analysis.transcriptBefore,
      transcriptMoment: input.analysis.transcriptMoment,
      transcriptAfter: input.analysis.transcriptAfter,
      scoreModelVersion: input.providerLabel,
      estimatedViralScore: composite,
      scoreConfidence: input.analysis.scoreConfidence,
      scoreBreakdown: b,
      rationale: input.analysis.rationale,
      duplicateOverlapFlag: null,
      hooks: input.analysis.hooks.map((h, idx) => ({
        id: `hk-${candId}-${idx + 1}`,
        style: h.style,
        hookText: h.hookText,
        sourceTimecode: h.sourceTimecode,
        verbatimTrace: h.verbatimTrace,
        preservesContext: true,
      })),
      selectedHookId: `hk-${candId}-1`,
      reactions: [
        {
          id: `rx-${candId}-1`,
          sourceTimecode: input.analysis.startTimecode,
          type: 'participant_exchange',
          description: input.analysis.reactionSummary,
          authenticSource: true,
          labelledAsGenerated: false,
          rightsClearedForPiP: false,
        },
      ],
      platformProfiles: ['9:16 Shorts/Reels/TikTok', '16:9 YouTube', '1:1 Square', '4:5 Feed'],
      rightsState: 'Amber',
      rightsNotes: input.analysis.rightsGuidance,
      status: 'pending_review',
    };

    this.state.clipCandidates.unshift(candidate);
    project.candidateCount = (project.candidateCount ?? 0) + 1;

    this.logAudit(
      'Autonomous Clipping Agent',
      'AI Agent / Worker',
      'CLIP_CANDIDATE_EXTRACTED',
      `iso://clip/${project.id}/${candId}`,
      'pending_gate',
      `Extracted clip candidate "${candidate.title}" (${candidate.startTimecode}–${candidate.endTimecode}) via ${input.providerLabel}.`
    );

    return candidate;
  }

  public controlTask(
    taskId: string,
    action: 'pause' | 'resume' | 'retry' | 'cancel'
  ): { task?: WorkspaceSnapshot['tasks'][number]; error?: string } {
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) return { error: 'Task not found.' };
    if (action !== 'cancel') {
      const gate = this.state.approvals.find((a) => a.linkedTaskId === taskId);
      if (gate && gate.status !== 'approved') {
        return { error: 'This task needs its budget approved first, in Approvals.' };
      }
      const rightsState = this.state.projects.find((p) => p.id === task.projectId)?.rightsState;
      if (task.status === 'blocked' || rightsState === 'Red') {
        return { error: 'This task is held by a rights review. Clear it in Quality & Rights first.' };
      }
    }

    if (action === 'retry') {
      if (task.retries >= task.maxRetries) {
        task.status = 'failed';
        task.blocker = `Dead-lettered: bounded retry ceiling (${task.maxRetries}) reached to prevent runaway paid execution.`;
        task.updatedAt = new Date().toISOString();
        this.logAudit(
          'Task Orchestrator',
          'AI Agent / Worker',
          'TASK_RETRY_CEILING_HIT',
          `task://${taskId}`,
          'blocked',
          `Blocked retry on ${task.id} (${task.title}); maxRetries=${task.maxRetries} reached.`
        );
        return { error: `Retry ceiling (${task.maxRetries}) reached — moved to dead-letter isolation.` };
      }
      task.retries += 1;
      task.status = 'running';
      task.blocker = undefined;
    } else if (action === 'pause') {
      task.status = 'queued';
    } else if (action === 'resume') {
      task.status = 'running';
    } else if (action === 'cancel') {
      task.status = 'failed';
      task.blocker = CANCELLED;
    }

    task.updatedAt = new Date().toISOString();
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      `TASK_${action.toUpperCase()}`,
      `task://${taskId}`,
      'allowed',
      `Task "${task.title}" -> ${task.status} (retries ${task.retries}/${task.maxRetries}).`
    );
    return { task };
  }

  public decideRightsRecord(
    rightsId: string,
    riskState: RightsRiskState,
    publicationHeld: boolean,
    notes: string
  ) {
    const rec = this.state.rightsRecords.find((r) => r.id === rightsId);
    if (!rec) return null;
    rec.riskState = riskState;
    rec.publicationHeld = publicationHeld;
    rec.humanReviewRequired = riskState !== 'Green';
    if (notes.trim()) rec.notes = notes.trim();
    rec.reviewerName = actorName();
    rec.reviewedAt = new Date().toISOString();

    if (this.isPublicationHeld(rec.projectId)) this.withdrawExportApprovals(rec.projectId);

    const project = this.state.projects.find((p) => p.id === rec.projectId);
    if (project) {
      const projectRights = this.state.rightsRecords.filter((r) => r.projectId === project.id);
      if (projectRights.some((r) => r.riskState === 'Red')) {
        project.rightsState = 'Red';
      } else if (projectRights.some((r) => r.riskState === 'Amber')) {
        project.rightsState = 'Amber';
      } else {
        project.rightsState = 'Green';
        if (project.status === 'blocked') {
          project.status = 'running';
          project.blockedReason = undefined;
        }
        for (const task of this.state.tasks) {
          if (task.projectId !== project.id || task.status !== 'blocked') continue;
          task.status = 'queued';
          task.blocker = undefined;
        }
      }
    }

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      `RIGHTS_HUMAN_REVIEW_${riskState.toUpperCase()}`,
      `rights://${rightsId}`,
      publicationHeld ? 'blocked' : 'allowed',
      `Human rights decision on "${rec.assetOrClaim}": risk=${riskState}, publicationHeld=${publicationHeld}.`
    );

    return rec;
  }

  public toggleProjectAdPolicy(projectId: string, enabled: boolean) {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) return { error: 'Project not found.' };
    if (project.vertical === 'cartoon' && enabled) {
      return {
        error:
          'Blocked by Child-Safe Governance (KN-002): children’s cartoons enforce strict ad exclusions while preserving an ad-free master.',
      };
    }
    project.adInsertionEnabled = enabled;
    project.updatedAt = new Date().toISOString();
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'PROJECT_AD_POLICY_UPDATED',
      project.isolationNamespace,
      'allowed',
      `Smart advertising markers ${enabled ? 'enabled' : 'disabled'} for ${project.code} (ad-free master preserved).`
    );
    return { project };
  }

  public generateScriptPackage(input: {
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
    leadAgentTeam: string;
    output: ScriptGenerationOutput;
    providerId: AiScriptProviderId;
    providerLabel: string;
  }): ScriptPackage | null {
    const project = this.state.projects.find((p) => p.id === input.projectId);
    if (!project) return null;

    const pkgId = `scp-${crypto.randomUUID().slice(0, 6)}`;
    const versionNum =
      this.state.scriptPackages.filter((sp) => sp.projectId === project.id).length + 1;

    const draftPkg: ScriptPackage = {
      id: pkgId,
      projectId: project.id,
      projectTitle: project.title,
      vertical: input.vertical,
      title: input.title,
      genreOrStyle: input.genreOrStyle,
      format: input.format,
      tone: input.tone,
      targetLength: input.targetLength,
      lengthCategory: input.lengthCategory,
      durationSeconds: input.durationSeconds,
      flavoursApplied: input.flavoursApplied,
      version: `v1.${versionNum}`,
      leadAgentTeam: input.leadAgentTeam,
      logline: input.output.logline,
      treatmentSummary: input.output.treatmentSummary,
      ideaHooks: input.output.ideaHooks,
      alternateTitles: input.output.alternateTitles,
      beatSheet: input.output.beatSheet,
      scenes: input.output.scenes.map((sc, idx) => ({
        id: `scb-${pkgId}-${idx + 1}`,
        sceneHeading: sc.sceneHeading,
        visualOrDirectionCue: sc.visualOrDirectionCue,
        videoGenerationPrompt: sc.videoGenerationPrompt,
        voiceoverDirection: sc.voiceoverDirection,
        speakerOrCharacter: sc.speakerOrCharacter,
        dialogueOrNarration: sc.dialogueOrNarration,
        continuityOrFactNote: sc.continuityOrFactNote,
        contextTag: sc.contextTag,
      })),
      packagingDraft: input.output.packagingDraft,
      researchDossier: input.output.researchDossier,
      guardrailCompliance: input.output.guardrailCompliance,
      providerId: input.providerId,
      providerLabel: input.providerLabel,
      viralCheck: {
        evaluatedAt: new Date().toISOString(),
        overallReadinessScore: 0,
        confidence: 'Medium',
        verdictSummary: 'Click "Test Viral Potential" to score pacing, hooks, and get fine-tuning suggestions.',
        metrics: { hookPull: 0, retentionPacing: 0, emotionalPayoff: 0, shareability: 0, durationFit: 0, guardrailSafety: 0 },
        suggestions: [],
        approvalStatus: 'not_evaluated',
      },
      costEstimate: {
        estimatedAt: new Date().toISOString(),
        estimatorAgent: 'Costing & Budget Controller Agent',
        baseCostUsd: 0,
        appliedSavingsUsd: 0,
        finalEstimatedCostUsd: 0,
        projectBudgetCapUsd: project.budgetCapUsd,
        projectRemainingBudgetUsd: Math.max(0, Number((project.budgetCapUsd - project.spentUsd - project.reservedUsd).toFixed(2))),
        withinBudget: true,
        lineItems: [],
        savingSuggestions: [],
        costApprovalStatus: 'not_estimated',
      },
      directorTakeover: {
        takenOver: false,
        directorAgent: `Creative Director Agent (${input.vertical})`,
        currentStage: 'In Script Kitchen',
        assignedUnitSummary: 'Waiting for viral review + costing approval before Director takeover.',
        dispatchedTaskIds: [],
        nextActions: ['1. Test Viral Score & Suggestions', '2. Approve & Fine-Tune Script', '3. Run Costing & Saving Check', '4. Hand Over to Director'],
      },
      createdAt: new Date().toISOString(),
    };

    // Auto-run initial viral & cost checks so everything is rich & ready immediately!
    draftPkg.viralCheck = evaluateScriptViralPotential(draftPkg);
    draftPkg.costEstimate = buildCostEstimateForScript(draftPkg, project);

    this.state.scriptPackages.unshift(draftPkg);

    // Sync formatted scenes into the isolated project's Script / Transcript tab
    draftPkg.scenes.forEach((sc, idx) => {
      this.state.scripts.push({
        id: `scr-${pkgId}-${idx + 1}`,
        projectId: project.id,
        timecodeOrScene: sc.sceneHeading,
        speakerOrCharacter: sc.speakerOrCharacter,
        text: sc.dialogueOrNarration,
        contextTag: sc.contextTag,
        sourceVerified: input.vertical !== 'documentary' && input.vertical !== 'real-estate' && input.providerId !== 'custom',
      });
    });

    this.logAudit(
      input.leadAgentTeam,
      'AI Agent / Worker',
      'SCRIPT_PACKAGE_GENERATED',
      project.isolationNamespace,
      'allowed',
      `Generated ${input.vertical} script package "${draftPkg.title}" (${draftPkg.targetLength}, ${draftPkg.scenes.length} scenes) via ${input.providerLabel}.`
    );

    return draftPkg;
  }

  /** Adds a script a person wrote outside AIPOS, word for word. It still needs approval like any other. */
  public addWrittenScript(projectId: string, text: string): { scriptPackage: ScriptPackage } | Refusal {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project || project.vertical === 'universal-clipping') return { error: 'Choose a production project for this script.' };
    const script = readScriptText(text);
    if ('error' in script) return script;
    const scriptPackage = this.generateScriptPackage({
      projectId,
      vertical: project.vertical,
      title: script.title,
      genreOrStyle: project.genreOrCategory,
      format: project.format,
      tone: 'As written',
      targetLength: `About ${script.durationSeconds} seconds`,
      lengthCategory: script.durationSeconds <= 180 ? 'short' : script.durationSeconds <= 1200 ? 'medium' : 'long',
      durationSeconds: script.durationSeconds,
      flavoursApplied: [],
      leadAgentTeam: actorName(),
      output: script.output,
      providerId: 'custom',
      providerLabel: 'Written outside AIPOS',
    });
    return scriptPackage ? { scriptPackage } : { error: 'Project not found.' };
  }

  /** Makes a new version of a written script from its corrected text. Scenes keep their ids, so shots and takes stay with them. */
  public correctWrittenScript(scriptId: string, text: string): { scriptPackage: ScriptPackage } | Refusal {
    const current = this.state.scriptPackages.find((s) => s.id === scriptId);
    const project = this.state.projects.find((p) => p.id === current?.projectId);
    if (!current || !project) return { error: 'Script not found.' };
    if (current.providerId !== 'custom') return { error: 'Only a script written outside AIPOS can be corrected this way.' };
    const script = readScriptText(text);
    if ('error' in script) return script;
    const { scenes, ...output } = script.output;
    const sameScenes =
      scenes.length === current.scenes.length && scenes.every((s, i) => s.sceneHeading === current.scenes[i].sceneHeading);
    if (!sameScenes) return { error: 'Keep the same scenes, with the same names, in the same order. Otherwise add it as a new script.' };

    const [, major, minor] = current.version.match(/v(\d+)\.(\d+)/) ?? ['', '1', '0'];
    const draft: ScriptPackage = {
      ...current,
      ...output,
      title: script.title,
      targetLength: `About ${script.durationSeconds} seconds`,
      durationSeconds: script.durationSeconds,
      version: `v${major}.${Number(minor) + 1}`,
      scenes: scenes.map((s, i) => ({ ...current.scenes[i], ...s })),
    };
    const updated = { ...draft, viralCheck: evaluateScriptViralPotential(draft), costEstimate: buildCostEstimateForScript(draft, project) };
    this.state.scriptPackages = this.state.scriptPackages.map((s) => (s.id === scriptId ? updated : s));
    // The earlier version's lines stay in the project's transcript.
    const lines = updated.scenes.map((s) => ({
      id: `scr-${crypto.randomUUID()}`,
      projectId: project.id,
      timecodeOrScene: `${s.sceneHeading} [${updated.version}]`,
      speakerOrCharacter: s.speakerOrCharacter,
      text: s.dialogueOrNarration,
      contextTag: s.contextTag,
      sourceVerified: false,
    }));
    this.state.scripts = [...lines, ...this.state.scripts];
    this.auditShot(project.id, 'SCRIPT_CORRECTED', `Corrected "${updated.title}": ${current.version} is now ${updated.version} and needs approval.`);
    return { scriptPackage: updated };
  }

  public evaluateScriptPackage(scriptId: string): ScriptPackage | null {
    const idx = this.state.scriptPackages.findIndex((s) => s.id === scriptId);
    if (idx === -1) return null;
    const pkg = this.state.scriptPackages[idx];
    const nextViral = evaluateScriptViralPotential(pkg);
    pkg.viralCheck = nextViral;
    this.logAudit(
      'Viral & Retention Diagnostic Engine',
      'AI Agent / Worker',
      'SCRIPT_VIRAL_EVALUATED',
      `script://${scriptId}`,
      'pending_gate',
      `Evaluated "${pkg.title}" -> ${nextViral.overallReadinessScore}/100 readiness; ${nextViral.suggestions.length} fine-tune suggestions awaiting Owner approval.`
    );
    return pkg;
  }

  public fineTuneScriptPackage(input: {
    scriptId: string;
    acceptedSuggestionIds: string[];
    customNote: string;
    approveAsIs: boolean;
  }): ScriptPackage | null {
    const idx = this.state.scriptPackages.findIndex((s) => s.id === input.scriptId);
    if (idx === -1) return null;
    const current = this.state.scriptPackages[idx];
    if (current.viralCheck.suggestions.length === 0) {
      current.viralCheck = evaluateScriptViralPotential(current);
    }
    const updated = applyFineTuneToScriptPackage(
      current,
      input.acceptedSuggestionIds,
      input.customNote,
      input.approveAsIs
    );
    const project = this.state.projects.find((p) => p.id === updated.projectId);
    if (project) {
      const appliedIds = updated.costEstimate.savingSuggestions.filter((s) => s.applied).map((s) => s.id);
      updated.costEstimate = buildCostEstimateForScript(updated, project, appliedIds);
      // Sync fine-tuned lines to project scripts
      updated.scenes.forEach((sc, i) => {
        this.state.scripts.unshift({
          id: `scr-ft-${updated.id}-${i + 1}-${crypto.randomUUID().slice(0, 4)}`,
          projectId: project.id,
          timecodeOrScene: `${sc.sceneHeading} [${updated.version}]`,
          speakerOrCharacter: sc.speakerOrCharacter,
          text: sc.dialogueOrNarration,
          contextTag: sc.contextTag,
          sourceVerified: updated.vertical !== 'documentary' && updated.vertical !== 'real-estate',
        });
      });
    }
    this.state.scriptPackages[idx] = updated;
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      input.approveAsIs ? 'SCRIPT_APPROVED_AS_IS' : 'SCRIPT_APPROVED_AND_FINETUNED',
      `script://${updated.id}`,
      'allowed',
      `${input.approveAsIs ? 'Approved script as-is' : `Approved ${input.acceptedSuggestionIds.length} suggestion(s) & auto fine-tuned`} "${updated.title}" -> ${updated.version} (score ${updated.viralCheck.overallReadinessScore}/100).`
    );
    return updated;
  }

  public estimateScriptCost(scriptId: string): ScriptPackage | null {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return null;
    const project = this.state.projects.find((p) => p.id === pkg.projectId);
    if (!project) return null;
    const appliedIds = pkg.costEstimate.savingSuggestions.filter((s) => s.applied).map((s) => s.id);
    pkg.costEstimate = buildCostEstimateForScript(pkg, project, appliedIds);
    this.logAudit(
      'Costing & Budget Controller Agent',
      'AI Agent / Worker',
      'SCRIPT_COST_ESTIMATED',
      project.isolationNamespace,
      pkg.costEstimate.withinBudget ? 'allowed' : 'pending_gate',
      `Costed "${pkg.title}" (${pkg.targetLength}): $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} est. vs $${pkg.costEstimate.projectRemainingBudgetUsd.toFixed(2)} remaining cap.`
    );
    return pkg;
  }

  public toggleScriptCostSaving(scriptId: string, savingId: string): ScriptPackage | null {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return null;
    const project = this.state.projects.find((p) => p.id === pkg.projectId);
    if (!project) return null;

    const currentIds = new Set(
      pkg.costEstimate.savingSuggestions.filter((s) => s.applied).map((s) => s.id)
    );
    if (currentIds.has(savingId)) currentIds.delete(savingId);
    else currentIds.add(savingId);

    pkg.costEstimate = buildCostEstimateForScript(pkg, project, Array.from(currentIds));
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'SCRIPT_COST_SAVING_TOGGLED',
      project.isolationNamespace,
      'allowed',
      `Updated cost-reduction strategy on "${pkg.title}" -> New estimate $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} (Saved $${pkg.costEstimate.appliedSavingsUsd.toFixed(2)}).`
    );
    return pkg;
  }

  public triggerDirectorTakeover(scriptId: string): { scriptPackage?: ScriptPackage; error?: string; alreadyTakenOver?: boolean } {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return { error: 'Script package not found.' };
    const project = this.state.projects.find((p) => p.id === pkg.projectId);
    if (!project) return { error: 'Linked isolated project not found.' };
    if (pkg.directorTakeover.takenOver) {
      return { error: 'The Director has already taken over this script.', alreadyTakenOver: true };
    }

    if (pkg.viralCheck.approvalStatus === 'not_evaluated') {
      pkg.viralCheck = evaluateScriptViralPotential(pkg);
    }
    // Always costed again: other scripts may have used the project's money since the last estimate.
    const appliedIds = pkg.costEstimate.savingSuggestions.filter((s) => s.applied).map((s) => s.id);
    pkg.costEstimate = buildCostEstimateForScript(pkg, project, appliedIds);

    pkg.viralCheck.approvalStatus =
      pkg.viralCheck.approvalStatus === 'approved_finetuned' ? 'approved_finetuned' : 'approved_as_is';
    pkg.costEstimate.costApprovalStatus = 'approved_for_director';

    const now = new Date().toISOString();
    const storyboardTaskId = `tsk-${crypto.randomUUID().slice(0, 6)}`;
    const voiceTaskId = `tsk-${crypto.randomUUID().slice(0, 6)}`;

    const withinBudget = pkg.costEstimate.withinBudget;
    const reserveAmount = Number(Math.min(pkg.costEstimate.finalEstimatedCostUsd, pkg.costEstimate.projectRemainingBudgetUsd).toFixed(2));
    if (withinBudget && reserveAmount > 0) {
      project.reservedUsd = Number((project.reservedUsd + reserveAmount).toFixed(2));
    }

    project.currentStage = 'Storyboard / Shot Plan';
    project.progressPct = Math.max(project.progressPct, 35);
    project.activeTasksCount += 2;
    project.updatedAt = now;

    this.state.tasks.unshift(
      {
        id: storyboardTaskId,
        projectId: project.id,
        projectTitle: project.title,
        division: 'production',
        title: `Director Shot Plan & Storyboard (${pkg.title})`,
        engine: 'Autonomous Direction & Cinematography Engine',
        providerId: 'prov-flow',
        status: withinBudget ? 'running' : 'awaiting_approval',
        priority: 'high',
        retries: 0,
        maxRetries: 2,
        idempotencyKey: `idem-dir-sb-${pkg.id}`,
        estimatedCostUsd: pkg.costEstimate.finalEstimatedCostUsd,
        assignee: 'Creative Director Agent (AI)',
        updatedAt: now,
        blocker: withinBudget ? undefined : OVER_BUDGET,
      },
      {
        id: voiceTaskId,
        projectId: project.id,
        projectTitle: project.title,
        division: 'production',
        title: `Voiceover Cues & Multilingual Subtitles (${pkg.title})`,
        engine: 'Sound & Subtitles Engine',
        providerId: 'prov-fish',
        status: 'queued',
        priority: 'normal',
        retries: 0,
        maxRetries: 2,
        idempotencyKey: `idem-dir-vo-${pkg.id}`,
        estimatedCostUsd: 0,
        assignee: 'Voice Director Agent (AI)',
        updatedAt: now,
      }
    );

    if (!withinBudget) {
      this.state.approvals.unshift({
        id: `apr-${crypto.randomUUID().slice(0, 6)}`,
        category: 'budget_threshold',
        title: `Approve Additional Budget for "${pkg.title}"`,
        projectOrScope: `${project.code} · ${project.title}`,
        requestedBy: 'Costing & Director Takeover',
        requestedAt: now,
        riskSummary: `Estimated cost $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} exceeds remaining cap $${pkg.costEstimate.projectRemainingBudgetUsd.toFixed(2)}.`,
        estimatedFinancialImpactUsd: pkg.costEstimate.finalEstimatedCostUsd,
        status: 'pending',
        linkedEntityId: project.id,
        linkedTaskId: storyboardTaskId,
      });
    }

    pkg.directorTakeover = {
      takenOver: true,
      takenOverAt: now,
      directorAgent: `Creative Director Agent (${pkg.vertical})`,
      currentStage: withinBudget ? 'Director Active — Storyboard & Shot Plan Running' : 'Director Queued — Budget Gate Pending',
      assignedUnitSummary: `Took over ${pkg.scenes.length} approved scenes (${pkg.targetLength}) at $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} est.`,
      dispatchedTaskIds: [storyboardTaskId, voiceTaskId],
      nextActions: [
        'Inspect Storyboard & Shot Plan tasks in Project Workspace',
        'Review Character / Speaker continuity sheets & voice consent',
        'Verify Subtitles <= 17 CPS & Final QC / Rights Gate before Release',
      ],
    };

    this.state.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 6)}`,
      severity: withinBudget ? 'info' : 'warning',
      title: `Director Took Over: ${pkg.title}`,
      detail: `Script approved (${pkg.version}) at $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} est. Storyboard & Voice queues launched in ${project.code}.`,
      timestamp: now,
      read: false,
      targetScreen: 'team-tasks',
    });

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'DIRECTOR_TAKEOVER_EXECUTED',
      project.isolationNamespace,
      withinBudget ? 'allowed' : 'pending_gate',
      `Approved script "${pkg.title}" (${pkg.version}) + cost $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)}; Director launched tasks [${storyboardTaskId}, ${voiceTaskId}].`
    );

    return { scriptPackage: pkg };
  }

  public appendManualScriptScene(input: {
    projectId: string;
    sceneHeading: string;
    speakerOrCharacter: string;
    dialogueOrNarration: string;
    visualOrDirectionCue: string;
    videoGenerationPrompt: string;
    contextTag: 'dialogue' | 'narration' | 'evidence_quote';
  }) {
    const project = this.state.projects.find((p) => p.id === input.projectId);
    if (!project) return null;

    const lineId = `scr-${crypto.randomUUID().slice(0, 6)}`;
    const line = {
      id: lineId,
      projectId: project.id,
      timecodeOrScene: input.sceneHeading,
      speakerOrCharacter: input.speakerOrCharacter,
      text: input.dialogueOrNarration,
      contextTag: input.contextTag,
      sourceVerified: input.contextTag === 'evidence_quote' ? false : undefined,
    };
    this.state.scripts.push(line);

    const existingPkg = this.state.scriptPackages.find((sp) => sp.projectId === project.id);
    if (existingPkg) {
      existingPkg.scenes.push({
        id: `scb-${lineId}`,
        sceneHeading: input.sceneHeading,
        visualOrDirectionCue: input.visualOrDirectionCue || 'Director staging cue.',
        videoGenerationPrompt:
          input.videoGenerationPrompt ||
          `${project.genreOrCategory} scene: ${input.sceneHeading}. ${input.visualOrDirectionCue}`,
        voiceoverDirection: 'AI voice performance cue.',
        speakerOrCharacter: input.speakerOrCharacter,
        dialogueOrNarration: input.dialogueOrNarration,
        continuityOrFactNote: 'Added manually in Script Production Engine.',
        contextTag: input.contextTag,
      });
    }

    this.logAudit(
      actorName(),
      'Editor / Creative Team',
      'SCRIPT_SCENE_APPENDED',
      project.isolationNamespace,
      'allowed',
      `Appended scene "${input.sceneHeading}" to isolated project ${project.code}.`
    );

    return line;
  }

  public markNotificationRead(id: string) {
    const n = this.state.notifications.find((item) => item.id === id);
    if (n) n.read = true;
    return n ?? null;
  }

  public toggleTrailerMoment(trailerId: string, momentId: string): TrailerCutPackage | null {
    const trailer = this.state.trailerCuts.find((t) => t.id === trailerId);
    if (!trailer) return null;
    const moment = trailer.moments.find((m) => m.id === momentId);
    if (!moment) return null;

    if (!moment.includedInCut) {
      if (trailer.spoilerCeiling === 'Teaser Safe (Act 1 Only)' && (moment.spoilerRisk === 'Moderate (Act 2)' || moment.spoilerRisk === 'High (Protected Twist)')) {
        return trailer;
      }
      if (trailer.spoilerCeiling === 'Main Trailer Ceiling (Mid-Act 2)' && moment.spoilerRisk === 'High (Protected Twist)') {
        return trailer;
      }
    }

    moment.includedInCut = !moment.includedInCut;
    trailer.updatedAt = new Date().toISOString();

    this.logAudit(
      'Editor / Creative Team',
      'Editor / Creative Team',
      'TRAILER_MOMENT_TOGGLED',
      `trailer://${trailer.id}`,
      'allowed',
      `${moment.includedInCut ? 'Included' : 'Removed'} verified moment "${moment.sourceSceneRef}" (${moment.sourceTimecode}) in ${trailer.title}.`
    );

    return trailer;
  }

  public setTrailerSpoilerCeiling(
    trailerId: string,
    ceiling: TrailerSpoilerCeiling
  ): TrailerCutPackage | null {
    const trailer = this.state.trailerCuts.find((t) => t.id === trailerId);
    if (!trailer) return null;

    trailer.spoilerCeiling = ceiling;
    trailer.moments.forEach((m) => {
      if (ceiling === 'Teaser Safe (Act 1 Only)' && (m.spoilerRisk === 'Moderate (Act 2)' || m.spoilerRisk === 'High (Protected Twist)')) {
        m.includedInCut = false;
      } else if (ceiling === 'Main Trailer Ceiling (Mid-Act 2)' && m.spoilerRisk === 'High (Protected Twist)') {
        m.includedInCut = false;
      }
    });
    trailer.updatedAt = new Date().toISOString();

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'TRAILER_SPOILER_CEILING_UPDATED',
      `trailer://${trailer.id}`,
      'allowed',
      `Spoiler ceiling on "${trailer.title}" set to "${ceiling}". Protected moments filtered automatically.`
    );

    return trailer;
  }

  public advanceTrailerLifecycle(
    trailerId: string,
    nextState: TrailerLifecycleState,
    verifiedPlatformConfirmation?: boolean
  ): { trailer?: TrailerCutPackage; error?: string } {
    const trailer = this.state.trailerCuts.find((t) => t.id === trailerId);
    if (!trailer) return { error: 'Trailer package not found.' };

    const gatedStates: TrailerLifecycleState[] = ['Approved', 'Exported', 'Delivered to Content Team', 'Published'];
    if (gatedStates.includes(nextState)) {
      if (this.isPublicationHeld(trailer.projectId)) {
        return { error: 'This project is on a rights hold. Clear it in Quality & Rights first.' };
      }
      if (trailer.rightsState === 'Red' || trailer.moments.some((m) => m.includedInCut && m.rightsStatus === 'Red')) {
        return { error: 'Cannot approve or deliver trailer while any included moment or master audio carries a Red rights hold.' };
      }
      if (trailer.moments.some((m) => m.includedInCut && m.rightsStatus === 'Amber') && nextState !== 'Awaiting Approval') {
        return { error: 'Included Amber rights-pending moment must be cleared or deselected before Owner sign-off and content-team delivery.' };
      }
    }

    if (nextState === 'Published' && !verifiedPlatformConfirmation) {
      return { error: 'Published state requires verified external platform confirmation after the release package is made.' };
    }

    trailer.lifecycleState = nextState;
    if (nextState === 'Approved' || nextState === 'Exported' || nextState === 'Delivered to Content Team' || nextState === 'Published') {
      trailer.approvedBy = actorName();
      trailer.contentTeamHandoffReady = nextState === 'Delivered to Content Team' || nextState === 'Exported' || nextState === 'Published';
    } else {
      trailer.contentTeamHandoffReady = false;
    }
    trailer.updatedAt = new Date().toISOString();

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'TRAILER_LIFECYCLE_UPDATED',
      `trailer://${trailer.id}`,
      'allowed',
      `Trailer "${trailer.title}" transitioned to "${nextState}".${trailer.contentTeamHandoffReady ? ' Release package prepared (ad-free master preserved).' : ''}`
    );

    return { trailer };
  }

  public updateCampaignItem(
    campaignId: string,
    updates: {
      status?: CampaignItem['status'];
      approvalStatus?: CampaignItem['approvalStatus'];
      plannedDate?: string;
    }
  ): { item?: CampaignItem; error?: string } {
    const item = this.state.campaignItems.find((c) => c.id === campaignId);
    if (!item) return { error: 'Campaign item not found.' };

    const goesForward =
      updates.approvalStatus === 'approved' ||
      updates.status === 'ready_for_content_team' ||
      updates.status === 'delivered_to_content_team';
    if (goesForward && item.missingAssetsAlert) {
      return { error: 'This item cannot be approved or delivered while its required assets are missing.' };
    }

    if (updates.approvalStatus) item.approvalStatus = updates.approvalStatus;
    if (updates.status) item.status = updates.status;
    if (updates.plannedDate) item.plannedDate = updates.plannedDate;

    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'CAMPAIGN_ITEM_UPDATED',
      `campaign://${item.id}`,
      'allowed',
      `Updated campaign stage "${item.stage}" (${item.title}) -> status=${item.status}, approval=${item.approvalStatus}.`
    );

    return { item };
  }

  public createFacelessChannel(input: {
    name: string;
    niche: string;
    audience: string;
    language: string;
    brandVoice: string;
    narratorVoice: string;
    cadence: string;
  }): FacelessChannelProfile {
    const channel: FacelessChannelProfile = {
      id: `fch-${crypto.randomUUID().slice(0, 6)}`,
      name: input.name,
      niche: input.niche,
      audience: input.audience,
      language: input.language,
      brandVoice: input.brandVoice,
      visualIdentity: 'Slate editorial palette + verified visual cards',
      narratorVoice: input.narratorVoice,
      contentPillars: [input.niche],
      cadence: input.cadence,
      approvalRule: 'Evidence check + Owner QC gate before Publishing Package.',
    };
    this.state.facelessChannels.unshift(channel);
    this.logAudit(
      actorName(),
      'Owner / Super Admin',
      'FACELESS_CHANNEL_CREATED',
      `faceless://channel/${channel.id}`,
      'allowed',
      `Created Faceless channel profile "${channel.name}" (${channel.niche}).`
    );
    return channel;
  }

  public createFacelessTopic(input: {
    channelId: string;
    projectId: string;
    title: string;
    sourceEvidenceRef: string;
    nativeFormats: FacelessTopicItem['nativeFormats'];
  }): FacelessTopicItem | null {
    const channel = this.state.facelessChannels.find((c) => c.id === input.channelId);
    if (!channel) return null;
    const topic: FacelessTopicItem = {
      id: `ftop-${crypto.randomUUID().slice(0, 6)}`,
      channelId: channel.id,
      channelName: channel.name,
      projectId: input.projectId || 'proj-faceless-01',
      title: input.title,
      sourceEvidenceRef: input.sourceEvidenceRef,
      relevanceScore: 88,
      originalityScore: 86,
      audienceFitScore: 90,
      evidenceScore: 87,
      channelFitScore: 91,
      currentStep: 'Topic',
      nativeFormats: input.nativeFormats.length ? input.nativeFormats : ['YouTube Long-Form 16:9', 'YouTube Shorts 9:16'],
      authorisedMetricsNote: 'Pre-production diagnostic estimate only — no virality guarantee (DEMO).',
      updatedAt: new Date().toISOString(),
    };
    this.state.facelessTopics.unshift(topic);
    this.logAudit(
      'Faceless Content Factory',
      'Editor / Creative Team',
      'FACELESS_TOPIC_ADDED',
      `faceless://topic/${topic.id}`,
      'allowed',
      `Queued topic "${topic.title}" under channel "${channel.name}".`
    );
    return topic;
  }

  public advanceFacelessTopicStep(topicId: string, nextStep?: FacelessWorkflowStep): FacelessTopicItem | null {
    const steps: FacelessWorkflowStep[] = [
      'Topic',
      'Research',
      'Script',
      'Voice',
      'Visuals',
      'Video',
      'Edit',
      'Final-Audio Transcription',
      'Captions / Localisation',
      'QC',
      'Thumbnail',
      'SEO Metadata',
      'Approval',
      'Publishing Package',
    ];
    const topic = this.state.facelessTopics.find((t) => t.id === topicId);
    if (!topic) return null;

    if (nextStep && steps.includes(nextStep)) {
      topic.currentStep = nextStep;
    } else {
      const idx = steps.indexOf(topic.currentStep);
      topic.currentStep = steps[Math.min(steps.length - 1, idx + 1)];
    }
    topic.updatedAt = new Date().toISOString();

    this.logAudit(
      'Faceless Content Factory',
      'Editor / Creative Team',
      'FACELESS_WORKFLOW_ADVANCED',
      `faceless://topic/${topic.id}`,
      'allowed',
      `Advanced "${topic.title}" to step "${topic.currentStep}".`
    );
    return topic;
  }

  public addDocumentarySource(
    projectId: string,
    input: {
      claimText: string;
      classification: DocumentarySourceRecord['classification'];
      publisher: string;
      sourceUrlOrFileId: string;
      publicationOrAccessDate: string;
      reliability: DocumentarySourceRecord['reliability'];
      conflictingEvidenceNote?: string;
    }
  ): DocumentarySourceRecord | null {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) return null;

    const record: DocumentarySourceRecord = {
      id: `dsrc-${crypto.randomUUID().slice(0, 6)}`,
      projectId: project.id,
      projectTitle: project.title,
      claimText: input.claimText,
      classification: input.classification,
      publisher: input.publisher,
      sourceUrlOrFileId: input.sourceUrlOrFileId,
      publicationOrAccessDate: input.publicationOrAccessDate || new Date().toISOString().slice(0, 10),
      reliability: input.reliability,
      verificationState:
        input.classification === 'Verified Fact' && input.reliability === 'Primary / Official'
          ? 'Verified'
          : input.conflictingEvidenceNote
            ? 'Conflicting Evidence'
            : 'Needs Human Review',
      conflictingEvidenceNote: input.conflictingEvidenceNote || undefined,
    };

    this.state.documentarySources.unshift(record);
    this.logAudit(
      actorName(),
      'Researcher / Knowledge Curator',
      'DOCUMENTARY_SOURCE_ADDED',
      project.isolationNamespace,
      'allowed',
      `Added ${record.classification} source record for ${project.code}: "${record.claimText.slice(0, 72)}".`
    );

    return record;
  }

  /** Records an uploaded file. Same name in the same project becomes the next version; nothing is replaced. */
  public addUploadedAsset(
    projectId: string,
    input: { name: string; type: AssetRecord['type']; format: string; uploadedBy: string; file: StoredFile }
  ): AssetRecord | null {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) return null;

    const sameName = this.state.assets.filter(
      (a) => a.projectId === project.id && a.sha256 && a.name.toLowerCase() === input.name.toLowerCase()
    );
    const asset: AssetRecord = {
      id: `ast-${crypto.randomUUID()}`,
      projectId: project.id,
      name: input.name,
      type: input.type,
      version: `v${sameName.length + 1}`,
      immutableOriginal: true,
      storageKey: input.file.key,
      format: input.format,
      durationOrSize:
        input.file.sizeBytes < 1024
          ? `${input.file.sizeBytes} bytes`
          : input.file.sizeBytes < 1024 * 1024
            ? `${(input.file.sizeBytes / 1024).toFixed(1)} KB`
            : `${(input.file.sizeBytes / (1024 * 1024)).toFixed(1)} MB`,
      provenanceLabel: `Uploaded by ${input.uploadedBy} · rights not reviewed`,
      isSyntheticOrProposed: false,
      createdAt: new Date().toISOString(),
      sizeBytes: input.file.sizeBytes,
      sha256: input.file.sha256,
    };
    this.state.assets.unshift(asset);
    this.logAudit(
      input.uploadedBy,
      'Unknown',
      'ASSET_UPLOADED',
      project.isolationNamespace,
      'allowed',
      `Uploaded "${asset.name}" ${asset.version} (${asset.durationOrSize}, sha256 ${input.file.sha256.slice(0, 12)}) to ${project.code}.`
    );
    return asset;
  }

  /** Prepares a shot for each scene of an approved script that has none, and gives older shots the script's current lines. */
  public prepareShots(scriptId: string, aspectRatio: ShotRecord['aspectRatio'] = '16:9'): { added: number; updated: number } | Refusal {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return { error: 'Script not found.' };
    if (!isScriptApproved(pkg)) return { error: 'Approve this script in the Script Production Engine first.' };
    const added = shotsForScript(pkg, this.state.shots, this.state.characters, aspectRatio);
    const updated = shotsToUpdate(pkg, this.state.shots);
    if (added.length + updated.length === 0) return { error: 'Every scene of this script already has a shot.' };
    this.state.shots = [...this.state.shots.map((s) => updated.find((u) => u.id === s.id) ?? s), ...added];
    this.auditShot(pkg.projectId, 'SHOTS_PREPARED', `Prepared ${added.length} and updated ${updated.length} shots from "${pkg.title}" (${pkg.version}).`);
    return { added: added.length, updated: updated.length };
  }

  public updateShotPlan(shotId: string, plan: Pick<ShotRecord, 'prompt' | 'durationSec' | 'aspectRatio'>) {
    return this.changeShot(shotId, 'SHOT_PLAN_CHANGED', 'Changed the prompt or format', (shot) => withShotPlan(shot, plan));
  }

  public addShotTake(shotId: string, input: { assetId: string; tool: VideoTool; creditsUsed?: number }) {
    const asset = this.state.assets.find((a) => a.id === input.assetId);
    const result = this.changeShot(shotId, 'TAKE_ADDED', `Added a take made with ${input.tool}`, (shot) =>
      withNewTake(shot, this.state.shots, asset, { ...input, addedBy: actorName() })
    );
    if ('error' in result) return result;
    // The file itself never changes; only what is known about where it came from.
    const provenanceLabel = `AI video made with ${input.tool} · uploaded by ${actorName()} · rights not reviewed`;
    this.state.assets = this.state.assets.map((a) =>
      a.id === input.assetId ? { ...a, isSyntheticOrProposed: true, provenanceLabel } : a
    );
    return result;
  }

  public reviewShotTake(shotId: string, takeId: string, review: TakeReview) {
    const holder = review.decision !== 'approved' && takeHeldByApprovedCut(this.state.episodes, takeId);
    if (holder) return { error: `Cut ${holder.number} of the episode is approved and was made from this take. Withdraw that approval first.` };
    const action = { approved: 'TAKE_APPROVED', rejected: 'TAKE_REJECTED', candidate: 'TAKE_REVIEW_WITHDRAWN' }[review.decision];
    const number = this.state.shots.find((s) => s.id === shotId)?.takes.find((t) => t.id === takeId)?.number;
    return this.changeShot(shotId, action, `Reviewed take ${number}: ${review.decision}`, (shot) =>
      withTakeReview(shot, takeId, { ...review, reviewedBy: actorName() })
    );
  }

  private changeShot(
    shotId: string,
    action: string,
    detail: string,
    change: (shot: ShotRecord) => ShotRecord | Refusal
  ): { shot: ShotRecord } | Refusal {
    const current = this.state.shots.find((s) => s.id === shotId);
    if (!current) return { error: 'Shot not found.' };
    const next = change(current);
    if ('error' in next) return next;
    this.state.shots = this.state.shots.map((s) => (s.id === shotId ? next : s));
    this.auditShot(next.projectId, action, `${detail} (shot ${next.number}, ${next.sceneHeading}).`);
    return { shot: next };
  }

  public addVoiceTrack(scriptId: string, input: { assetId: string; tool: VoiceTool }) {
    const asset = this.state.assets.find((a) => a.id === input.assetId);
    const result = this.changeEpisode(scriptId, 'VOICE_TRACK_ADDED', `Added a voice track made with ${input.tool}`, (episode) =>
      withVoiceTrack(episode, this.state, asset, { ...input, addedBy: actorName() })
    );
    if ('error' in result) return result;
    const madeByAi = input.tool !== 'Own recording';
    this.labelAsset(input.assetId, madeByAi, `Voice track made with ${input.tool} · uploaded by ${actorName()} · rights not reviewed`);
    return result;
  }

  public setVoiceTrackUse(episodeId: string, trackId: string, inUse: boolean) {
    const episode = this.state.episodes.find((e) => e.id === episodeId);
    if (!episode) return { error: 'Episode not found.' };
    const action = inUse ? 'VOICE_TRACK_USED_AGAIN' : 'VOICE_TRACK_SET_ASIDE';
    return this.changeEpisode(episode.scriptPackageId, action, inUse ? 'Brought back a voice track' : 'Set a voice track aside', (e) =>
      withVoiceTrackUse(e, trackId, inUse)
    );
  }

  public addEpisodeCut(scriptId: string, input: { assetId: string; tool: EditTool }) {
    const asset = this.state.assets.find((a) => a.id === input.assetId);
    const result = this.changeEpisode(scriptId, 'EPISODE_CUT_ADDED', `Added a cut edited in ${input.tool}`, (episode) =>
      withNewCut(episode, this.state, asset, { ...input, addedBy: actorName() })
    );
    if ('error' in result) return result;
    this.labelAsset(input.assetId, true, `Episode cut edited in ${input.tool} from approved AI takes · uploaded by ${actorName()} · rights not reviewed`);
    return result;
  }

  public reviewEpisodeCut(episodeId: string, cutId: string, review: TakeReview) {
    const episode = this.state.episodes.find((e) => e.id === episodeId);
    if (!episode) return { error: 'Episode not found.' };
    const action = { approved: 'EPISODE_CUT_APPROVED', rejected: 'EPISODE_CUT_REJECTED', candidate: 'EPISODE_CUT_REVIEW_WITHDRAWN' }[review.decision];
    const number = episode.cuts.find((c) => c.id === cutId)?.number;
    const result = this.changeEpisode(episode.scriptPackageId, action, `Reviewed cut ${number}: ${review.decision}`, (e) =>
      withCutReview(e, cutId, this.state.shots, { ...review, reviewedBy: actorName() })
    );
    if (!('error' in result) && review.decision === 'approved') this.openExportRightsReview(result.episode, cutId);
    return result;
  }

  /** An approved export needs a person's rights review before release. Opened once per file, never removed. */
  private openExportRightsReview(episode: EpisodeRecord, cutId: string) {
    const cut = episode.cuts.find((c) => c.id === cutId);
    if (!cut || this.state.rightsRecords.some((r) => r.assetId === cut.assetId)) return;
    const project = this.state.projects.find((p) => p.id === episode.projectId);
    const pkg = this.state.scriptPackages.find((s) => s.id === episode.scriptPackageId);
    const file = this.state.assets.find((a) => a.id === cut.assetId)?.name ?? cut.assetId;
    const takes = this.state.shots.flatMap((s) => s.takes).filter((t) => cut.shotTakeIds.includes(t.id));
    const voices = episode.voiceTracks.filter((v) => cut.voiceTrackIds?.includes(v.id) ?? true);
    const madeWith = [
      `video: ${[...new Set(takes.map((t) => t.tool))].join(', ') || 'none'}`,
      `voice: ${[...new Set(voices.map((v) => v.tool))].join(', ') || 'none'}`,
      `edited in ${cut.tool}`,
    ].join('; ');
    const record: RightsRecord = {
      id: `rgt-${crypto.randomUUID()}`,
      projectId: episode.projectId,
      projectTitle: project?.title ?? episode.projectId,
      assetOrClaim: `Episode export: ${pkg?.title ?? 'episode'}, cut ${cut.number} (${file})`,
      sourceOwnership: `Made with AI tools and uploaded by ${cut.addedBy} (${madeWith}). Each tool's terms decide who may use the output.`,
      licenceEvidence: 'Not reviewed yet.',
      permittedUse: 'Not decided yet.',
      territoryAndTerm: 'Not decided yet.',
      riskState: 'Amber',
      humanReviewRequired: true,
      publicationHeld: false,
      notes: 'Opened when the cut was approved. Check each tool’s terms, the script’s facts and any real names, places or music before release.',
      assetId: cut.assetId,
    };
    this.state.rightsRecords = [...this.state.rightsRecords, record];
    this.auditShot(episode.projectId, 'RIGHTS_REVIEW_OPENED', `Opened a rights review for "${record.assetOrClaim}".`);
  }

  /** The file itself never changes; only what is known about where it came from. */
  private labelAsset(assetId: string, isSyntheticOrProposed: boolean, provenanceLabel: string) {
    this.state.assets = this.state.assets.map((a) => (a.id === assetId ? { ...a, isSyntheticOrProposed, provenanceLabel } : a));
  }

  /** Changes the episode of an approved script, making it on first use. */
  private changeEpisode(
    scriptId: string,
    action: string,
    detail: string,
    change: (episode: EpisodeRecord) => EpisodeRecord | Refusal
  ): { episode: EpisodeRecord } | Refusal {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return { error: 'Script not found.' };
    if (!isScriptApproved(pkg)) return { error: 'Approve this script in the Script Production Engine first.' };
    const current = this.state.episodes.find((e) => e.scriptPackageId === scriptId);
    const next = change(current ?? newEpisode(pkg));
    if ('error' in next) return next;
    this.state.episodes = current ? this.state.episodes.map((e) => (e.id === current.id ? next : e)) : [...this.state.episodes, next];
    this.auditShot(next.projectId, action, `${detail} (episode of "${pkg.title}").`);
    return { episode: next };
  }

  private auditShot(projectId: string, action: string, detail: string) {
    const namespace = this.state.projects.find((p) => p.id === projectId)?.isolationNamespace ?? `project:${projectId}`;
    this.logAudit(actorName(), 'Unknown', action, namespace, 'allowed', detail);
  }

  private logAudit(
    actor: string,
    role: string,
    action: string,
    scope: string,
    outcome: AuditEvent['outcome'],
    detail: string
  ) {
    const principal = currentPrincipal();
    const event: AuditEvent = {
      id: `aud-${crypto.randomUUID()}`,
      correlationId: principal?.correlationId ?? `corr-${crypto.randomUUID()}`,
      timestamp: new Date().toISOString(),
      actor: principal?.name ?? actor,
      role: principal?.roleLabel ?? role,
      action,
      scope,
      outcome,
      detail,
    };
    this.state.auditEvents.unshift(event);
    const entry: AuditSinkEvent = { ...event, actorUserId: principal?.userId ?? null };
    const saveWithWrite = currentWorkspace()?.audit;
    if (saveWithWrite) saveWithWrite.push(entry);
    else this.auditSink?.(entry);
  }
}

export const aiposStore = new AiposStore();
