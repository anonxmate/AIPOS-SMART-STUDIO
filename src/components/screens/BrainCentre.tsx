import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  AlertTriangle,
  Archive,
  BarChart3,
  BookOpen,
  CheckCircle2,
  FlaskConical,
  GitBranch,
  Globe,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Undo2,
  Upload,
} from 'lucide-react';
import type {
  KnowledgeLibraryItem,
  KnowledgeProposal,
  ProposalStatus,
  ScreenId,
  WorkspaceSnapshot,
} from '../../types/aipos';
import {
  AnimatedProgressBar,
  ConfirmDialog,
  PageHeader,
  STUDIO_EASE,
  SectionCard,
  StatusText,
} from '../ui/Primitives';
import { TiltCard3D } from '../ui/TiltCard3D';

const KNOWLEDGE_LIFECYCLE = [
  'Submitted',
  'Extracted',
  'Classified',
  'Source checked',
  'Duplicate/conflict checked',
  'Proposed',
  'Tested (if needed)',
  'Awaiting approval',
  'Approved',
  'Distributed',
  'Monitored',
  'Superseded/Retired',
];

const AVAILABLE_ENGINES = [
  'Story Intelligence Engine',
  'Screenwriting Engine',
  'Previs & Cinematography Engine',
  'Subtitles & Localization Engine',
  'Documentary Factual Engine',
  'Real Estate Documentary Studio',
  'Cartoon Animation Engine',
  'Universal Content Intelligence',
  'Viral Moment Discovery Engine',
  'Hook Engineering Engine',
  'Reaction Intelligence Engine',
  'Clip Enhancement Engine',
  'Quality & Rights Gate',
];

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const BRAIN_CENTRE_LISTS = ['discoveryFindings', 'knowledgeLibrary', 'projects', 'proposals', 'skillPlans', 'submissions'] as const;

export function BrainCentre({
  screen,
  workspace,
  onNavigate,
  onFeedBrain,
  onDecideProposal,
  onUpdateDistribution,
  onUpdateKnowledgeStatus,
  onPromoteDiscovery,
  onCreateSkillPlan,
}: {
  screen:
    | 'brain-home'
    | 'brain-feeding'
    | 'brain-discovery'
    | 'brain-teach'
    | 'brain-library'
    | 'brain-lab'
    | 'brain-distribution';
  /** Only the lists named in BRAIN_CENTRE_LISTS plus geminiServerConfigured. */
  workspace: Pick<WorkspaceSnapshot, (typeof BRAIN_CENTRE_LISTS)[number] | 'geminiServerConfigured'>;
  onNavigate: (screen: ScreenId) => void;
  onFeedBrain: (payload: {
    title: string;
    inputType: 'text' | 'url' | 'file';
    rawReference: string;
    content: string;
    mode: 'demo' | 'gemini';
  }) => Promise<void>;
  onDecideProposal: (proposalId: string, decision: ProposalStatus, note?: string) => void;
  onUpdateDistribution: (
    id: string,
    payload: {
      targetDivisions: ('Production Studio' | 'Clipping Studio' | 'Shared Services')[];
      targetEngines: string[];
      scope: 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped';
      targetProjectIds?: string[];
    }
  ) => void;
  onUpdateKnowledgeStatus: (
    id: string,
    status: KnowledgeLibraryItem['status'],
    reason?: string
  ) => void;
  onPromoteDiscovery: (findingId: string) => void;
  onCreateSkillPlan: (payload: {
    skillName: string;
    targetDivision: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    targetEngines: string[];
    objective: string;
    evaluationMetrics: string[];
  }) => Promise<void>;
}) {
  const [inputType, setInputType] = useState<'text' | 'url' | 'file'>('text');
  const [feedTitle, setFeedTitle] = useState('');
  const [feedRef, setFeedRef] = useState('');
  const [feedContent, setFeedContent] = useState('');
  const [feedLoading, setFeedLoading] = useState(false);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [selectedProposalId, setSelectedProposalId] = useState<string>(
    workspace.proposals[0]?.id ?? ''
  );
  const [proposalNote, setProposalNote] = useState('');
  const [confirmApprovePropId, setConfirmApprovePropId] = useState<string | null>(null);

  const [discoveryFilter, setDiscoveryFilter] = useState<string>('all');

  const [libraryQuery, setLibraryQuery] = useState('');
  const [libraryScopeFilter, setLibraryScopeFilter] = useState('all');
  const [librarySubTab, setLibrarySubTab] = useState<'records' | 'conflicts' | 'versions' | 'analytics'>('records');
  const [selectedKnowledgeId, setSelectedKnowledgeId] = useState<string>(
    workspace.knowledgeLibrary[0]?.id ?? ''
  );
  const [retireReasonDraft, setRetireReasonDraft] = useState('');

  const [distTargetId, setDistTargetId] = useState<string>(
    workspace.proposals[0]?.id ?? workspace.knowledgeLibrary[0]?.id ?? ''
  );

  const selectedDistRecord =
    workspace.proposals.find((p) => p.id === distTargetId) ||
    workspace.knowledgeLibrary.find((k) => k.id === distTargetId);

  const [distDivisions, setDistDivisions] = useState<
    ('Production Studio' | 'Clipping Studio' | 'Shared Services')[]
  >(
    (selectedDistRecord?.targetDivisions as (
      | 'Production Studio'
      | 'Clipping Studio'
      | 'Shared Services'
    )[]) ?? ['Production Studio']
  );
  const [distEngines, setDistEngines] = useState<string[]>(
    selectedDistRecord?.targetEngines ?? ['Story Intelligence Engine']
  );
  const [distScope, setDistScope] = useState<
    'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped'
  >(
    (selectedDistRecord && 'proposedScope' in selectedDistRecord
      ? selectedDistRecord.proposedScope
      : 'Global Brain') as 'Global Brain' | 'Production Only' | 'Clipping Only' | 'Project-Scoped'
  );
  const [distProjectIds, setDistProjectIds] = useState<string[]>(
    selectedDistRecord?.targetProjectIds ?? []
  );

  const [skillName, setSkillName] = useState('');
  const [skillDiv, setSkillDiv] = useState<'Production Studio' | 'Clipping Studio' | 'Both Divisions'>(
    'Both Divisions'
  );
  const [skillObjective, setSkillObjective] = useState('');
  const [skillMetrics, setSkillMetrics] = useState('Baseline QA pass rate >= 95%, Zero fabricated citations');
  const [skillSaving, setSkillSaving] = useState(false);

  const activeProposal: KnowledgeProposal | undefined =
    workspace.proposals.find((p) => p.id === selectedProposalId) ?? workspace.proposals[0];

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFeedTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ''));
    setFeedRef(`upload://${file.name} (${(file.size / 1024).toFixed(1)} KB)`);

    if (
      file.type.startsWith('text/') ||
      /\.(txt|md|csv|json|srt|vtt)$/i.test(file.name)
    ) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setFeedContent(reader.result.slice(0, 8000));
        }
      };
      reader.readAsText(file);
    } else {
      setFeedContent(
        `Attached file "${file.name}" (${file.type || 'binary document'}, ${(file.size / 1024).toFixed(1)} KB). Binary document parsing requires server-side extractor; summarise key claims here for prototype intake.`
      );
    }
  };

  const handleFeedSubmit = async (mode: 'demo' | 'gemini') => {
    setFeedError(null);
    setFeedLoading(true);
    try {
      await onFeedBrain({
        title: feedTitle.trim(),
        inputType,
        rawReference:
          feedRef.trim() ||
          (inputType === 'text' ? 'Owner Direct Text Note' : 'Submitted Reference'),
        content: feedContent.trim(),
        mode,
      });
      setFeedTitle('');
      setFeedRef('');
      setFeedContent('');
    } catch (err) {
      setFeedError(err instanceof Error ? err.message : 'Failed to process Brain intake.');
    } finally {
      setFeedLoading(false);
    }
  };

  const handleSelectDistTarget = (id: string) => {
    setDistTargetId(id);
    const prop = workspace.proposals.find((p) => p.id === id);
    const lib = workspace.knowledgeLibrary.find((k) => k.id === id);
    const rec = prop || lib;
    if (rec) {
      setDistDivisions(
        rec.targetDivisions as ('Production Studio' | 'Clipping Studio' | 'Shared Services')[]
      );
      setDistEngines(rec.targetEngines);
      setDistProjectIds(rec.targetProjectIds ?? []);
      if (prop) setDistScope(prop.proposedScope);
    }
  };

  const handleSkillSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!skillName.trim()) return;
    setSkillSaving(true);
    try {
      await onCreateSkillPlan({
        skillName: skillName.trim(),
        targetDivision: skillDiv,
        targetEngines: [AVAILABLE_ENGINES[0], AVAILABLE_ENGINES[7]],
        objective: skillObjective.trim(),
        evaluationMetrics: skillMetrics
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
      });
      setSkillName('');
      setSkillObjective('');
    } finally {
      setSkillSaving(false);
    }
  };

  const titles: Record<typeof screen, { title: string; subtitle: string }> = {
    'brain-home': {
      title: 'AIPOS Brain Centre',
      subtitle: 'Governed knowledge intake, provenance verification, controlled testing, versioning, and scoped distribution.',
    },
    'brain-feeding': {
      title: 'Brain Feeding Centre',
      subtitle: 'Submit text, URLs, or files as untrusted source content; inspect extracted claims, provenance, and conflicts before approval.',
    },
    'brain-discovery': {
      title: 'Discovery Intelligence',
      subtitle: 'Research approved public sources and surface candidate updates without automatically altering policies or prompts.',
    },
    'brain-teach': {
      title: 'Teach AIPOS a New Skill',
      subtitle: 'Convert a desired studio technique or quality rule into a structured learning proposal and evaluation plan.',
    },
    'brain-library': {
      title: 'Knowledge Library & Conflict Centre',
      subtitle: 'Browse, filter, version, verify conflicts, and retire approved Core Brain knowledge records.',
    },
    'brain-lab': {
      title: 'Brain Training Laboratory',
      subtitle: 'Evaluate proposed knowledge updates and intelligence improvements against historical baselines before rollout.',
    },
    'brain-distribution': {
      title: 'Knowledge Distribution',
      subtitle: 'Scope approved knowledge strictly to authorised divisions, specialist engines, and isolated projects.',
    },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={titles[screen].title}
        subtitle={titles[screen].subtitle}
        maturity="Implemented (Demo)"
        actions={
          <div className="flex items-center gap-2">
            {screen !== 'brain-feeding' && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('brain-feeding')}
                className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Feed Brain Centre
              </motion.button>
            )}
            {screen !== 'brain-distribution' && (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('brain-distribution')}
                className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
              >
                Distribution Rules
              </motion.button>
            )}
          </div>
        }
      />

      {screen === 'brain-home' && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <TiltCard3D delay={0.04}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                1. Knowledge Update
              </h2>
              <p className="mt-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                Adds a fact, reference, technique, workflow, or source-backed guidance. Control: validate provenance, version, approve, and distribute by scope.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.08}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                2. Intelligence Improvement
              </h2>
              <p className="mt-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                Changes retrieval, reasoning guidance, scoring, evaluation, or agent decision policy. Control: test against baseline, review regressions, retain rollback.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.12}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                3. System Capability Expansion
              </h2>
              <p className="mt-2 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                Adds code, integration, provider, automation, or infrastructure capability. Control: requires engineering design, security/cost review, tests, and Owner approval.
              </p>
            </TiltCard3D>
          </div>

          <SectionCard
            delay={0.14}
            title="12-Stage Knowledge Lifecycle & Discovery Boundaries"
            meta="Unverified web content is evidence to evaluate, not truth. Project-confidential knowledge never leaks into Global Brain."
          >
            <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4 lg:grid-cols-6">
              {KNOWLEDGE_LIFECYCLE.map((step, idx) => (
                <motion.li
                  key={step}
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16, delay: 0.15 + idx * 0.015 }}
                  className="rounded border border-[#E4E4E7] px-2.5 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                >
                  <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">{idx + 1}.</span>{' '}
                  <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{step}</span>
                </motion.li>
              ))}
            </ol>
          </SectionCard>
        </>
      )}

      {/* Prototypes (a), (b), (c) */}
      {(screen === 'brain-feeding' || screen === 'brain-home') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SectionCard
            delay={0.18}
            title="Submit Material to Brain Feeding Centre"
            meta="All inputs are treated as untrusted data and scanned for prompt-injection instructions"
            className="lg:col-span-5"
          >
            <div className="space-y-4">
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 dark:bg-[#1A1A1A]">
                {(['text', 'url', 'file'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInputType(t)}
                    className={`relative flex-1 rounded px-3 py-1.5 text-xs font-medium capitalize ${
                      inputType === t
                        ? 'text-[#0A0A0A] dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {inputType === t && (
                      <motion.div
                        layoutId="brain-input-type"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#111111]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="relative z-10">
                      {t === 'url' ? 'URL' : t === 'file' ? 'File Upload' : 'Text / Note'}
                    </span>
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="bf-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Submission Title
                </label>
                <input
                  id="bf-title"
                  type="text"
                  value={feedTitle}
                  onChange={(e) => setFeedTitle(e.target.value)}
                  placeholder="e.g., YouTube Shorts 2026 Safe-Zone Margins"
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>

              {inputType === 'url' && (
                <div>
                  <label htmlFor="bf-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Source URL (Provenance)
                  </label>
                  <input
                    id="bf-url"
                    type="url"
                    value={feedRef}
                    onChange={(e) => setFeedRef(e.target.value)}
                    placeholder="https://example.org/specification"
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                  />
                </div>
              )}

              {inputType === 'file' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Attach Document / Transcript
                  </label>
                  <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#E4E4E7] px-4 py-3 text-xs text-slate-600 transition-colors hover:border-blue-600 dark:border-[#2A2A2A] dark:text-slate-300 dark:hover:border-blue-500">
                    <Upload className="h-4 w-4" />
                    <span>{feedRef ? feedRef : 'Choose TXT, MD, SRT, JSON, or PDF reference'}</span>
                    <input type="file" className="sr-only" onChange={handleFileAttach} />
                  </label>
                </div>
              )}

              <div>
                <label htmlFor="bf-content" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Source Content / Extracted Excerpt
                </label>
                <textarea
                  id="bf-content"
                  rows={5}
                  value={feedContent}
                  onChange={(e) => setFeedContent(e.target.value)}
                  placeholder="Paste research findings, guidelines, or instructions to extract claims and check conflicts..."
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>

              {feedError && (
                <div className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                  {feedError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={feedLoading || !feedTitle.trim() || feedContent.trim().length < 10}
                  onClick={() => handleFeedSubmit('demo')}
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 disabled:opacity-40 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5] dark:hover:bg-[#222222]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{feedLoading ? 'Extracting…' : 'Submit via Demo Parser'}</span>
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={!workspace.geminiServerConfigured || feedLoading || !feedTitle.trim() || feedContent.trim().length < 10}
                  onClick={() => handleFeedSubmit('gemini')}
                  className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  <span>
                    {workspace.geminiServerConfigured
                      ? 'Extract with Server Gemini'
                      : 'Extract with Server Gemini (Key Unset)'}
                  </span>
                </motion.button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Server Gemini Status: {workspace.geminiServerConfigured ? 'Configured on server' : 'Not configured (Demo Parser active)'}. No API keys are exposed in browser code.
              </p>
            </div>
          </SectionCard>

          <SectionCard
            delay={0.22}
            title="Proposal & Provenance Review Queue"
            meta="Inspect extracted claims, source provenance, conflict checks, and approve/reject/return proposals"
            className="lg:col-span-7"
          >
            <div className="mb-4 flex flex-wrap gap-2">
              {workspace.proposals.map((prop) => (
                <motion.button
                  key={prop.id}
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => {
                    setSelectedProposalId(prop.id);
                    setProposalNote(prop.reviewerNote ?? '');
                  }}
                  className={`rounded-md border px-3 py-1.5 text-left text-xs transition-colors ${
                    activeProposal?.id === prop.id
                      ? 'border-blue-700 bg-blue-50/50 text-[#0A0A0A] dark:border-blue-500 dark:bg-blue-950/30 dark:text-[#F5F5F5]'
                      : 'border-[#E4E4E7] text-slate-600 hover:border-slate-300 dark:border-[#2A2A2A] dark:text-slate-300'
                  }`}
                >
                  <div className="font-medium">
                    {prop.title.slice(0, 42)}
                    {prop.title.length > 42 ? '…' : ''}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {prop.status.replace('_', ' ')} · {prop.version}
                  </div>
                </motion.button>
              ))}
            </div>

            <AnimatePresence mode="wait">
              {activeProposal && (
                <motion.div
                  key={activeProposal.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: STUDIO_EASE }}
                  className="space-y-4 border-t border-[#E4E4E7] pt-4 text-xs dark:border-[#2A2A2A]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {activeProposal.changeType} · {activeProposal.category} · {activeProposal.proposedScope}
                      </div>
                      <h3 className="mt-0.5 text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {activeProposal.title}
                      </h3>
                    </div>
                    <StatusText
                      tone={
                        activeProposal.status === 'approved'
                          ? 'green'
                          : activeProposal.status === 'rejected'
                            ? 'red'
                            : 'amber'
                      }
                      label={activeProposal.status.replace('_', ' ')}
                    />
                  </div>

                  <div className="rounded-md border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                    <div className="font-semibold text-[#0A0A0A] dark:text-slate-200">
                      Source Provenance & Extraction Limitations
                    </div>
                    <div className="mt-1 text-[#52525B] dark:text-slate-300">
                      Provenance: <span className="font-mono">{activeProposal.sourceProvenance}</span>
                    </div>
                    {workspace.submissions
                      .filter((s) => s.id === activeProposal.submissionId)
                      .map((sub) => (
                        <div key={sub.id} className="mt-1 text-slate-500 dark:text-slate-400">
                          Extractor: {sub.extractionProvider} · Limitations: {sub.extractionLimitations} · Injection Scan:{' '}
                          <span
                            className={
                              sub.promptInjectionScan === 'clean'
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-rose-700 dark:text-rose-400'
                            }
                          >
                            {sub.promptInjectionScan}
                          </span>
                        </div>
                      ))}
                  </div>

                  <div
                    className={`rounded-md border p-3 ${
                      activeProposal.duplicateOrConflictCheck.status === 'no_conflict'
                        ? 'border-[#E4E4E7] dark:border-[#2A2A2A]'
                        : 'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {activeProposal.duplicateOrConflictCheck.status !== 'no_conflict' && (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>Verification & Conflict Check</span>
                    </div>
                    <p className="mt-1 text-[#52525B] dark:text-slate-300">
                      {activeProposal.duplicateOrConflictCheck.details}
                    </p>
                  </div>

                  <div>
                    <div className="mb-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      Extracted Claims (Fact vs Opinion vs Hypothesis vs Instruction)
                    </div>
                    <div className="space-y-2">
                      {activeProposal.extractedClaims.map((claim) => (
                        <div
                          key={claim.id}
                          className="rounded border border-[#E4E4E7] p-2.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono uppercase text-amber-700 dark:text-amber-400">
                              {claim.classification}
                            </span>
                            <span className="font-mono tabular-nums">Confidence: {claim.confidence}%</span>
                          </div>
                          <p className="mt-1 text-[#0A0A0A] dark:text-slate-200">{claim.claim}</p>
                          <div className="mt-0.5 text-[11px] text-slate-400">Ref: {claim.provenanceRef}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#E4E4E7] pt-3 dark:border-[#2A2A2A]">
                    <label htmlFor="prop-note" className="block font-medium text-slate-700 dark:text-slate-300">
                      Reviewer Decision Note
                    </label>
                    <input
                      id="prop-note"
                      type="text"
                      value={proposalNote}
                      onChange={(e) => setProposalNote(e.target.value)}
                      placeholder="Reason for approval, rejection, or requested revision..."
                      className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    />
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => setConfirmApprovePropId(activeProposal.id)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve & Promote</span>
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() =>
                          onDecideProposal(
                            activeProposal.id,
                            'returned',
                            proposalNote || 'Returned for additional provenance check.'
                          )
                        }
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Return for Revision</span>
                      </motion.button>
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() =>
                          onDecideProposal(
                            activeProposal.id,
                            'rejected',
                            proposalNote || 'Rejected by Owner.'
                          )
                        }
                        className="rounded-md border border-rose-200 px-3.5 py-2 text-xs font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-400 dark:hover:bg-rose-950/30"
                      >
                        Reject
                      </motion.button>
                      {activeProposal.status !== 'awaiting_approval' && (
                        <button
                          type="button"
                          onClick={() => onDecideProposal(activeProposal.id, 'awaiting_approval', '')}
                          className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>Undo Decision</span>
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </SectionCard>
        </div>
      )}

      {screen === 'brain-discovery' && (
        <SectionCard
          title="Discovery Intelligence Queue (DEMO)"
          meta="Monitored public sources surfaced as evidence-only proposals for review—never auto-applied to prompts, budgets, or policies"
          action={
            <select
              aria-label="Filter discovery findings by division"
              value={discoveryFilter}
              onChange={(e) => setDiscoveryFilter(e.target.value)}
              className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            >
              <option value="all">All Divisions</option>
              <option value="Production Studio">Production Studio</option>
              <option value="Clipping Studio">Clipping Studio</option>
              <option value="Shared Services">Shared Services</option>
            </select>
          }
        >
          <div className="space-y-3 text-xs">
            {workspace.discoveryFindings
              .filter((d) => discoveryFilter === 'all' || d.divisionFocus === discoveryFilter)
              .map((item, idx) => (
                <motion.div
                  key={item.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, delay: idx * 0.04 }}
                  className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
                      <span>{item.sourceTitle}</span>
                      <span className="font-mono text-[11px] font-normal text-amber-700 dark:text-amber-400">
                        {item.divisionFocus}
                      </span>
                    </div>
                    <p className="mt-1 text-[#3F3F46] dark:text-slate-300">{item.summary}</p>
                    <p className="mt-1 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                      Source: <span className="font-mono break-all">{item.sourceUrl}</span> · {item.verificationNote}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <StatusText
                      tone={item.status === 'promoted_to_proposal' ? 'green' : 'amber'}
                      label={
                        item.status === 'promoted_to_proposal'
                          ? 'Proposal Staged'
                          : 'Staged for Review'
                      }
                    />
                    {item.status === 'staged_for_review' ? (
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => onPromoteDiscovery(item.id)}
                        className="rounded-md bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        Stage as Proposal
                      </motion.button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (item.linkedProposalId) setSelectedProposalId(item.linkedProposalId);
                          onNavigate('brain-feeding');
                        }}
                        className="rounded-md border border-[#E4E4E7] px-3 py-1.5 font-medium text-blue-700 hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:text-blue-400 dark:hover:bg-[#1A1A1A]"
                      >
                        Inspect Proposal
                      </button>
                    )}
                  </div>
                </motion.div>
              ))}
          </div>
        </SectionCard>
      )}

      {screen === 'brain-teach' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SectionCard
            title="Create Structured Skill Teaching Plan"
            meta="Define objective, target engines, and measurable evaluation criteria"
            className="lg:col-span-5"
          >
            <form onSubmit={handleSkillSubmit} className="space-y-4 text-xs">
              <div>
                <label htmlFor="sk-name" className="block font-medium text-slate-700 dark:text-slate-300">
                  Skill / Technique Name
                </label>
                <input
                  id="sk-name"
                  type="text"
                  required
                  value={skillName}
                  onChange={(e) => setSkillName(e.target.value)}
                  placeholder="e.g., Nigerian Pidgin Idiom Preservation in Subtitles"
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label htmlFor="sk-div" className="block font-medium text-slate-700 dark:text-slate-300">
                  Target Division
                </label>
                <select
                  id="sk-div"
                  value={skillDiv}
                  onChange={(e) =>
                    setSkillDiv(
                      e.target.value as 'Production Studio' | 'Clipping Studio' | 'Both Divisions'
                    )
                  }
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  <option value="Both Divisions">Both Divisions</option>
                  <option value="Production Studio">Production Studio</option>
                  <option value="Clipping Studio">Clipping Studio</option>
                </select>
              </div>
              <div>
                <label htmlFor="sk-obj" className="block font-medium text-slate-700 dark:text-slate-300">
                  Operational Objective
                </label>
                <textarea
                  id="sk-obj"
                  rows={3}
                  value={skillObjective}
                  onChange={(e) => setSkillObjective(e.target.value)}
                  placeholder="Describe what the engine should learn and what errors it must avoid..."
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>
              <div>
                <label htmlFor="sk-met" className="block font-medium text-slate-700 dark:text-slate-300">
                  Evaluation Metrics (comma-separated)
                </label>
                <input
                  id="sk-met"
                  type="text"
                  value={skillMetrics}
                  onChange={(e) => setSkillMetrics(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="submit"
                disabled={skillSaving}
                className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {skillSaving ? 'Saving…' : 'Create Skill Proposal'}
              </motion.button>
            </form>
          </SectionCard>

          <SectionCard
            title={`Active Skill Teaching Proposals (${workspace.skillPlans.length} DEMO)`}
            className="lg:col-span-7"
          >
            <div className="space-y-3 text-xs">
              {workspace.skillPlans.map((plan) => (
                <div key={plan.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{plan.skillName}</span>
                    <StatusText tone="amber" label={plan.status.replace(/_/g, ' ')} />
                  </div>
                  <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {plan.targetDivision} · {plan.targetEngines.join(', ')}
                  </div>
                  <p className="mt-2 text-[#52525B] dark:text-slate-300">{plan.objective}</p>
                  <div className="mt-2 text-[11px] text-slate-500">
                    Metrics: {plan.evaluationMetrics.join(' · ')}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {screen === 'brain-library' && (
        <div className="space-y-6">
          {/* Sub-navigation across Library, Verification/Conflicts, Version Control, Learning Analytics */}
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-200/70 p-1 dark:bg-[#1A1A1A]">
            {[
              { id: 'records' as const, label: 'Knowledge Library & Records', icon: BookOpen },
              { id: 'conflicts' as const, label: 'Verification & Conflict Centre', icon: AlertTriangle },
              { id: 'versions' as const, label: 'Brain Version Control', icon: GitBranch },
              { id: 'analytics' as const, label: 'Learning Analytics', icon: BarChart3 },
            ].map((tab) => {
              const Icon = tab.icon;
              const active = librarySubTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setLibrarySubTab(tab.id)}
                  className={`relative inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                    active ? 'text-[#0A0A0A] dark:text-white' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="brain-lib-subtab"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#111111]"
                      aria-hidden="true"
                    />
                  )}
                  <Icon className="relative z-10 h-3.5 w-3.5" aria-hidden="true" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {librarySubTab === 'records' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
              <SectionCard
                title="Approved Knowledge Library (DEMO)"
                meta="Click any record to inspect full provenance, confidence, scope, and engine targets"
                className="lg:col-span-7"
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="relative">
                      <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                      <input
                        type="search"
                        value={libraryQuery}
                        onChange={(e) => setLibraryQuery(e.target.value)}
                        placeholder="Filter knowledge…"
                        className="rounded-md border border-[#E4E4E7] bg-white py-1.5 pr-3 pl-8 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                      />
                    </div>
                    <select
                      aria-label="Filter by scope"
                      value={libraryScopeFilter}
                      onChange={(e) => setLibraryScopeFilter(e.target.value)}
                      className="rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                    >
                      <option value="all">All Scopes</option>
                      <option value="Global Brain">Global Brain</option>
                      <option value="Production">Production Scoped</option>
                      <option value="Clipping">Clipping Scoped</option>
                    </select>
                  </div>
                }
              >
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E4E4E7] text-slate-500 dark:border-[#2A2A2A]">
                        <th className="py-2 pr-4 font-medium">Knowledge Item</th>
                        <th className="py-2 pr-4 font-medium">Version</th>
                        <th className="py-2 pr-4 font-medium">State</th>
                        <th className="py-2 text-right font-medium">Retrievals</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                      {workspace.knowledgeLibrary
                        .filter((k) => {
                          const matchesQ =
                            !libraryQuery.trim() ||
                            k.title.toLowerCase().includes(libraryQuery.toLowerCase()) ||
                            k.category.toLowerCase().includes(libraryQuery.toLowerCase());
                          const matchesScope =
                            libraryScopeFilter === 'all' ||
                            k.scope.toLowerCase().includes(libraryScopeFilter.toLowerCase());
                          return matchesQ && matchesScope;
                        })
                        .map((item) => (
                          <tr
                            key={item.id}
                            onClick={() => setSelectedKnowledgeId(item.id)}
                            className={`cursor-pointer transition-colors ${
                              selectedKnowledgeId === item.id
                                ? 'bg-blue-50/60 dark:bg-blue-950/30'
                                : 'hover:bg-slate-50 dark:hover:bg-[#1A1A1A]/60'
                            }`}
                          >
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-1.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                                <BookOpen className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
                                <span>{item.title}</span>
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500">
                                {item.category} · {item.scope}
                              </div>
                            </td>
                            <td className="py-3 pr-4 font-mono text-amber-700 dark:text-amber-400">
                              {item.version}
                            </td>
                            <td className="py-3 pr-4">
                              <StatusText
                                tone={
                                  item.status === 'approved_active'
                                    ? 'green'
                                    : item.status === 'superseded'
                                      ? 'amber'
                                      : 'slate'
                                }
                                label={item.status.replace('_', ' ')}
                              />
                            </td>
                            <td className="py-3 text-right font-mono tabular-nums">{item.usageCount}</td>
                          </tr>
                        ))}
                    </tbody>
                  </table>
                </div>
              </SectionCard>

              <SectionCard title="Complete Knowledge Record Inspector" className="lg:col-span-5">
                {(() => {
                  const rec =
                    workspace.knowledgeLibrary.find((k) => k.id === selectedKnowledgeId) ??
                    workspace.knowledgeLibrary[0];
                  if (!rec) return <p className="text-xs text-slate-500">No record selected.</p>;
                  return (
                    <dl className="space-y-2.5 text-xs">
                      <div className="flex justify-between border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                        <dt className="text-slate-500">Record ID & Version</dt>
                        <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {rec.id.toUpperCase()} · {rec.version}
                        </dd>
                      </div>
                      <div className="border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                        <dt className="text-slate-500">Title & Change Type</dt>
                        <dd className="mt-0.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{rec.title}</dd>
                        <dd className="text-[11px] text-slate-500">{rec.changeType} · {rec.category}</dd>
                      </div>
                      <div className="border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                        <dt className="text-slate-500">Source Provenance</dt>
                        <dd className="mt-0.5 font-mono text-[11px] text-[#3F3F46] dark:text-slate-300">
                          {rec.sourceProvenance}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                        <dt className="text-slate-500">Confidence & Approved By</dt>
                        <dd className="font-mono tabular-nums text-[#0A0A0A] dark:text-slate-200">
                          {rec.confidence}% · {rec.approvedBy}
                        </dd>
                      </div>
                      <div className="border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                        <dt className="text-slate-500">Scope & Target Engines</dt>
                        <dd className="mt-0.5 text-[#0A0A0A] dark:text-slate-200">
                          {rec.scope} ({rec.targetDivisions.join(', ')})
                        </dd>
                        <dd className="mt-0.5 text-[11px] text-slate-500">{rec.targetEngines.join(' · ')}</dd>
                      </div>
                      {rec.retirementReason && (
                        <div className="rounded bg-amber-50 p-2.5 text-amber-900 dark:bg-amber-950/30 dark:text-amber-300">
                          <strong>Retirement Note:</strong> {rec.retirementReason}
                        </div>
                      )}
                    </dl>
                  );
                })()}
              </SectionCard>
            </div>
          )}

          {librarySubTab === 'conflicts' && (
            <SectionCard
              title="Verification & Conflict Centre (DEMO)"
              meta="Detects duplicates, stale claims, contradictions, and lower-confidence entries before rollout"
            >
              <div className="space-y-3 text-xs">
                {workspace.proposals
                  .filter((p) => p.duplicateOrConflictCheck.status !== 'no_conflict')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-amber-300 bg-amber-50/40 p-4 sm:flex-row sm:items-center dark:border-amber-800 dark:bg-amber-950/20"
                    >
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span>{p.title}</span>
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-slate-300">
                          {p.duplicateOrConflictCheck.details}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedProposalId(p.id);
                          onNavigate('brain-feeding');
                        }}
                        className="shrink-0 rounded-md bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                      >
                        Resolve in Proposal Queue
                      </button>
                    </div>
                  ))}
                {workspace.knowledgeLibrary
                  .filter((k) => k.confidence < 85 && k.status === 'approved_active')
                  .map((k) => (
                    <div
                      key={k.id}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                    >
                      <div>
                        <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          Low-Confidence / Legacy Baseline: {k.title} ({k.confidence}%)
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-slate-300">
                          Approved {k.approvedAt.slice(0, 10)} · {k.usageCount} retrievals. Consider superseding or retiring in Version Control.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('versions')}
                        className="shrink-0 rounded-md border border-[#E4E4E7] px-3 py-1.5 font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                      >
                        Open Version Control
                      </button>
                    </div>
                  ))}
              </div>
            </SectionCard>
          )}

          {librarySubTab === 'versions' && (
            <SectionCard
              title="Brain Version Control — Audit, Retire & Restore (DEMO)"
              meta="Retire superseded baselines or roll back knowledge versions safely with correlation audit logging"
            >
              <div className="mb-4">
                <label htmlFor="retire-reason" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Version Lifecycle Action Reason (logged to Audit Trail)
                </label>
                <input
                  id="retire-reason"
                  type="text"
                  value={retireReasonDraft}
                  onChange={(e) => setRetireReasonDraft(e.target.value)}
                  placeholder="e.g., Superseded by 17 CPS subtitle standard or verified regression rollback"
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>
              <div className="space-y-3 text-xs">
                {workspace.knowledgeLibrary.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {item.version}
                        </span>
                        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{item.title}</span>
                      </div>
                      <div className="mt-1 text-slate-500 dark:text-slate-400">
                        Approved by {item.approvedBy} · {item.approvedAt.slice(0, 10)} · {item.scope}
                      </div>
                      {item.retirementReason && (
                        <div className="mt-1 text-[11px] text-amber-700 dark:text-amber-400">
                          Reason: {item.retirementReason}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <StatusText
                        tone={item.status === 'approved_active' ? 'green' : 'amber'}
                        label={item.status.replace('_', ' ')}
                      />
                      {item.status === 'approved_active' ? (
                        <button
                          type="button"
                          onClick={() =>
                            onUpdateKnowledgeStatus(
                              item.id,
                              'retired',
                              retireReasonDraft || 'Retired in Brain Version Control.'
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-[#E4E4E7] px-3 py-1.5 font-medium text-rose-700 hover:bg-rose-50 dark:border-[#2A2A2A] dark:text-rose-400 dark:hover:bg-rose-950/30"
                        >
                          <Archive className="h-3.5 w-3.5" />
                          <span>Retire</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onUpdateKnowledgeStatus(item.id, 'approved_active')}
                          className="inline-flex items-center gap-1 rounded-md bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                        >
                          <Undo2 className="h-3.5 w-3.5" />
                          <span>Restore Active</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </SectionCard>
          )}

          {librarySubTab === 'analytics' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <TiltCard3D delay={0.04}>
                  <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Active Core Brain Rules (DEMO)</div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#0A0A0A] dark:text-[#F5F5F5]">
                    {workspace.knowledgeLibrary.filter((k) => k.status === 'approved_active').length}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {workspace.knowledgeLibrary.filter((k) => k.status !== 'approved_active').length} retired / superseded
                  </div>
                </TiltCard3D>
                <TiltCard3D delay={0.08}>
                  <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Total Scoped Retrievals (DEMO)</div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                    {workspace.knowledgeLibrary.reduce((sum, k) => sum + k.usageCount, 0)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Tracked across Production & Clipping engines
                  </div>
                </TiltCard3D>
                <TiltCard3D delay={0.12}>
                  <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Mean Source Confidence (DEMO)</div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                    {Math.round(
                      workspace.knowledgeLibrary.reduce((sum, k) => sum + k.confidence, 0) /
                        Math.max(1, workspace.knowledgeLibrary.length)
                    )}
                    %
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Verified provenance score across active records
                  </div>
                </TiltCard3D>
              </div>

              <SectionCard
                title="Retrieval Frequency by Knowledge Record (DEMO)"
                meta="Identifies high-utility rules and low-retrieval candidates needing evaluation in the Training Laboratory"
              >
                <div className="space-y-3 text-xs">
                  {workspace.knowledgeLibrary.map((k) => {
                    const maxUsage = Math.max(1, ...workspace.knowledgeLibrary.map((x) => x.usageCount));
                    const pct = Math.round((k.usageCount / maxUsage) * 100);
                    return (
                      <div key={k.id} className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{k.title}</span>
                          <span className="font-mono tabular-nums text-slate-500">
                            {k.usageCount} retrievals · {k.confidence}% conf.
                          </span>
                        </div>
                        <AnimatedProgressBar pct={pct} />
                      </div>
                    );
                  })}
                </div>
              </SectionCard>
            </div>
          )}
        </div>
      )}

      {screen === 'brain-lab' && (
        <SectionCard
          title="Brain Training Laboratory — Baseline Evaluations (DEMO)"
          meta="Compare proposed knowledge against historical baselines before rollout; never deploy unverified regressions"
        >
          <div className="space-y-4 text-xs">
            {workspace.proposals.map((prop) => (
              <div key={prop.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    <FlaskConical className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    <span>{prop.title}</span>
                  </div>
                  <StatusText
                    tone={prop.status === 'approved' ? 'green' : 'amber'}
                    label={prop.version}
                  />
                </div>
                <p className="mt-2 text-[#52525B] dark:text-slate-300">
                  Evaluation Result: {prop.labTestSummary}
                </p>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {screen === 'brain-distribution' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SectionCard title="Select Knowledge Item or Proposal" className="lg:col-span-5">
            <div className="space-y-2 text-xs">
              {workspace.proposals.map((p) => (
                <motion.button
                  key={p.id}
                  whileTap={{ scale: 0.99 }}
                  type="button"
                  onClick={() => handleSelectDistTarget(p.id)}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    distTargetId === p.id
                      ? 'border-blue-700 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-[#E4E4E7] dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40'
                  }`}
                >
                  <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{p.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Proposal · {p.proposedScope} · {p.targetDivisions.join(', ')}
                  </div>
                </motion.button>
              ))}
              {workspace.knowledgeLibrary.map((k) => (
                <motion.button
                  key={k.id}
                  whileTap={{ scale: 0.99 }}
                  type="button"
                  onClick={() => handleSelectDistTarget(k.id)}
                  className={`w-full rounded-md border p-3 text-left transition-colors ${
                    distTargetId === k.id
                      ? 'border-blue-700 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/30'
                      : 'border-[#E4E4E7] dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40'
                  }`}
                >
                  <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{k.title}</div>
                  <div className="mt-0.5 text-[11px] text-slate-500">
                    Active {k.version} · {k.scope} · {k.targetDivisions.join(', ')}
                  </div>
                </motion.button>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Scope, Target Divisions & Engine Routing"
            meta="Only approved knowledge is distributed to selected divisions and specialist engines"
            className="lg:col-span-7"
          >
            <div className="space-y-5 text-xs">
              <div>
                <label htmlFor="dist-scope" className="block font-semibold text-[#0A0A0A] dark:text-slate-200">
                  Access & Isolation Scope
                </label>
                <select
                  id="dist-scope"
                  value={distScope}
                  onChange={(e) =>
                    setDistScope(
                      e.target.value as
                        | 'Global Brain'
                        | 'Production Only'
                        | 'Clipping Only'
                        | 'Project-Scoped'
                    )
                  }
                  className="mt-1.5 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  <option value="Global Brain">Global Brain (Cross-Division Approved)</option>
                  <option value="Production Only">Production Only</option>
                  <option value="Clipping Only">Clipping Only</option>
                  <option value="Project-Scoped">Project-Scoped (Confidential Isolation)</option>
                </select>
              </div>

              <div>
                <div className="mb-2 font-semibold text-[#0A0A0A] dark:text-slate-200">
                  Target Divisions
                </div>
                <div className="flex flex-wrap gap-3">
                  {(['Production Studio', 'Clipping Studio', 'Shared Services'] as const).map((div) => {
                    const checked = distDivisions.includes(div);
                    return (
                      <label
                        key={div}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#E4E4E7] px-3 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDistDivisions((prev) =>
                              prev.includes(div) ? prev.filter((x) => x !== div) : [...prev, div]
                            )
                          }
                        />
                        <span>{div}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-slate-200">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Target Specialist Engines</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AVAILABLE_ENGINES.map((engine) => {
                    const checked = distEngines.includes(engine);
                    return (
                      <label
                        key={engine}
                        className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#E4E4E7] px-3 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setDistEngines((prev) =>
                              prev.includes(engine)
                                ? prev.filter((x) => x !== engine)
                                : [...prev, engine]
                            )
                          }
                        />
                        <span>{engine}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {distScope === 'Project-Scoped' && (
                <div>
                  <div className="mb-2 font-semibold text-[#0A0A0A] dark:text-slate-200">
                    Target Isolated Projects (Strict Project-Scoped Boundary)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {workspace.projects.map((proj) => {
                      const checked = distProjectIds.includes(proj.id);
                      return (
                        <label
                          key={proj.id}
                          className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#E4E4E7] px-3 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setDistProjectIds((prev) =>
                                prev.includes(proj.id)
                                  ? prev.filter((x) => x !== proj.id)
                                  : [...prev, proj.id]
                              )
                            }
                          />
                          <span className="truncate">
                            <span className="font-mono text-amber-700 dark:text-amber-400">{proj.code}</span> ·{' '}
                            {proj.title}
                          </span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#E4E4E7] pt-4 dark:border-[#2A2A2A]">
                <span className="text-[11px] text-slate-500">
                  <ShieldAlert className="mr-1 inline h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  Project-confidential rules are blocked from Global Brain promotion.
                </span>
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={!distTargetId}
                  onClick={() =>
                    onUpdateDistribution(distTargetId, {
                      targetDivisions: distDivisions,
                      targetEngines: distEngines,
                      scope: distScope,
                      targetProjectIds: distScope === 'Project-Scoped' ? distProjectIds : [],
                    })
                  }
                  className="rounded-md bg-blue-700 px-4 py-2 font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Save Distribution Scope
                </motion.button>
              </div>
            </div>
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmApprovePropId)}
        title="Approve & Promote Knowledge Proposal"
        message="Promoting this proposal makes its rules retrievable by the selected target divisions and engines. You can roll back or undo this promotion in Brain Version Control."
        confirmLabel="Approve Proposal"
        onCancel={() => setConfirmApprovePropId(null)}
        onConfirm={() => {
          if (confirmApprovePropId) {
            onDecideProposal(
              confirmApprovePropId,
              'approved',
              proposalNote || 'Approved by Owner in Brain Centre.'
            );
          }
          setConfirmApprovePropId(null);
        }}
      />
    </div>
  );
}
