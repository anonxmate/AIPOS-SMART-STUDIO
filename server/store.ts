import crypto from 'crypto';
import type {
  ApprovalInboxItem,
  AuditEvent,
  AutoLearnerConfig,
  ClipCandidate,
  ClipCandidateStatus,
  ContentDistributionPackage,
  CourseLessonModule,
  KnowledgeLibraryItem,
  KnowledgeProposal,
  LearningCourse,
  LearningCourseSourceType,
  PracticeRunRecord,
  ProjectDivision,
  ProjectStatus,
  ProjectSummary,
  ProductionVertical,
  ProposalStatus,
  RightsRiskState,
  ScriptLengthCategory,
  ScriptPackage,
  SeoOptimizationBrief,
  SkillTeachingPlan,
  SocialAudienceInteraction,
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
import { createInitialSeedData } from './seedData.ts';
import {
  applyFineTuneToScriptPackage,
  buildCostEstimateForScript,
  evaluateScriptViralPotential,
  executeAutonomousPracticeDemoFallback,
  executeAutonomousPracticeWithGemini,
  getConfiguredAiProviders,
  isGeminiConfigured,
  type ClipAnalysisOutput,
  type ParsedCurriculumResult,
  type ScriptGenerationOutput,
} from './services/geminiService.ts';

class AiposStore {
  private state: WorkspaceSnapshot;

  constructor() {
    this.state = createInitialSeedData(isGeminiConfigured(), getConfiguredAiProviders());
  }

  public getSnapshot(): WorkspaceSnapshot {
    this.state.geminiServerConfigured = isGeminiConfigured();
    this.state.aiProviders = getConfiguredAiProviders();
    const queuedCount = this.state.tasks.filter((t) => t.status === 'queued' || t.status === 'awaiting_approval').length;
    const runningCount = this.state.tasks.filter((t) => t.status === 'running').length;
    this.state.resourceTelemetry = {
      ...this.state.resourceTelemetry,
      queueDepth: queuedCount,
      workerSlotsUsed: Math.min(this.state.resourceTelemetry.workerSlotsTotal, Math.max(1, runningCount)),
    };
    return this.state;
  }

  public resetDemoState(): WorkspaceSnapshot {
    this.state = createInitialSeedData(isGeminiConfigured(), getConfiguredAiProviders());
    this.logAudit('Adaeze Okonkwo (Owner)', 'Owner / Super Admin', 'DEMO_WORKSPACE_RESET', 'global://workspace', 'allowed', 'Reset workspace to clean DEMO baseline.');
    return this.state;
  }

  public getScopedProjectData(projectId: string) {
    const project = this.state.projects.find((p) => p.id === projectId);
    if (!project) return null;

    return {
      project,
      planSteps: this.state.planSteps.filter((s) => s.projectId === projectId),
      assets: this.state.assets.filter((a) => a.projectId === projectId),
      characters: this.state.characters.filter((c) => c.projectId === projectId),
      scripts: this.state.scripts.filter((s) => s.projectId === projectId),
      scriptPackages: this.state.scriptPackages.filter((s) => s.projectId === projectId),
      trailerCuts: this.state.trailerCuts.filter((t) => t.projectId === projectId),
      campaignItems: this.state.campaignItems.filter((c) => c.projectId === projectId),
      facelessTopics: this.state.facelessTopics.filter((f) => f.projectId === projectId),
      documentarySources: this.state.documentarySources.filter((d) => d.projectId === projectId),
      clipCandidates: this.state.clipCandidates.filter((c) => c.projectId === projectId),
      tasks: this.state.tasks.filter((t) => t.projectId === projectId),
      rightsRecords: this.state.rightsRecords.filter((r) => r.projectId === projectId),
      costLedger: this.state.costLedger.filter((c) => c.projectId === projectId),
      approvals: this.state.approvals.filter((a) => a.linkedEntityId === projectId),
    };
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
    const num = String(this.state.projects.length + 1).padStart(3, '0');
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
      budgetCapUsd: Math.max(50, Math.min(50000, input.budgetCapUsd)),
      reservedUsd: 0,
      spentUsd: 0,
      owner: 'Adaeze Okonkwo (Owner)',
      manager: input.division === 'clipping' ? 'Ngozi Nwosu (Clipping Manager)' : 'Tunde Balogun (Production Manager)',
      updatedAt: new Date().toISOString(),
      isolationNamespace: `iso://${input.division}/${slug || id}`,
      rightsState: 'Green',
      activeTasksCount: 1,
      summary: input.summary,
      isDemo: true,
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
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      submittedBy: 'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
        approvedBy: 'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      'Kemi Adeosun',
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
      'Adaeze Okonkwo (Owner)',
      'Owner / Super Admin',
      'SKILL_PLAN_CREATED',
      `brain://skills/${plan.id}`,
      'pending_gate',
      `Created structured skill teaching proposal "${plan.skillName}".`
    );
    return plan;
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
      'Ngozi Nwosu',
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
    item.status = decision;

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
      'Adaeze Okonkwo (Owner)',
      'Owner / Super Admin',
      `APPROVAL_GATE_${decision.toUpperCase()}`,
      `gate://${approvalId}`,
      decision === 'pending' ? 'undone' : 'allowed',
      `${item.title} -> ${decision}.`
    );

    return item;
  }

  public toggleProviderApproval(providerId: string, enabled: boolean) {
    const provider = this.state.providers.find((p) => p.id === providerId);
    if (!provider) return null;
    provider.ownerApprovalEnabled = enabled;
    this.logAudit(
      'Adaeze Okonkwo (Owner)',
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

    // Apply active Clipping / Global Brain playbooks & increment real usage count
    const appliedClipRules = this.getApplicableBrainKnowledge('clipping', true);
    if (appliedClipRules.length > 0) {
      candidate.rationale = `${candidate.rationale} [Brain Playbooks Applied: ${appliedClipRules.slice(0, 2).join(' · ')}]`;
    }

    this.logAudit(
      'Autonomous Clipping Agent',
      'AI Agent / Worker',
      'CLIP_CANDIDATE_EXTRACTED',
      `iso://clip/${project.id}/${candId}`,
      'pending_gate',
      `Extracted clip candidate "${candidate.title}" (${candidate.startTimecode}–${candidate.endTimecode}) via ${input.providerLabel}.${appliedClipRules.length ? ` Applied ${appliedClipRules.length} Brain rule(s).` : ''}`
    );

    return candidate;
  }

  public controlTask(
    taskId: string,
    action: 'pause' | 'resume' | 'retry' | 'cancel'
  ): { task?: WorkspaceSnapshot['tasks'][number]; error?: string } {
    const task = this.state.tasks.find((t) => t.id === taskId);
    if (!task) return { error: 'Task not found.' };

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
      if (task.status === 'blocked') {
        return { error: 'Cannot resume a task blocked by a human rights/approval gate.' };
      }
      task.status = 'running';
    } else if (action === 'cancel') {
      task.status = 'failed';
      task.blocker = 'Cancelled by operator.';
    }

    task.updatedAt = new Date().toISOString();
    this.logAudit(
      'Adaeze Okonkwo (Owner)',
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
    rec.reviewerName = 'Adaeze Okonkwo (Owner)';
    rec.reviewedAt = new Date().toISOString();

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
      }
    }

    this.logAudit(
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      researchDossier: (() => {
        const appliedRules = this.getApplicableBrainKnowledge('production', true);
        const existingApplied = input.output.researchDossier?.brainKnowledgeApplied ?? [];
        const mergedApplied = Array.from(new Set([...appliedRules, ...existingApplied]));
        return {
          ...input.output.researchDossier,
          brainKnowledgeApplied: mergedApplied,
        };
      })(),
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
        directorAgent: `Autonomous Production Director (${input.vertical.toUpperCase()} Unit)`,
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
        sourceVerified: input.vertical !== 'documentary' && input.vertical !== 'real-estate',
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
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
      'Owner / Super Admin',
      'SCRIPT_COST_SAVING_TOGGLED',
      project.isolationNamespace,
      'allowed',
      `Updated cost-reduction strategy on "${pkg.title}" -> New estimate $${pkg.costEstimate.finalEstimatedCostUsd.toFixed(2)} (Saved $${pkg.costEstimate.appliedSavingsUsd.toFixed(2)}).`
    );
    return pkg;
  }

  public triggerDirectorTakeover(scriptId: string): { scriptPackage?: ScriptPackage; error?: string } {
    const pkg = this.state.scriptPackages.find((s) => s.id === scriptId);
    if (!pkg) return { error: 'Script package not found.' };
    const project = this.state.projects.find((p) => p.id === pkg.projectId);
    if (!project) return { error: 'Linked isolated project not found.' };

    if (pkg.viralCheck.approvalStatus === 'not_evaluated') {
      pkg.viralCheck = evaluateScriptViralPotential(pkg);
    }
    if (pkg.costEstimate.costApprovalStatus === 'not_estimated') {
      pkg.costEstimate = buildCostEstimateForScript(pkg, project);
    }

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
        assignee: `Autonomous Director (${pkg.vertical.toUpperCase()})`,
        updatedAt: now,
        blocker: withinBudget ? undefined : 'Over remaining project budget cap — Owner approval gate queued.',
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
        assignee: 'Voice & Localization Team',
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
      });
    }

    pkg.directorTakeover = {
      takenOver: true,
      takenOverAt: now,
      directorAgent: `Autonomous Production Director (${pkg.vertical.toUpperCase()} Unit)`,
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
      'Adaeze Okonkwo (Owner)',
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
        voiceoverDirection: 'Human / studio performance cue.',
        speakerOrCharacter: input.speakerOrCharacter,
        dialogueOrNarration: input.dialogueOrNarration,
        continuityOrFactNote: 'Added manually in Script Production Engine.',
        contextTag: input.contextTag,
      });
    }

    this.logAudit(
      'Writers Room / Script Director',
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
      'Adaeze Okonkwo (Owner)',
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
      if (trailer.rightsState === 'Red' || trailer.moments.some((m) => m.includedInCut && m.rightsStatus === 'Red')) {
        return { error: 'Cannot approve or deliver trailer while any included moment or master audio carries a Red rights hold.' };
      }
      if (trailer.moments.some((m) => m.includedInCut && m.rightsStatus === 'Amber') && nextState !== 'Awaiting Approval') {
        return { error: 'Included Amber rights-pending moment must be cleared or deselected before Owner sign-off and content-team delivery.' };
      }
    }

    if (nextState === 'Published' && !verifiedPlatformConfirmation) {
      return { error: 'Published state requires verified external platform confirmation after Content Team handoff.' };
    }

    trailer.lifecycleState = nextState;
    if (nextState === 'Approved' || nextState === 'Exported' || nextState === 'Delivered to Content Team' || nextState === 'Published') {
      trailer.approvedBy = 'Adaeze Okonkwo (Owner)';
      trailer.contentTeamHandoffReady = nextState === 'Delivered to Content Team' || nextState === 'Exported' || nextState === 'Published';
    } else {
      trailer.contentTeamHandoffReady = false;
    }
    trailer.updatedAt = new Date().toISOString();

    this.logAudit(
      'Adaeze Okonkwo (Owner)',
      'Owner / Super Admin',
      'TRAILER_LIFECYCLE_UPDATED',
      `trailer://${trailer.id}`,
      'allowed',
      `Trailer "${trailer.title}" transitioned to "${nextState}".${trailer.contentTeamHandoffReady ? ' Content Team delivery package prepared (ad-free master preserved).' : ''}`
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

    if (updates.status === 'delivered_to_content_team' && item.missingAssetsAlert && updates.approvalStatus !== 'approved') {
      return { error: 'Cannot mark Ready for Content Team while required genuine assets remain missing.' };
    }

    if (updates.approvalStatus) {
      item.approvalStatus = updates.approvalStatus;
      if (updates.approvalStatus === 'approved') {
        item.missingAssetsAlert = undefined;
      }
    }
    if (updates.status) item.status = updates.status;
    if (updates.plannedDate) item.plannedDate = updates.plannedDate;

    this.logAudit(
      'Adaeze Okonkwo (Owner)',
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
      'Adaeze Okonkwo (Owner)',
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
      'Kemi Adeosun',
      'Researcher / Knowledge Curator',
      'DOCUMENTARY_SOURCE_ADDED',
      project.isolationNamespace,
      'allowed',
      `Added ${record.classification} source record for ${project.code}: "${record.claimText.slice(0, 72)}".`
    );

    return record;
  }

  // ─── Autonomous Learning Center, Playbook Application & Content Studio / SEO Helpers ───

  public getApplicableBrainKnowledge(
    target: 'production' | 'clipping' | 'content' | 'seo',
    incrementUsage = false
  ): string[] {
    const activeItems = this.state.knowledgeLibrary.filter((k) => {
      if (k.status !== 'approved_active') return false;
      if (k.scope === 'Global Brain') return true;
      if (target === 'production' && (k.scope === 'Production Only' || k.targetDivisions.includes('Production Studio'))) {
        return true;
      }
      if (target === 'clipping' && (k.scope === 'Clipping Only' || k.targetDivisions.includes('Clipping Studio'))) {
        return true;
      }
      if (
        (target === 'content' || target === 'seo') &&
        (k.targetDivisions.includes('Shared Services') ||
          k.targetEngines.some((e) => /seo|content|hook|subtitle/i.test(e)))
      ) {
        return true;
      }
      return false;
    });

    if (incrementUsage) {
      activeItems.forEach((item) => {
        item.usageCount += 1;
      });
      this.state.learningCourses.forEach((course) => {
        if (
          course.appliedToStudio &&
          course.linkedKnowledgeIds.some((id) => activeItems.some((item) => item.id === id))
        ) {
          course.appliedCount += 1;
        }
      });
    }

    return activeItems.map((item) => `${item.id.toUpperCase()}: ${item.title}`);
  }

  public ingestLearningCourse(input: {
    sourceType: LearningCourseSourceType;
    sourceUrlOrRef: string;
    fetchMethodNote: string;
    parsed: ParsedCurriculumResult;
  }): LearningCourse {
    const now = new Date().toISOString();
    const courseId = `crs-${crypto.randomUUID().slice(0, 6)}`;
    const lessons: CourseLessonModule[] = input.parsed.lessons.map((l, idx) => ({
      ...l,
      id: `lsn-${courseId}-${idx + 1}`,
      order: idx + 1,
      status: 'queued',
      baselineScore: 68 + ((idx * 3) % 9),
      masteryScore: 0,
      attemptsCount: 0,
    }));

    const course: LearningCourse = {
      id: courseId,
      title: input.parsed.title,
      sourceType: input.sourceType,
      sourceUrlOrRef: input.sourceUrlOrRef,
      fetchedExcerptSummary: input.parsed.fetchedExcerptSummary,
      fetchMethodNote: input.fetchMethodNote,
      promptInjectionScan: input.parsed.promptInjectionDetected ? 'flagged_sanitized' : 'clean',
      divisionFocus: input.parsed.divisionFocus,
      targetEngines: input.parsed.targetEngines,
      status: 'queued',
      lessons,
      keyRulesLearned: [],
      linkedKnowledgeIds: [],
      appliedToStudio: false,
      appliedCount: 0,
      createdAt: now,
      updatedAt: now,
    };

    this.state.learningCourses.unshift(course);
    this.state.autoLearnerConfig.activeStatusSummary = `Queued "${course.title}" (${lessons.length} modules ready for study & self-practice).`;

    this.logAudit(
      'Adaeze Okonkwo (Owner)',
      'Researcher / Knowledge Curator',
      'COURSE_CURRICULUM_INGESTED',
      `brain://courses/${courseId}`,
      course.promptInjectionScan === 'flagged_sanitized' ? 'pending_gate' : 'allowed',
      `Ingested ${input.sourceType} "${course.title}" (${lessons.length} modules); scan=${course.promptInjectionScan}.`
    );

    return course;
  }

  public toggleCourseStatus(courseId: string): LearningCourse | null {
    const course = this.state.learningCourses.find((c) => c.id === courseId);
    if (!course) return null;
    if (course.status === 'paused') {
      const hasMastered = course.lessons.some((l) => l.status === 'mastered');
      course.status = course.lessons.every((l) => l.status === 'mastered')
        ? 'mastered'
        : hasMastered
          ? 'practicing'
          : 'queued';
    } else if (course.status !== 'mastered') {
      course.status = 'paused';
    }
    course.updatedAt = new Date().toISOString();
    return course;
  }

  public updateAutoLearnerConfig(updates: Partial<AutoLearnerConfig>): AutoLearnerConfig {
    this.state.autoLearnerConfig = {
      ...this.state.autoLearnerConfig,
      ...updates,
    };
    this.logAudit(
      'Adaeze Okonkwo (Owner)',
      'Owner / Super Admin',
      'AUTO_LEARNER_CONFIG_UPDATED',
      'brain://autolearn/config',
      'allowed',
      `Autonomous Learning Mode ${this.state.autoLearnerConfig.enabled ? 'ENABLED' : 'PAUSED'} (${this.state.autoLearnerConfig.preferredMode}, autoApply=${this.state.autoLearnerConfig.autoApplyVerifiedRules}).`
    );
    return this.state.autoLearnerConfig;
  }

  public applyCourseToBrain(courseId: string): {
    course?: LearningCourse;
    knowledgeItemsCreated: KnowledgeLibraryItem[];
    queuedForHumanReview: boolean;
  } {
    const course = this.state.learningCourses.find((c) => c.id === courseId);
    if (!course) return { knowledgeItemsCreated: [], queuedForHumanReview: false };

    const now = new Date().toISOString();
    const ruleSummary =
      course.keyRulesLearned.length > 0
        ? course.keyRulesLearned[0]
        : course.lessons[0]?.keyTakeawayRule || course.fetchedExcerptSummary;

    // Security & governance rule: if untrusted URL/doc had prompt-injection detected, require human review proposal instead of auto-applying
    if (course.promptInjectionScan === 'flagged_sanitized') {
      const propId = `prop-crs-${crypto.randomUUID().slice(0, 5)}`;
      const proposal: KnowledgeProposal = {
        id: propId,
        submissionId: course.id,
        title: `Course Takeaway Review: ${course.title}`,
        changeType: 'Intelligence improvement',
        category: course.divisionFocus,
        sourceTitle: course.title,
        sourceProvenance: `${course.sourceUrlOrRef} (Quarantined Study Takeaway ${now.slice(0, 10)})`,
        sourceDate: now.slice(0, 10),
        extractedClaims: course.lessons.map((l, idx) => ({
          id: `cl-${propId}-${idx + 1}`,
          claim: l.keyTakeawayRule,
          classification: 'instruction',
          provenanceRef: course.sourceUrlOrRef,
          confidence: l.masteryScore || 80,
        })),
        duplicateOrConflictCheck: {
          status: 'potential_duplicate',
          details: 'Untrusted source triggered prompt-injection filter; human review mandatory before studio distribution.',
        },
        proposedScope:
          course.divisionFocus === 'Production Studio'
            ? 'Production Only'
            : course.divisionFocus === 'Clipping Studio'
              ? 'Clipping Only'
              : 'Global Brain',
        targetDivisions:
          course.divisionFocus === 'Both Divisions'
            ? ['Production Studio', 'Clipping Studio', 'Shared Services']
            : [course.divisionFocus],
        targetEngines: course.targetEngines,
        sensitivity: 'Public/Internal',
        status: 'awaiting_approval',
        version: 'v1.0-quarantined',
        labTestSummary: 'Autonomous practice completed; held for Owner verification due to sanitized source.',
        createdAt: now,
      };
      this.state.proposals.unshift(proposal);
      this.logAudit(
        'Autonomous Learning Gate',
        'Researcher / Knowledge Curator',
        'COURSE_APPLICATION_HELD_FOR_REVIEW',
        `brain://courses/${course.id}`,
        'pending_gate',
        `Held "${course.title}" takeaways in Proposal Queue for Owner sign-off due to untrusted input quarantine.`
      );
      return { course, knowledgeItemsCreated: [], queuedForHumanReview: true };
    }

    const created: KnowledgeLibraryItem[] = [];
    const existingLink = course.linkedKnowledgeIds
      .map((id) => this.state.knowledgeLibrary.find((k) => k.id === id))
      .find(Boolean);

    if (existingLink) {
      existingLink.status = 'approved_active';
      existingLink.usageCount += 1;
      course.appliedToStudio = true;
      course.updatedAt = now;
      return { course, knowledgeItemsCreated: [existingLink], queuedForHumanReview: false };
    }

    const knId = `kn-lrn-${crypto.randomUUID().slice(0, 5)}`;
    const avgScore =
      Math.round(
        course.lessons.reduce((s, l) => s + (l.masteryScore || l.baselineScore), 0) /
          Math.max(1, course.lessons.length)
      ) || 88;

    const item: KnowledgeLibraryItem = {
      id: knId,
      title: `${course.title} — ${ruleSummary.slice(0, 110)}`,
      category: 'Learned Studio Playbook',
      changeType: 'Intelligence improvement',
      version: 'v1.0',
      status: 'approved_active',
      scope:
        course.divisionFocus === 'Production Studio'
          ? 'Production Only'
          : course.divisionFocus === 'Clipping Studio'
            ? 'Clipping Only'
            : 'Global Brain',
      targetDivisions:
        course.divisionFocus === 'Both Divisions'
          ? ['Production Studio', 'Clipping Studio', 'Shared Services']
          : [course.divisionFocus, 'Shared Services'],
      targetEngines: course.targetEngines,
      sourceProvenance: `${course.sourceUrlOrRef} (Autonomous Mastery ${now.slice(0, 10)})`,
      confidence: avgScore,
      approvedBy: 'Autonomous Academy (Verified Safe Policy)',
      approvedAt: now,
      usageCount: 1,
    };

    this.state.knowledgeLibrary.unshift(item);
    course.linkedKnowledgeIds.push(knId);
    course.appliedToStudio = true;
    course.appliedCount += 1;
    course.updatedAt = now;
    created.push(item);

    this.logAudit(
      'Autonomous Learning Academy',
      'AI Agent / Worker',
      'LEARNED_PLAYBOOK_APPLIED_TO_BRAIN',
      `brain://library/${knId}`,
      'allowed',
      `Activated learned playbook "${item.title}" across [${item.targetEngines.join(', ')}] (no security/policy alteration).`
    );

    return { course, knowledgeItemsCreated: created, queuedForHumanReview: false };
  }

  public async runAutonomousLearningCycle(input: {
    courseId?: string;
    lessonId?: string;
    useGemini?: boolean;
  }): Promise<{
    course?: LearningCourse;
    lesson?: CourseLessonModule;
    practiceRun?: PracticeRunRecord;
    autoAppliedKnowledge?: KnowledgeLibraryItem[];
    error?: string;
  }> {
    const activeCourses = this.state.learningCourses.filter((c) => c.status !== 'paused');
    const targetCourse = input.courseId
      ? this.state.learningCourses.find((c) => c.id === input.courseId)
      : activeCourses.find((c) => c.lessons.some((l) => l.status !== 'mastered')) ?? activeCourses[0];

    if (!targetCourse) {
      return { error: 'No active or queued courses available to study. Feed a course URL, doc, or skill topic first.' };
    }

    const targetLesson = input.lessonId
      ? targetCourse.lessons.find((l) => l.id === input.lessonId)
      : targetCourse.lessons.find((l) => l.status !== 'mastered') ?? targetCourse.lessons[0];

    if (!targetLesson) {
      return { error: 'Selected course has no lessons to practice.' };
    }

    const existingRules = this.state.knowledgeLibrary
      .filter((k) => k.status === 'approved_active')
      .map((k) => k.title);

    targetCourse.status = 'practicing';
    targetLesson.status = 'practicing';

    let providerUsed: PracticeRunRecord['providerUsed'] = 'demo-autonomous-trainer';
    let outcome;

    if (input.useGemini && isGeminiConfigured()) {
      outcome = await executeAutonomousPracticeWithGemini({
        courseTitle: targetCourse.title,
        divisionFocus: targetCourse.divisionFocus,
        lesson: targetLesson,
        existingKnowledgeRules: existingRules,
      });
      providerUsed = 'gemini-4-hydrogen (server)';
    } else {
      outcome = executeAutonomousPracticeDemoFallback({
        courseTitle: targetCourse.title,
        divisionFocus: targetCourse.divisionFocus,
        lesson: targetLesson,
        existingKnowledgeRules: existingRules,
      });
    }

    const now = new Date().toISOString();
    targetLesson.attemptsCount += 1;
    targetLesson.baselineScore = outcome.baselineScore;
    targetLesson.masteryScore = outcome.postPracticeScore;
    targetLesson.keyTakeawayRule = outcome.appliedTakeaway || targetLesson.keyTakeawayRule;
    targetLesson.lastPracticedAt = now;
    targetLesson.status = outcome.passedRegressionCheck && outcome.postPracticeScore >= 82 ? 'mastered' : 'needs_review';

    if (!targetCourse.keyRulesLearned.includes(targetLesson.keyTakeawayRule)) {
      targetCourse.keyRulesLearned.push(targetLesson.keyTakeawayRule);
    }

    const allMastered = targetCourse.lessons.every((l) => l.status === 'mastered');
    targetCourse.status = allMastered ? 'mastered' : 'practicing';
    targetCourse.updatedAt = now;

    const practiceRun: PracticeRunRecord = {
      id: `prac-${crypto.randomUUID().slice(0, 6)}`,
      courseId: targetCourse.id,
      lessonId: targetLesson.id,
      courseTitle: targetCourse.title,
      lessonTitle: targetLesson.title,
      engineTarget: targetLesson.targetEngine,
      scenarioPrompt: targetLesson.practiceScenario,
      baselineScore: outcome.baselineScore,
      postPracticeScore: outcome.postPracticeScore,
      deltaScore: outcome.postPracticeScore - outcome.baselineScore,
      beforeSample: outcome.beforeSample,
      practiceOutputSample: outcome.practiceOutputSample,
      selfCritiqueReflection: outcome.selfCritiqueReflection,
      appliedTakeaway: targetLesson.keyTakeawayRule,
      passedRegressionCheck: outcome.passedRegressionCheck,
      providerUsed,
      executedAt: now,
    };

    this.state.practiceRuns.unshift(practiceRun);

    let autoAppliedKnowledge: KnowledgeLibraryItem[] = [];
    if (
      this.state.autoLearnerConfig.autoApplyVerifiedRules &&
      outcome.passedRegressionCheck &&
      (allMastered || targetLesson.status === 'mastered')
    ) {
      const applyRes = this.applyCourseToBrain(targetCourse.id);
      autoAppliedKnowledge = applyRes.knowledgeItemsCreated;
    }

    const remainingQueued = this.state.learningCourses
      .filter((c) => c.status !== 'paused')
      .reduce((acc, c) => acc + c.lessons.filter((l) => l.status !== 'mastered').length, 0);

    this.state.autoLearnerConfig.lastAutoRunAt = now;
    this.state.autoLearnerConfig.totalCyclesCompleted += 1;
    this.state.autoLearnerConfig.activeStatusSummary =
      remainingQueued > 0
        ? `Practiced "${targetLesson.title}" (${outcome.baselineScore} -> ${outcome.postPracticeScore}). ${remainingQueued} module(s) remaining.`
        : `All active courses mastered! ${this.state.knowledgeLibrary.filter((k) => k.status === 'approved_active').length} playbooks ready in studio engines.`;

    this.logAudit(
      'Autonomous Study & Practice Agent',
      'AI Agent / Worker',
      'AUTONOMOUS_PRACTICE_COMPLETED',
      `brain://courses/${targetCourse.id}/${targetLesson.id}`,
      outcome.passedRegressionCheck ? 'allowed' : 'pending_gate',
      `Studied & practiced "${targetLesson.title}" (${outcome.baselineScore} -> ${outcome.postPracticeScore}/100, +${practiceRun.deltaScore} pts) via ${providerUsed}.`
    );

    return {
      course: targetCourse,
      lesson: targetLesson,
      practiceRun,
      autoAppliedKnowledge,
    };
  }

  public advanceContentPackageStage(
    packageId: string,
    nextStage: ContentDistributionPackage['stage']
  ): { pkg?: ContentDistributionPackage; error?: string } {
    const pkg = this.state.contentPackages.find((p) => p.id === packageId);
    if (!pkg) return { error: 'Content Studio package not found.' };

    if ((nextStage === 'scheduled_demo' || nextStage === 'published_verified') && pkg.rightsState !== 'Green') {
      return {
        error: `Content Studio Release Hold: Rights state is "${pkg.rightsState}". Clear rights to Green before scheduling external social pages.`,
      };
    }

    pkg.stage = nextStage;
    pkg.updatedAt = new Date().toISOString();

    this.logAudit(
      'Zuri Bello (Content Studio Manager)',
      'Content Studio Manager',
      'CONTENT_PACKAGE_STAGE_UPDATED',
      `content://packages/${pkg.id}`,
      nextStage === 'published_verified' || nextStage === 'scheduled_demo' ? 'allowed' : 'pending_gate',
      `Moved Content Studio package "${pkg.title}" to "${nextStage}" across [${pkg.channels.join(', ')}].`
    );

    return { pkg };
  }

  public handleAudienceInteraction(
    interactionId: string,
    action: 'reply' | 'route_to_production',
    replyText?: string
  ): { interaction?: SocialAudienceInteraction; facelessTopic?: FacelessTopicItem; error?: string } {
    const item = this.state.audienceInteractions.find((a) => a.id === interactionId);
    if (!item) return { error: 'Audience comment not found.' };

    const now = new Date().toISOString();
    if (action === 'reply') {
      item.status = 'replied_by_content_team';
      if (replyText && replyText.trim().length > 2) {
        item.suggestedReply = replyText.trim().slice(0, 400);
      }
      this.logAudit(
        'Content Studio Community Lead',
        'Audience & Community Lead',
        'SOCIAL_AUDIENCE_REPLIED',
        `content://social/${item.platform}/${item.id}`,
        'allowed',
        `Replied to ${item.authorName} on ${item.platform} (${item.handleOrChannel}).`
      );
      return { interaction: item };
    }

    // Route audience question/request back into Production Pipeline & Faceless Backlog!
    item.status = 'routed_to_production_idea';
    item.routedIdeaNote = `Sent to Production Pipeline & Faceless Backlog (${now.slice(0, 10)})`;
    const topic: FacelessTopicItem = {
      id: `ftop-aud-${crypto.randomUUID().slice(0, 5)}`,
      channelId: this.state.facelessChannels[0]?.id || 'fch-01',
      channelName: this.state.facelessChannels[0]?.name || 'Everyday Systems Unpacked',
      projectId: 'proj-faceless-01',
      title: `Audience Request: ${item.commentText.slice(0, 95)}`,
      sourceEvidenceRef: `${item.platform} ${item.authorName} community demand on "${item.linkedProjectTitle}"`,
      relevanceScore: 93,
      originalityScore: 89,
      audienceFitScore: 95,
      evidenceScore: 84,
      channelFitScore: 92,
      currentStep: 'Topic',
      nativeFormats: ['YouTube Long-Form 16:9', 'YouTube Shorts 9:16', 'TikTok 9:16'],
      authorisedMetricsNote: 'Generated directly from verified Content Studio audience question (DEMO).',
      updatedAt: now,
    };
    this.state.facelessTopics.unshift(topic);
    this.state.notifications.unshift({
      id: `ntf-${crypto.randomUUID().slice(0, 6)}`,
      severity: 'info',
      title: `Audience Request Routed to Production`,
      detail: `Content Studio converted ${item.authorName}'s ${item.platform} question into a Production topic backlog item.`,
      timestamp: now,
      read: false,
      targetScreen: 'production-faceless',
    });

    this.logAudit(
      'Content Studio Community Lead',
      'Audience & Community Lead',
      'AUDIENCE_REQUEST_ROUTED_TO_PRODUCTION',
      `content://social/${item.id}`,
      'allowed',
      `Converted ${item.platform} comment by ${item.authorName} into Production topic "${topic.title}".`
    );
    return { interaction: item, facelessTopic: topic };
  }

  public optimizeSeoBrief(briefId: string, customKeyword?: string): SeoOptimizationBrief | null {
    const brief = this.state.seoBriefs.find((b) => b.id === briefId);
    if (!brief) return null;

    const appliedRules = this.getApplicableBrainKnowledge('seo', true);
    if (customKeyword && customKeyword.trim().length > 2) {
      brief.primaryKeyword = customKeyword.trim().slice(0, 80);
    }
    brief.organicViralityScore = Math.min(97, brief.organicViralityScore + 4);
    brief.appliedBrainRules = Array.from(new Set([...appliedRules, ...brief.appliedBrainRules]));
    brief.status = 'applied_to_content_package';
    brief.updatedAt = new Date().toISOString();

    if (!brief.recommendedHooks.some((h) => h.includes('SEO Tune-Up'))) {
      brief.recommendedHooks.unshift(
        `SEO Tune-Up (${brief.primaryKeyword}): Front-load exact search phrase in Title + first 15s spoken voiceover cadence for organic algorithm indexing.`
      );
    }

    const linkedPkg = this.state.contentPackages.find((p) => p.seoBriefId === brief.id);
    if (linkedPkg) {
      linkedPkg.seoScore = brief.organicViralityScore;
      if (linkedPkg.stage === 'seo_packaging') {
        linkedPkg.stage = 'awaiting_owner_release_gate';
      }
      linkedPkg.updatedAt = brief.updatedAt;
    }

    this.logAudit(
      'SEO & Organic Growth Lead',
      'SEO & Organic Growth Lead',
      'SEO_ORGANIC_BRIEF_OPTIMIZED',
      `seo://briefs/${brief.id}`,
      'allowed',
      `Optimized organic search & hook metadata for "${brief.projectTitle}" (score ${brief.organicViralityScore}/100; applied ${appliedRules.length} Brain rules).`
    );

    return brief;
  }

  private logAudit(
    actor: string,
    role: string,
    action: string,
    scope: string,
    outcome: AuditEvent['outcome'],
    detail: string
  ) {
    this.state.auditEvents.unshift({
      id: `aud-${crypto.randomUUID().slice(0, 6)}`,
      correlationId: `corr-${crypto.randomUUID().slice(0, 6)}`,
      timestamp: new Date().toISOString(),
      actor,
      role,
      action,
      scope,
      outcome,
      detail,
    });
  }
}

export const aiposStore = new AiposStore();
