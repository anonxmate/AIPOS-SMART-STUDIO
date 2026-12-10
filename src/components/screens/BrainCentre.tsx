import React, { useEffect, useState } from 'react';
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
  GraduationCap,
  Pause,
  Play,
  RotateCcw,
  Search,
  Send,
  ShieldAlert,
  SlidersHorizontal,
  Sparkles,
  Undo2,
  Upload,
} from 'lucide-react';
import type {
  AutoLearnerConfig,
  KnowledgeLibraryItem,
  KnowledgeProposal,
  LearningCourseSourceType,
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
  'SEO & Organic Growth Lead',
  'Content Studio Distribution',
  'Quality & Rights Gate',
];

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
  onIngestCourse,
  onToggleCourseStatus,
  onApplyCourseToBrain,
  onRunLearningCycle,
  onUpdateAutoLearnerConfig,
}: {
  screen:
    | 'brain-home'
    | 'brain-feeding'
    | 'brain-discovery'
    | 'brain-teach'
    | 'brain-library'
    | 'brain-lab'
    | 'brain-distribution';
  workspace: WorkspaceSnapshot;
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
  onIngestCourse: (payload: {
    title: string;
    sourceType: LearningCourseSourceType;
    url?: string;
    content?: string;
    divisionFocus: 'Production Studio' | 'Clipping Studio' | 'Both Divisions';
    mode: 'demo' | 'gemini';
  }) => Promise<void>;
  onToggleCourseStatus: (courseId: string) => Promise<void>;
  onApplyCourseToBrain: (courseId: string) => Promise<void>;
  onRunLearningCycle: (payload: {
    courseId?: string;
    lessonId?: string;
    mode: 'demo' | 'gemini';
    completeCourse?: boolean;
  }) => Promise<void>;
  onUpdateAutoLearnerConfig: (payload: Partial<AutoLearnerConfig>) => Promise<void>;
}) {
  const [inputType, setInputType] = useState<'text' | 'url' | 'file'>('text');
  const [feedingTab, setFeedingTab] = useState<'course_doc' | 'single_claim'>('course_doc');
  const [courseSourceType, setCourseSourceType] = useState<LearningCourseSourceType>('online_course_url');
  const [courseTitle, setCourseTitle] = useState('');
  const [courseUrl, setCourseUrl] = useState('');
  const [courseContent, setCourseContent] = useState('');
  const [courseDivision, setCourseDivision] = useState<'Production Studio' | 'Clipping Studio' | 'Both Divisions'>('Both Divisions');
  const [courseLoading, setCourseLoading] = useState(false);
  const [courseError, setCourseError] = useState<string | null>(null);
  const [practiceBusyId, setPracticeBusyId] = useState<string | null>(null);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(
    workspace.learningCourses[0]?.id ?? ''
  );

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

  const totalLessons = workspace.learningCourses.reduce((s, c) => s + c.lessons.length, 0);
  const masteredLessons = workspace.learningCourses.reduce(
    (s, c) => s + c.lessons.filter((l) => l.status === 'mastered').length,
    0
  );
  const remainingLessons = Math.max(0, totalLessons - masteredLessons);
  const activeCourse =
    workspace.learningCourses.find((c) => c.id === selectedCourseId) ?? workspace.learningCourses[0];

  useEffect(() => {
    if (!workspace.autoLearnerConfig.enabled || remainingLessons === 0) return;
    const timer = window.setInterval(() => {
      void onRunLearningCycle({
        mode:
          workspace.autoLearnerConfig.preferredMode === 'gemini' && workspace.geminiServerConfigured
            ? 'gemini'
            : 'demo',
      });
    }, 16000);
    return () => window.clearInterval(timer);
  }, [
    workspace.autoLearnerConfig.enabled,
    workspace.autoLearnerConfig.preferredMode,
    workspace.geminiServerConfigured,
    remainingLessons,
    onRunLearningCycle,
  ]);

  const handleCourseFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setCourseTitle((prev) => prev || file.name.replace(/\.[^.]+$/, ''));
    setCourseUrl(`doc://${file.name}`);
    if (file.type.startsWith('text/') || /\.(txt|md|csv|json|srt|vtt)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setCourseContent(reader.result.slice(0, 14000));
        }
      };
      reader.readAsText(file);
    } else {
      setCourseContent(
        `Uploaded file "${file.name}" (${(file.size / 1024).toFixed(1)} KB). Summarize or paste the key course modules below so AIPOS can build step-by-step practice drills.`
      );
    }
  };

  const handleCourseSubmit = async (mode: 'demo' | 'gemini') => {
    setCourseError(null);
    setCourseLoading(true);
    try {
      await onIngestCourse({
        title: courseTitle.trim(),
        sourceType: courseSourceType,
        url: courseUrl.trim() || undefined,
        content: courseContent.trim() || undefined,
        divisionFocus: courseDivision,
        mode,
      });
      setCourseTitle('');
      setCourseUrl('');
      setCourseContent('');
    } catch (err) {
      setCourseError(err instanceof Error ? err.message : 'Unable to ingest course material.');
    } finally {
      setCourseLoading(false);
    }
  };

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
                className="rounded-md border border-[#E2E5EA] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200 dark:hover:bg-[#1E293B]"
              >
                Distribution Rules
              </motion.button>
            )}
          </div>
        }
      />

      {/* Autonomous Learning Center Autopilot Bar */}
      {(screen === 'brain-home' || screen === 'brain-feeding' || screen === 'brain-lab') && (
        <SectionCard
          title="Autonomous Learning & Self-Practice Autopilot (DEMO)"
          meta={workspace.autoLearnerConfig.activeStatusSummary}
          action={
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  void onUpdateAutoLearnerConfig({
                    enabled: !workspace.autoLearnerConfig.enabled,
                  })
                }
                className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  workspace.autoLearnerConfig.enabled
                    ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                    : 'border-[#E2E5EA] bg-white text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200'
                }`}
              >
                {workspace.autoLearnerConfig.enabled ? (
                  <>
                    <Pause className="h-3.5 w-3.5" />
                    <span>Auto-Learn Active (16s loop)</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" />
                    <span>Enable Auto-Learn Mode</span>
                  </>
                )}
              </button>
              <button
                type="button"
                disabled={practiceBusyId === 'global-cycle' || remainingLessons === 0}
                onClick={async () => {
                  setPracticeBusyId('global-cycle');
                  try {
                    await onRunLearningCycle({
                      mode:
                        workspace.autoLearnerConfig.preferredMode === 'gemini' &&
                        workspace.geminiServerConfigured
                          ? 'gemini'
                          : 'demo',
                    });
                  } finally {
                    setPracticeBusyId(null);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>
                  {practiceBusyId === 'global-cycle'
                    ? 'Studying & Practicing…'
                    : remainingLessons > 0
                      ? 'Study & Practice Next Module'
                      : 'All Modules Mastered'}
                </span>
              </button>
            </div>
          }
        >
          <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-4">
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Courses & Docs</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {workspace.learningCourses.length} enrolled
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {workspace.learningCourses.filter((c) => c.status === 'mastered').length} mastered
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Lesson Mastery Progress</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                {masteredLessons} / {totalLessons}
              </div>
              <AnimatedProgressBar
                pct={totalLessons > 0 ? Math.round((masteredLessons / totalLessons) * 100) : 0}
                className="mt-1.5"
              />
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Self-Practice Cycles Logged</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {workspace.practiceRuns.length} runs
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                Zero regressions allowed
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Live Playbook Applications</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {workspace.knowledgeLibrary.reduce((s, k) => s + k.usageCount, 0)} uses
              </div>
              <label className="mt-0.5 inline-flex cursor-pointer items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                <input
                  type="checkbox"
                  checked={workspace.autoLearnerConfig.autoApplyVerifiedRules}
                  onChange={() =>
                    void onUpdateAutoLearnerConfig({
                      autoApplyVerifiedRules: !workspace.autoLearnerConfig.autoApplyVerifiedRules,
                    })
                  }
                />
                <span>Auto-apply safe rules</span>
              </label>
            </div>
          </div>
        </SectionCard>
      )}

      {screen === 'brain-home' && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <TiltCard3D delay={0.04}>
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                1. Knowledge Update
              </h2>
              <p className="mt-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Adds a fact, online course, doc manual, technique, or source-backed guidance. Control: validate provenance, scan untrusted text, version, and distribute by scope.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.08}>
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                2. Autonomous Study & Practice
              </h2>
              <p className="mt-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Breaks courses into sequential modules, runs before/after studio practice drills, inspects regressions, and activates verified playbooks across Production, Clipping & SEO.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.12}>
              <h2 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                3. System Capability Boundary
              </h2>
              <p className="mt-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                Autonomous learning improves creative & SEO craft cleanly, while human approval remains mandatory for security rules, budgets, rights holds, and external publication.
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
                  className="rounded border border-[#E2E5EA] px-2.5 py-2 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                >
                  <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">{idx + 1}.</span>{' '}
                  <span className="font-medium text-[#111827] dark:text-slate-200">{step}</span>
                </motion.li>
              ))}
            </ol>
          </SectionCard>
        </>
      )}

      {/* Prototypes (a), (b), (c) + Online Courses & Docs Curriculum Intake */}
      {(screen === 'brain-feeding' || screen === 'brain-home') && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <SectionCard
            delay={0.18}
            title="Feed Courses, Online Docs, or Single Claims"
            meta="All remote URLs and uploads are treated as untrusted input, filtered against prompt injection, and broken into practice modules"
            className="lg:col-span-5"
            action={
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 dark:bg-[#172030]">
                <button
                  type="button"
                  onClick={() => setFeedingTab('course_doc')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    feedingTab === 'course_doc'
                      ? 'bg-white text-[#111827] shadow-sm dark:bg-[#121824] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Courses & Docs
                </button>
                <button
                  type="button"
                  onClick={() => setFeedingTab('single_claim')}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                    feedingTab === 'single_claim'
                      ? 'bg-white text-[#111827] shadow-sm dark:bg-[#121824] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Single Claim
                </button>
              </div>
            }
          >
            {feedingTab === 'course_doc' ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-1.5 rounded-md bg-slate-100 p-1 dark:bg-[#172030]">
                  {(
                    [
                      { id: 'online_course_url', label: 'Online Course URL' },
                      { id: 'documentation_url', label: 'Online Docs URL' },
                      { id: 'uploaded_doc', label: 'Upload Doc File' },
                      { id: 'manual_curriculum', label: 'Paste Syllabus' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setCourseSourceType(item.id)}
                      className={`rounded px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        courseSourceType === item.id
                          ? 'bg-white text-[#111827] shadow-sm dark:bg-[#121824] dark:text-white'
                          : 'text-slate-600 dark:text-slate-400'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                <div>
                  <label htmlFor="crs-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Course or Documentation Title (auto-detected on URL if blank)
                  </label>
                  <input
                    id="crs-title"
                    type="text"
                    value={courseTitle}
                    onChange={(e) => setCourseTitle(e.target.value)}
                    placeholder="e.g., YouTube Organic Packaging & Hook Retention Course"
                    className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                  />
                </div>

                {(courseSourceType === 'online_course_url' || courseSourceType === 'documentation_url') && (
                  <div>
                    <label htmlFor="crs-url" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Public Course / Documentation Web Address (https://)
                    </label>
                    <input
                      id="crs-url"
                      type="url"
                      value={courseUrl}
                      onChange={(e) => setCourseUrl(e.target.value)}
                      placeholder="https://example.org/docs/video-storytelling-guide"
                      className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                    />
                    <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Server fetches public text safely (private network URLs blocked) or uses optional pasted notes below.
                    </p>
                  </div>
                )}

                {courseSourceType === 'uploaded_doc' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Upload Documentation / Guide (.txt, .md, .srt, .vtt, .json)
                    </label>
                    <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#E2E5EA] px-4 py-3 text-xs text-slate-600 transition-colors hover:border-blue-600 dark:border-[#1F2A3C] dark:text-slate-300 dark:hover:border-blue-500">
                      <Upload className="h-4 w-4" />
                      <span>{courseUrl || 'Select course notes, markdown docs, or transcript'}</span>
                      <input type="file" className="sr-only" onChange={handleCourseFileAttach} />
                    </label>
                  </div>
                )}

                <div>
                  <label htmlFor="crs-div" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Target Studio Divisions
                  </label>
                  <select
                    id="crs-div"
                    value={courseDivision}
                    onChange={(e) =>
                      setCourseDivision(
                        e.target.value as 'Production Studio' | 'Clipping Studio' | 'Both Divisions'
                      )
                    }
                    className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                  >
                    <option value="Both Divisions">Both Divisions + Content Studio & SEO</option>
                    <option value="Production Studio">Production Studio (Scripts, Docs, Cartoons, Real Estate)</option>
                    <option value="Clipping Studio">Clipping Studio (Hooks, Reactions, Moments)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="crs-notes" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    {courseSourceType === 'online_course_url' || courseSourceType === 'documentation_url'
                      ? 'Optional Excerpt / Syllabus Override (leave blank to fetch URL directly)'
                      : 'Course Lessons, Documentation, or Guide Content'}
                  </label>
                  <textarea
                    id="crs-notes"
                    rows={4}
                    value={courseContent}
                    onChange={(e) => setCourseContent(e.target.value)}
                    placeholder="Paste lesson modules, documentation rules, or SEO/production techniques for AIPOS to study and practice automatically..."
                    className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                  />
                </div>

                {courseError && (
                  <div className="rounded-md border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                    {courseError}
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    disabled={
                      courseLoading ||
                      (!courseUrl.trim() && courseContent.trim().length < 15)
                    }
                    onClick={() => handleCourseSubmit('demo')}
                    className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E5EA] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-40 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]"
                  >
                    <GraduationCap className="h-3.5 w-3.5" />
                    <span>{courseLoading ? 'Building Lessons…' : 'Ingest & Build Practice Modules'}</span>
                  </motion.button>
                  <motion.button
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    disabled={
                      courseLoading ||
                      (!courseUrl.trim() && courseContent.trim().length < 15)
                    }
                    onClick={() => handleCourseSubmit('gemini')}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <span>
                      {workspace.geminiServerConfigured
                        ? 'Ingest via Server Gemini'
                        : 'Server Gemini (Key Unset)'}
                    </span>
                  </motion.button>
                </div>
              </div>
            ) : (
            <div className="space-y-4">
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 dark:bg-[#172030]">
                {(['text', 'url', 'file'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInputType(t)}
                    className={`relative flex-1 rounded px-3 py-1.5 text-xs font-medium capitalize ${
                      inputType === t
                        ? 'text-[#111827] dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {inputType === t && (
                      <motion.div
                        layoutId="brain-input-type"
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#121824]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                    className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                  />
                </div>
              )}

              {inputType === 'file' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Attach Document / Transcript
                  </label>
                  <label className="mt-1 flex cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed border-[#E2E5EA] px-4 py-3 text-xs text-slate-600 transition-colors hover:border-blue-600 dark:border-[#1F2A3C] dark:text-slate-300 dark:hover:border-blue-500">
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E5EA] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50 disabled:opacity-40 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{feedLoading ? 'Extracting…' : 'Submit via Demo Parser'}</span>
                </motion.button>
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  disabled={feedLoading || !feedTitle.trim() || feedContent.trim().length < 10}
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
            )}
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
                      ? 'border-blue-700 bg-blue-50/50 text-[#111827] dark:border-blue-500 dark:bg-blue-950/30 dark:text-[#F3F4F6]'
                      : 'border-[#E2E5EA] text-slate-600 hover:border-slate-300 dark:border-[#1F2A3C] dark:text-slate-300'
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
                  className="space-y-4 border-t border-[#E2E5EA] pt-4 text-xs dark:border-[#1F2A3C]"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-slate-500 dark:text-slate-400">
                        {activeProposal.changeType} · {activeProposal.category} · {activeProposal.proposedScope}
                      </div>
                      <h3 className="mt-0.5 text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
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

                  <div className="rounded-md border border-[#E2E5EA] p-3 dark:border-[#1F2A3C] dark:bg-[#172030]/40">
                    <div className="font-semibold text-[#111827] dark:text-slate-200">
                      Source Provenance & Extraction Limitations
                    </div>
                    <div className="mt-1 text-[#4B5563] dark:text-slate-300">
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
                        ? 'border-[#E2E5EA] dark:border-[#1F2A3C]'
                        : 'border-amber-300 bg-amber-50/50 dark:border-amber-800 dark:bg-amber-950/20'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      {activeProposal.duplicateOrConflictCheck.status !== 'no_conflict' && (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                      )}
                      <span>Verification & Conflict Check</span>
                    </div>
                    <p className="mt-1 text-[#4B5563] dark:text-slate-300">
                      {activeProposal.duplicateOrConflictCheck.details}
                    </p>
                  </div>

                  <div>
                    <div className="mb-2 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      Extracted Claims (Fact vs Opinion vs Hypothesis vs Instruction)
                    </div>
                    <div className="space-y-2">
                      {activeProposal.extractedClaims.map((claim) => (
                        <div
                          key={claim.id}
                          className="rounded border border-[#E2E5EA] p-2.5 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                        >
                          <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                            <span className="font-mono uppercase text-amber-700 dark:text-amber-400">
                              {claim.classification}
                            </span>
                            <span className="font-mono tabular-nums">Confidence: {claim.confidence}%</span>
                          </div>
                          <p className="mt-1 text-[#111827] dark:text-slate-200">{claim.claim}</p>
                          <div className="mt-0.5 text-[11px] text-slate-400">Ref: {claim.provenanceRef}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="border-t border-[#E2E5EA] pt-3 dark:border-[#1F2A3C]">
                    <label htmlFor="prop-note" className="block font-medium text-slate-700 dark:text-slate-300">
                      Reviewer Decision Note
                    </label>
                    <input
                      id="prop-note"
                      type="text"
                      value={proposalNote}
                      onChange={(e) => setProposalNote(e.target.value)}
                      placeholder="Reason for approval, rejection, or requested revision..."
                      className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                        className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E5EA] px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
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
              className="rounded-md border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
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
                  className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2E5EA] p-4 sm:flex-row sm:items-center dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      <Globe className="h-3.5 w-3.5 shrink-0 text-blue-700 dark:text-blue-400" />
                      <span>{item.sourceTitle}</span>
                      <span className="font-mono text-[11px] font-normal text-amber-700 dark:text-amber-400">
                        {item.divisionFocus}
                      </span>
                    </div>
                    <p className="mt-1 text-[#374151] dark:text-slate-300">{item.summary}</p>
                    <p className="mt-1 text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                      Source: <span className="font-mono">{item.sourceUrl}</span> · {item.verificationNote}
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
                        className="rounded-md border border-[#E2E5EA] px-3 py-1.5 font-medium text-blue-700 hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:text-blue-400 dark:hover:bg-[#172030]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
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
                <div key={plan.id} className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{plan.skillName}</span>
                    <StatusText tone="amber" label={plan.status.replace(/_/g, ' ')} />
                  </div>
                  <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                    {plan.targetDivision} · {plan.targetEngines.join(', ')}
                  </div>
                  <p className="mt-2 text-[#4B5563] dark:text-slate-300">{plan.objective}</p>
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
          <div className="flex flex-wrap items-center gap-1 rounded-md bg-slate-200/70 p-1 dark:bg-[#172030]">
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
                    active ? 'text-[#111827] dark:text-white' : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {active && (
                    <motion.div
                      layoutId="brain-lib-subtab"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#121824]"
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
                        className="rounded-md border border-[#E2E5EA] bg-white py-1.5 pr-3 pl-8 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
                      />
                    </div>
                    <select
                      aria-label="Filter by scope"
                      value={libraryScopeFilter}
                      onChange={(e) => setLibraryScopeFilter(e.target.value)}
                      className="rounded-md border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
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
                      <tr className="border-b border-[#E2E5EA] text-slate-500 dark:border-[#1F2A3C]">
                        <th className="py-2 pr-4 font-medium">Knowledge Item</th>
                        <th className="py-2 pr-4 font-medium">Version</th>
                        <th className="py-2 pr-4 font-medium">State</th>
                        <th className="py-2 text-right font-medium">Retrievals</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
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
                                : 'hover:bg-slate-50 dark:hover:bg-[#172030]/60'
                            }`}
                          >
                            <td className="py-3 pr-4">
                              <div className="flex items-center gap-1.5 font-medium text-[#111827] dark:text-[#F3F4F6]">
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
                      <div className="flex justify-between border-b border-[#E2E5EA]/70 pb-2 dark:border-[#1F2A3C]">
                        <dt className="text-slate-500">Record ID & Version</dt>
                        <dd className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {rec.id.toUpperCase()} · {rec.version}
                        </dd>
                      </div>
                      <div className="border-b border-[#E2E5EA]/70 pb-2 dark:border-[#1F2A3C]">
                        <dt className="text-slate-500">Title & Change Type</dt>
                        <dd className="mt-0.5 font-semibold text-[#111827] dark:text-[#F3F4F6]">{rec.title}</dd>
                        <dd className="text-[11px] text-slate-500">{rec.changeType} · {rec.category}</dd>
                      </div>
                      <div className="border-b border-[#E2E5EA]/70 pb-2 dark:border-[#1F2A3C]">
                        <dt className="text-slate-500">Source Provenance</dt>
                        <dd className="mt-0.5 font-mono text-[11px] text-[#374151] dark:text-slate-300">
                          {rec.sourceProvenance}
                        </dd>
                      </div>
                      <div className="flex justify-between border-b border-[#E2E5EA]/70 pb-2 dark:border-[#1F2A3C]">
                        <dt className="text-slate-500">Confidence & Approved By</dt>
                        <dd className="font-mono tabular-nums text-[#111827] dark:text-slate-200">
                          {rec.confidence}% · {rec.approvedBy}
                        </dd>
                      </div>
                      <div className="border-b border-[#E2E5EA]/70 pb-2 dark:border-[#1F2A3C]">
                        <dt className="text-slate-500">Scope & Target Engines</dt>
                        <dd className="mt-0.5 text-[#111827] dark:text-slate-200">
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
                        <div className="flex items-center gap-1.5 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span>{p.title}</span>
                        </div>
                        <p className="mt-1 text-[#4B5563] dark:text-slate-300">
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
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2E5EA] p-4 sm:flex-row sm:items-center dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                    >
                      <div>
                        <div className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          Low-Confidence / Legacy Baseline: {k.title} ({k.confidence}%)
                        </div>
                        <p className="mt-1 text-[#4B5563] dark:text-slate-300">
                          Approved {k.approvedAt.slice(0, 10)} · {k.usageCount} retrievals. Consider superseding or retiring in Version Control.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setLibrarySubTab('versions')}
                        className="shrink-0 rounded-md border border-[#E2E5EA] px-3 py-1.5 font-medium text-[#111827] hover:bg-slate-50 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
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
                  className="mt-1 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                />
              </div>
              <div className="space-y-3 text-xs">
                {workspace.knowledgeLibrary.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-col justify-between gap-3 rounded-lg border border-[#E2E5EA] p-4 sm:flex-row sm:items-center dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                          {item.version}
                        </span>
                        <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{item.title}</span>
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
                          className="inline-flex items-center gap-1 rounded-md border border-[#E2E5EA] px-3 py-1.5 font-medium text-rose-700 hover:bg-rose-50 dark:border-[#1F2A3C] dark:text-rose-400 dark:hover:bg-rose-950/30"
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
                  <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Active Core Brain Rules (DEMO)</div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                    {workspace.knowledgeLibrary.filter((k) => k.status === 'approved_active').length}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    {workspace.knowledgeLibrary.filter((k) => k.status !== 'approved_active').length} retired / superseded
                  </div>
                </TiltCard3D>
                <TiltCard3D delay={0.08}>
                  <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Total Scoped Retrievals (DEMO)</div>
                  <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                    {workspace.knowledgeLibrary.reduce((sum, k) => sum + k.usageCount, 0)}
                  </div>
                  <div className="mt-1 text-[11px] text-slate-500">
                    Tracked across Production & Clipping engines
                  </div>
                </TiltCard3D>
                <TiltCard3D delay={0.12}>
                  <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Mean Source Confidence (DEMO)</div>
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
                          <span className="font-medium text-[#111827] dark:text-slate-200">{k.title}</span>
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
        <div className="space-y-6">
          {/* Course Curriculum Study & Self-Practice Workbench */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <SectionCard
              title={`Enrolled Courses & Docs (${workspace.learningCourses.length})`}
              meta="Select any curriculum to inspect modules, trigger autonomous self-practice, or apply learned rules"
              className="lg:col-span-5"
            >
              <div className="space-y-2.5 text-xs">
                {workspace.learningCourses.map((course) => {
                  const done = course.lessons.filter((l) => l.status === 'mastered').length;
                  const pct = Math.round((done / Math.max(1, course.lessons.length)) * 100);
                  const selected = activeCourse?.id === course.id;
                  return (
                    <div
                      key={course.id}
                      onClick={() => setSelectedCourseId(course.id)}
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') setSelectedCourseId(course.id);
                      }}
                      className={`cursor-pointer rounded-lg border p-3.5 transition-colors ${
                        selected
                          ? 'border-blue-700 bg-blue-50/40 dark:border-blue-500 dark:bg-blue-950/30'
                          : 'border-[#E2E5EA] hover:border-slate-300 dark:border-[#1F2A3C] dark:bg-[#172030]/40'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          {course.title}
                        </span>
                        <StatusText
                          tone={
                            course.status === 'mastered'
                              ? 'green'
                              : course.status === 'paused'
                                ? 'slate'
                                : 'blue'
                          }
                          label={course.status}
                        />
                      </div>
                      <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                        {course.sourceType.replace(/_/g, ' ')} · {course.divisionFocus} ·{' '}
                        <span className="font-mono tabular-nums">
                          {done}/{course.lessons.length} mastered
                        </span>
                      </div>
                      <AnimatedProgressBar pct={pct} tone={pct === 100 ? 'emerald' : 'blue'} className="mt-2" />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                        <span className="text-slate-500 dark:text-slate-400">
                          {course.appliedToStudio
                            ? `Active in Studio (${course.appliedCount} uses)`
                            : 'Not yet promoted to Library'}
                        </span>
                        {course.promptInjectionScan === 'flagged_sanitized' && (
                          <span className="text-amber-700 dark:text-amber-400">
                            Sanitized filter active
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </SectionCard>

            {activeCourse && (
              <SectionCard
                title={activeCourse.title}
                meta={`${activeCourse.fetchMethodNote} · Source: ${activeCourse.sourceUrlOrRef}`}
                className="lg:col-span-7"
                action={
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void onToggleCourseStatus(activeCourse.id)}
                      className="rounded border border-[#E2E5EA] px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
                    >
                      {activeCourse.status === 'paused' ? 'Resume Course' : 'Pause'}
                    </button>
                    <button
                      type="button"
                      disabled={practiceBusyId === `batch-${activeCourse.id}`}
                      onClick={async () => {
                        setPracticeBusyId(`batch-${activeCourse.id}`);
                        try {
                          await onRunLearningCycle({
                            courseId: activeCourse.id,
                            mode:
                              workspace.autoLearnerConfig.preferredMode === 'gemini' &&
                              workspace.geminiServerConfigured
                                ? 'gemini'
                                : 'demo',
                            completeCourse: true,
                          });
                        } finally {
                          setPracticeBusyId(null);
                        }
                      }}
                      className="rounded bg-blue-700 px-3 py-1 text-[11px] font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600"
                    >
                      {practiceBusyId === `batch-${activeCourse.id}`
                        ? 'Completing Course…'
                        : 'Complete Full Course Autonomously'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onApplyCourseToBrain(activeCourse.id)}
                      className="rounded border border-emerald-300 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                    >
                      {activeCourse.appliedToStudio
                        ? 'Re-Sync Playbook to Studio'
                        : 'Apply Learned Playbook to Studio'}
                    </button>
                  </div>
                }
              >
                <div className="space-y-4 text-xs">
                  <p className="rounded border border-[#E2E5EA] bg-[#F9FAFB] p-3 text-[#4B5563] dark:border-[#1F2A3C] dark:bg-[#121824] dark:text-slate-300">
                    {activeCourse.fetchedExcerptSummary}
                  </p>

                  <div className="space-y-2.5">
                    {activeCourse.lessons.map((lesson) => (
                      <div
                        key={lesson.id}
                        className="rounded-lg border border-[#E2E5EA] p-3 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                            {lesson.title}
                          </div>
                          <div className="flex items-center gap-2">
                            <span className="font-mono tabular-nums text-[11px] text-slate-500">
                              Base {lesson.baselineScore} → Mastery {lesson.masteryScore || '—'}/100
                            </span>
                            <StatusText
                              tone={lesson.status === 'mastered' ? 'green' : 'amber'}
                              label={lesson.status}
                            />
                          </div>
                        </div>
                        <p className="mt-1 text-[#4B5563] dark:text-slate-300">
                          <span className="font-medium text-[#111827] dark:text-slate-200">Objective:</span>{' '}
                          {lesson.focusObjective}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="font-medium">Practice Drill ({lesson.targetEngine}):</span>{' '}
                          {lesson.practiceScenario}
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E5EA]/70 pt-2 dark:border-[#1F2A3C]">
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                            Rule: {lesson.keyTakeawayRule}
                          </span>
                          <button
                            type="button"
                            disabled={practiceBusyId === lesson.id}
                            onClick={async () => {
                              setPracticeBusyId(lesson.id);
                              try {
                                await onRunLearningCycle({
                                  courseId: activeCourse.id,
                                  lessonId: lesson.id,
                                  mode:
                                    workspace.autoLearnerConfig.preferredMode === 'gemini' &&
                                    workspace.geminiServerConfigured
                                      ? 'gemini'
                                      : 'demo',
                                });
                              } finally {
                                setPracticeBusyId(null);
                              }
                            }}
                            className="rounded border border-blue-300 px-2.5 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-50 disabled:opacity-40 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
                          >
                            {practiceBusyId === lesson.id
                              ? 'Practicing…'
                              : lesson.attemptsCount > 0
                                ? 'Re-Practice Drill'
                                : 'Study & Practice Module'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {activeCourse.appliedToStudio && (
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-emerald-200 bg-emerald-50/60 p-3 dark:border-emerald-900 dark:bg-emerald-950/20">
                      <span className="text-emerald-800 dark:text-emerald-300">
                        Playbook is live! New scripts, clips, and SEO briefs automatically retrieve these learned rules.
                      </span>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onNavigate('production-script-engine')}
                          className="rounded bg-blue-700 px-3 py-1 text-[11px] font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                        >
                          Test in Script Engine
                        </button>
                        <button
                          type="button"
                          onClick={() => onNavigate('seo-growth')}
                          className="rounded border border-[#E2E5EA] bg-white px-3 py-1 text-[11px] font-medium text-[#111827] hover:bg-slate-50 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200"
                        >
                          Open SEO Team
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </SectionCard>
            )}
          </div>

          {/* Autonomous Self-Practice Runs Log (Before vs After Evidence) */}
          <SectionCard
            title={`Autonomous Self-Practice Logs & Before/After Outputs (${workspace.practiceRuns.length} Runs)`}
            meta="Every lesson practiced by AIPOS logs concrete before/after studio attempts, self-critique, and guardrail regression verification"
          >
            <div className="space-y-3 text-xs">
              {workspace.practiceRuns.slice(0, 8).map((run) => (
                <div
                  key={run.id}
                  className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        {run.courseTitle} — {run.lessonTitle}
                      </span>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Engine: {run.engineTarget} · Trainer: {run.providerUsed} · {run.executedAt.slice(0, 19).replace('T', ' ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        {run.baselineScore} → {run.postPracticeScore}/100 (+{run.deltaScore} pts)
                      </span>
                      <StatusText
                        tone={run.passedRegressionCheck ? 'green' : 'amber'}
                        label={run.passedRegressionCheck ? 'Zero Regression' : 'Review Needed'}
                      />
                    </div>
                  </div>
                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="rounded border border-[#E2E5EA] bg-[#F9FAFB] p-2.5 dark:border-[#1F2A3C] dark:bg-[#121824]">
                      <div className="font-mono text-[10px] font-semibold text-slate-500">BEFORE PRACTICE</div>
                      <p className="mt-1 text-[#4B5563] dark:text-slate-300">{run.beforeSample}</p>
                    </div>
                    <div className="rounded border border-emerald-200 bg-emerald-50/40 p-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/20">
                      <div className="font-mono text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        AFTER AUTONOMOUS PRACTICE
                      </div>
                      <p className="mt-1 text-[#111827] dark:text-slate-200">{run.practiceOutputSample}</p>
                    </div>
                  </div>
                  <p className="mt-2 text-[11px] text-[#4B5563] dark:text-slate-300">
                    <span className="font-semibold">Self-Critique Reflection:</span> {run.selfCritiqueReflection}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Knowledge Proposal Baseline Evaluations (DEMO)"
            meta="Compare proposed knowledge updates against historical baselines before rollout; never deploy unverified regressions"
          >
            <div className="space-y-4 text-xs">
              {workspace.proposals.map((prop) => (
                <div key={prop.id} className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      <FlaskConical className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                      <span>{prop.title}</span>
                    </div>
                    <StatusText
                      tone={prop.status === 'approved' ? 'green' : 'amber'}
                      label={prop.version}
                    />
                  </div>
                  <p className="mt-2 text-[#4B5563] dark:text-slate-300">
                    Evaluation Result: {prop.labTestSummary}
                  </p>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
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
                      : 'border-[#E2E5EA] dark:border-[#1F2A3C] dark:bg-[#172030]/40'
                  }`}
                >
                  <div className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{p.title}</div>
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
                      : 'border-[#E2E5EA] dark:border-[#1F2A3C] dark:bg-[#172030]/40'
                  }`}
                >
                  <div className="font-semibold text-[#111827] dark:text-[#F3F4F6]">{k.title}</div>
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
                <label htmlFor="dist-scope" className="block font-semibold text-[#111827] dark:text-slate-200">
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
                  className="mt-1.5 w-full rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-[#111827] dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6]"
                >
                  <option value="Global Brain">Global Brain (Cross-Division Approved)</option>
                  <option value="Production Only">Production Only</option>
                  <option value="Clipping Only">Clipping Only</option>
                  <option value="Project-Scoped">Project-Scoped (Confidential Isolation)</option>
                </select>
              </div>

              <div>
                <div className="mb-2 font-semibold text-[#111827] dark:text-slate-200">
                  Target Divisions
                </div>
                <div className="flex flex-wrap gap-3">
                  {(['Production Studio', 'Clipping Studio', 'Shared Services'] as const).map((div) => {
                    const checked = distDivisions.includes(div);
                    return (
                      <label
                        key={div}
                        className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#E2E5EA] px-3 py-2 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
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
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-[#111827] dark:text-slate-200">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  <span>Target Specialist Engines</span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {AVAILABLE_ENGINES.map((engine) => {
                    const checked = distEngines.includes(engine);
                    return (
                      <label
                        key={engine}
                        className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#E2E5EA] px-3 py-2 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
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
                  <div className="mb-2 font-semibold text-[#111827] dark:text-slate-200">
                    Target Isolated Projects (Strict Project-Scoped Boundary)
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {workspace.projects.map((proj) => {
                      const checked = distProjectIds.includes(proj.id);
                      return (
                        <label
                          key={proj.id}
                          className="inline-flex cursor-pointer items-center gap-2 rounded border border-[#E2E5EA] px-3 py-2 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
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

              <div className="flex items-center justify-between border-t border-[#E2E5EA] pt-4 dark:border-[#1F2A3C]">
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
