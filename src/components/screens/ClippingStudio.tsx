import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  CheckCircle2,
  Clock,
  Film,
  MessageSquareWarning,
  ShieldAlert,
  Sparkles,
  Undo2,
  Users,
} from 'lucide-react';
import type {
  ClipCandidate,
  ClipCandidateStatus,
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

const UNIVERSAL_CATEGORIES = [
  'Podcasts',
  'Interviews',
  'Movies',
  'Documentaries',
  'Cartoons',
  'Sports',
  'Politics',
  'Speeches',
  'Debates',
  'Business',
  'Education',
  'Tutorials',
  'Technology',
  'News',
  'Religion',
  'Motivation',
  'Finance',
  'Gaming',
  'Music',
  'Performances',
  'Webinars',
  'Conferences',
  'Livestreams',
  'Real Estate',
  'Travel',
  'Lifestyle',
];

const SCORE_WEIGHTS = [
  { label: 'Attention', weight: '15%', pct: 100 },
  { label: 'Emotional Intensity', weight: '15%', pct: 100 },
  { label: 'Curiosity / Suspense', weight: '15%', pct: 100 },
  { label: 'Shareability', weight: '15%', pct: 100 },
  { label: 'Relatability', weight: '10%', pct: 67 },
  { label: 'Entertainment', weight: '10%', pct: 67 },
  { label: 'Discussion Potential', weight: '10%', pct: 67 },
  { label: 'Standalone Story Quality', weight: '10%', pct: 67 },
];

const DEFAULT_WEIGHTS = {
  attention: 15,
  emotionalIntensity: 15,
  curiositySuspense: 15,
  shareability: 15,
  relatability: 10,
  entertainment: 10,
  discussionPotential: 10,
  standaloneStory: 10,
};

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const CLIPPING_STUDIO_LISTS = ['clipCandidates', 'projects'] as const;

export function ClippingStudio({
  screen,
  workspace,
  onNavigate,
  onOpenProject,
  onAnalyzeClipSource,
  onDecideClipCandidate,
}: {
  screen:
    | 'clipping-home'
    | 'clipping-analysis'
    | 'clipping-discovery'
    | 'clipping-hooks'
    | 'clipping-reactions'
    | 'clipping-queue';
  /** Only the lists named in CLIPPING_STUDIO_LISTS plus geminiServerConfigured. */
  workspace: Pick<WorkspaceSnapshot, (typeof CLIPPING_STUDIO_LISTS)[number] | 'geminiServerConfigured'>;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onAnalyzeClipSource: (payload: {
    projectId: string;
    title: string;
    category: string;
    transcriptText: string;
    mode: 'demo' | 'gemini';
  }) => Promise<void>;
  onDecideClipCandidate: (
    candidateId: string,
    payload: { status: ClipCandidateStatus; selectedHookId?: string; reviewerNote?: string }
  ) => void;
}) {
  const [selectedCandidateId, setSelectedCandidateId] = useState<string>(
    workspace.clipCandidates[0]?.id ?? ''
  );
  const [noteDraft, setNoteDraft] = useState('');
  const [confirmApproveId, setConfirmApproveId] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | ClipCandidateStatus>('all');

  const clippingProjects = workspace.projects.filter((p) => p.division === 'clipping');

  // Interactive Universal Content Analyzer state
  const [srcProjectId, setSrcProjectId] = useState<string>(clippingProjects[0]?.id ?? 'proj-clip-01');
  const [srcTitle, setSrcTitle] = useState('');
  const [srcCategory, setSrcCategory] = useState('Podcasts');
  const [srcTranscript, setSrcTranscript] = useState('');
  const [srcAnalyzing, setSrcAnalyzing] = useState(false);
  const [srcError, setSrcError] = useState<string | null>(null);

  // Tunable experimental score weights
  const [weights, setWeights] = useState(DEFAULT_WEIGHTS);

  // Interactive Clip Enhancement & Aspect Framing state in Queue
  const [previewAspect, setPreviewAspect] = useState<'9:16' | '16:9' | '1:1' | '4:5'>('9:16');
  const [captionsEnabled, setCaptionsEnabled] = useState(true);

  const filteredCandidates = workspace.clipCandidates.filter((c) =>
    statusFilter === 'all' ? true : c.status === statusFilter
  );
  const activeCandidate: ClipCandidate | undefined =
    workspace.clipCandidates.find((c) => c.id === selectedCandidateId) ?? workspace.clipCandidates[0];

  const totalWeight = Math.max(
    1,
    Object.values(weights).reduce((sum, w) => sum + w, 0)
  );

  const computeWeightedScore = (c: ClipCandidate) => {
    const b = c.scoreBreakdown;
    const raw =
      b.attention * weights.attention +
      b.emotionalIntensity * weights.emotionalIntensity +
      b.curiositySuspense * weights.curiositySuspense +
      b.shareability * weights.shareability +
      b.relatability * weights.relatability +
      b.entertainment * weights.entertainment +
      b.discussionPotential * weights.discussionPotential +
      b.standaloneStory * weights.standaloneStory;
    return Math.round(raw / totalWeight);
  };

  const handleAnalyzeSubmit = async (mode: 'demo' | 'gemini') => {
    setSrcError(null);
    setSrcAnalyzing(true);
    try {
      await onAnalyzeClipSource({
        projectId: srcProjectId,
        title: srcTitle.trim(),
        category: srcCategory,
        transcriptText: srcTranscript.trim(),
        mode,
      });
      setSrcTitle('');
      setSrcTranscript('');
    } catch (err) {
      setSrcError(err instanceof Error ? err.message : 'Failed to analyze source excerpt.');
    } finally {
      setSrcAnalyzing(false);
    }
  };

  const titles: Record<typeof screen, { title: string; subtitle: string }> = {
    'clipping-home': {
      title: 'Advanced Smart Intelligence Clipping Studio',
      subtitle: 'Independent first-class division processing AIPOS productions and authorised external media across universal categories.',
    },
    'clipping-analysis': {
      title: 'Universal Content Analysis',
      subtitle: 'Speaker diarisation, narrative context preservation, duplicate detection, and out-of-context safeguards.',
    },
    'clipping-discovery': {
      title: 'Viral Moment Discovery & Scoring',
      subtitle: 'Tunable experimental attention scoring with explicit confidence and evidence. Scores are estimates, not guarantees.',
    },
    'clipping-hooks': {
      title: 'Hook Engineering',
      subtitle: 'Truthful multi-style hook variants strictly traced to verbatim source timecodes without inventing quotes.',
    },
    'clipping-reactions': {
      title: 'Reaction Intelligence',
      subtitle: 'Authentic recorded reactions from source footage; any synthetic commentary is explicitly labelled and never impersonates real people.',
    },
    'clipping-queue': {
      title: 'Clip Review Queue',
      subtitle: 'Human editorial and rights approval gate inspecting source timecodes, transcript context, hooks, reactions, and rights risk.',
    },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={titles[screen].title}
        subtitle={titles[screen].subtitle}
        maturity="Implemented (Demo)"
        actions={
          screen !== 'clipping-queue' ? (
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => onNavigate('clipping-queue')}
              className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Open Clip Review Queue ({workspace.clipCandidates.length})
            </motion.button>
          ) : undefined
        }
      />

      {screen === 'clipping-home' && (
        <>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <TiltCard3D delay={0.04}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                Independent Division Scope
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                Operates independently of the Production Studio. Supports batch processing, compilations, and multiple concurrent clipping projects across 9:16, 16:9, 1:1, and 4:5 profiles while preserving an untouched source master.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.08}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                Truthfulness & Context Policy
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                Every candidate records before/during/after transcript context, source timecodes, hook provenance traces, and duplicate overlap flags. Never fabricates reactions or quotes.
              </p>
            </TiltCard3D>
            <TiltCard3D delay={0.12}>
              <h2 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                Rights-Aware Export Gate
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                Automated similarity checks provide Green/Amber/Red flags with human review—never legal clearance. Publications with missing permissions or Red flags remain held.
              </p>
            </TiltCard3D>
          </div>

          <SectionCard
            delay={0.14}
            title="Universal Content Categories"
            meta="Expandable non-sports-only taxonomy understood by Universal Content Intelligence"
          >
            <div className="flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-[#3F3F46] dark:text-slate-300">
              {UNIVERSAL_CATEGORIES.map((cat, idx) => (
                <span key={cat}>
                  {cat}
                  {idx < UNIVERSAL_CATEGORIES.length - 1 && (
                    <span className="ml-3 text-slate-300 dark:text-slate-700">·</span>
                  )}
                </span>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            delay={0.18}
            title={`Active Clipping Projects (${clippingProjects.length} DEMO)`}
            meta="Isolated source masters, diarised transcripts, hook variants, and export packages"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              {clippingProjects.map((proj, idx) => (
                <TiltCard3D
                  key={proj.id}
                  delay={0.05 + idx * 0.04}
                  className="flex flex-col justify-between dark:bg-[#1A1A1A]/40"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="font-mono">{proj.code}</span>
                      <StatusText
                        tone={proj.rightsState === 'Green' ? 'green' : proj.rightsState === 'Amber' ? 'amber' : 'red'}
                        label={`Rights ${proj.rightsState}`}
                      />
                    </div>
                    <h3 className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {proj.title}
                    </h3>
                    <div className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                      {proj.genreOrCategory} · Source {proj.sourceDuration}
                    </div>
                    <p className="mt-2 text-xs text-[#52525B] dark:text-slate-300">{proj.summary}</p>
                    <div className="mt-3 flex items-center gap-2">
                      <AnimatedProgressBar pct={proj.progressPct} tone="amber" />
                      <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                        {proj.progressPct}%
                      </span>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between border-t border-[#E4E4E7]/70 pt-3 text-xs dark:border-[#2A2A2A]">
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {proj.candidateCount ?? 0} candidates
                    </span>
                    <motion.button
                      whileTap={{ scale: 0.97 }}
                      type="button"
                      onClick={() => onOpenProject(proj.id)}
                      className="rounded bg-blue-700 px-3 py-1 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                    >
                      Open Workspace
                    </motion.button>
                  </div>
                </TiltCard3D>
              ))}
            </div>
          </SectionCard>
        </>
      )}

      {screen === 'clipping-analysis' && (
        <div className="space-y-6">
          <SectionCard
            title="Analyse Authorised Source Transcript (DEMO / Server Gemini)"
            meta="Preserves preceding and trailing context while extracting standalone moments and truthful hooks"
            action={
              <button
                type="button"
                onClick={() => {
                  setSrcTitle('Why Most Creators Fail the 15-Second Context Test');
                  setSrcCategory('Education');
                  setSrcTranscript(
                    'Many teams obsess over the opening three seconds while forgetting what happens at second twelve. When your hook makes a claim that the next fifteen seconds never proves, viewers swipe away immediately and never share the clip. Always anchor your opening hook to a verified moment later in the exact same conversation.'
                  );
                }}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Load Sample Excerpt
              </button>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
              <div>
                <label htmlFor="clp-proj" className="block font-medium text-slate-700 dark:text-slate-300">
                  Target Clipping Project
                </label>
                <select
                  id="clp-proj"
                  value={srcProjectId}
                  onChange={(e) => setSrcProjectId(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  {clippingProjects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.code} · {p.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="clp-cat" className="block font-medium text-slate-700 dark:text-slate-300">
                  Universal Content Category
                </label>
                <select
                  id="clp-cat"
                  value={srcCategory}
                  onChange={(e) => setSrcCategory(e.target.value)}
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  {UNIVERSAL_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="clp-title" className="block font-medium text-slate-700 dark:text-slate-300">
                  Candidate Segment Title
                </label>
                <input
                  id="clp-title"
                  type="text"
                  value={srcTitle}
                  onChange={(e) => setSrcTitle(e.target.value)}
                  placeholder="e.g., Founder explains unit economics turnaround"
                  className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                />
              </div>
            </div>
            <div className="mt-4 text-xs">
              <label htmlFor="clp-transcript" className="block font-medium text-slate-700 dark:text-slate-300">
                Authorised Diarised Transcript / Context Excerpt (minimum 30 chars)
              </label>
              <textarea
                id="clp-transcript"
                rows={3}
                value={srcTranscript}
                onChange={(e) => setSrcTranscript(e.target.value)}
                placeholder="Paste at least 3 sentences (preceding context, core moment, and follow-up context)..."
                className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
              />
            </div>
            {srcError && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 p-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                {srcError}
              </div>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={srcAnalyzing || srcTitle.trim().length < 3 || srcTranscript.trim().length < 30}
                onClick={() => handleAnalyzeSubmit('demo')}
                className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 disabled:opacity-40 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
              >
                {srcAnalyzing ? 'Analysing…' : 'Analyse via Demo Parser'}
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                disabled={!workspace.geminiServerConfigured || srcAnalyzing || srcTitle.trim().length < 3 || srcTranscript.trim().length < 30}
                onClick={() => handleAnalyzeSubmit('gemini')}
                className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                {workspace.geminiServerConfigured
                  ? 'Analyse with Server Gemini'
                  : 'Analyse with Server Gemini (Key Unset)'}
              </motion.button>
            </div>
          </SectionCard>

          <SectionCard
            title={`Diarised Source Transcript & Narrative Structure (${workspace.clipCandidates.length} DEMO)`}
            meta="Preserves preceding and trailing context to detect misleading out-of-context cuts"
          >
            <div className="space-y-4">
              {workspace.clipCandidates.map((cand, idx) => (
                <motion.div
                  key={cand.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2, delay: idx * 0.04 }}
                  className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{cand.title}</span>
                    <span className="font-mono text-amber-700 dark:text-amber-400">
                      {cand.startTimecode} → {cand.endTimecode} ({cand.durationSec}s)
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5 text-xs">
                    <p className="text-slate-500 dark:text-slate-400">
                      <span className="font-medium">Before:</span> {cand.transcriptBefore}
                    </p>
                    <p className="rounded bg-slate-100 p-2.5 text-[#0A0A0A] dark:bg-[#111111] dark:text-slate-100">
                      <span className="font-semibold text-blue-700 dark:text-blue-400">Selected Moment:</span>{' '}
                      {cand.transcriptMoment}
                    </p>
                    <p className="text-slate-500 dark:text-slate-400">
                      <span className="font-medium">After:</span> {cand.transcriptAfter}
                    </p>
                  </div>
                  {cand.duplicateOverlapFlag && (
                    <p className="mt-2 text-xs font-medium text-amber-700 dark:text-amber-400">
                      Overlap Alert: {cand.duplicateOverlapFlag}
                    </p>
                  )}
                </motion.div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {screen === 'clipping-discovery' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <SectionCard
            title="Tunable Experimental Score Weights"
            meta="Adjust hypotheses interactively—never force a clip quota or claim guaranteed virality"
            action={
              <button
                type="button"
                onClick={() => setWeights(DEFAULT_WEIGHTS)}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Reset
              </button>
            }
          >
            <div className="space-y-3 text-xs">
              {(
                [
                  ['attention', 'Attention'],
                  ['emotionalIntensity', 'Emotional Intensity'],
                  ['curiositySuspense', 'Curiosity / Suspense'],
                  ['shareability', 'Shareability'],
                  ['relatability', 'Relatability'],
                  ['entertainment', 'Entertainment'],
                  ['discussionPotential', 'Discussion Potential'],
                  ['standaloneStory', 'Standalone Story Quality'],
                ] as const
              ).map(([key, label]) => {
                const val = weights[key];
                const normalizedPct = Math.round((val / totalWeight) * 100);
                return (
                  <div key={key} className="space-y-1 border-b border-[#E4E4E7]/60 pb-2 dark:border-[#2A2A2A]">
                    <div className="flex items-center justify-between">
                      <label htmlFor={`wt-${key}`} className="text-[#52525B] dark:text-slate-300">
                        {label}
                      </label>
                      <span className="font-mono tabular-nums font-semibold">
                        {normalizedPct}%
                      </span>
                    </div>
                    <input
                      id={`wt-${key}`}
                      type="range"
                      min={0}
                      max={30}
                      value={val}
                      onChange={(e) =>
                        setWeights((prev) => ({ ...prev, [key]: Number(e.target.value) }))
                      }
                      className="h-1.5 w-full cursor-pointer accent-blue-600"
                    />
                  </div>
                );
              })}
            </div>
          </SectionCard>

          <SectionCard
            title="Dynamically Ranked Moment Candidates (DEMO)"
            meta="Live composite estimates recalculated from tunable weights above"
            className="lg:col-span-2"
          >
            <div className="space-y-3">
              {[...workspace.clipCandidates]
                .sort((a, b) => computeWeightedScore(b) - computeWeightedScore(a))
                .map((c, idx) => {
                  const score = computeWeightedScore(c);
                  return (
                    <motion.div
                      key={c.id}
                      layout
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.2, delay: idx * 0.03 }}
                      className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono">Rank #{idx + 1}</span>
                          <span>·</span>
                          <span className="font-mono">{c.scoreModelVersion}</span>
                          <span>·</span>
                          <span>Confidence: {c.scoreConfidence}</span>
                        </div>
                        <h3 className="mt-1 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          {c.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#52525B] dark:text-[#A1A1AA]">{c.rationale}</p>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="font-mono text-xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                          {score}/100
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Baseline: {c.estimatedViralScore} · Estimate only
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
            </div>
          </SectionCard>
        </div>
      )}

      {screen === 'clipping-hooks' && (
        <SectionCard
          title="Truthful Hook Variants & Verbatim Provenance (DEMO)"
          meta="Hooks must preserve source context and trace directly to timecoded evidence"
        >
          <div className="space-y-4">
            {workspace.clipCandidates.map((cand) => (
              <div key={cand.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A]">
                <h3 className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  {cand.title}{' '}
                  <span className="font-mono text-xs font-normal text-slate-500">({cand.projectTitle})</span>
                </h3>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                  {cand.hooks.map((hook) => (
                    <motion.div
                      key={hook.id}
                      whileHover={{ y: -2 }}
                      className="rounded border border-[#E4E4E7] p-3 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                    >
                      <div className="flex items-center justify-between text-slate-500">
                        <span className="font-semibold text-[#0A0A0A] dark:text-slate-200">{hook.style}</span>
                        <span className="font-mono text-amber-700 dark:text-amber-400">{hook.sourceTimecode}</span>
                      </div>
                      <p className="mt-1.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                        “{hook.hookText}”
                      </p>
                      <p className="mt-1 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        Source trace: {hook.verbatimTrace}
                      </p>
                    </motion.div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </SectionCard>
      )}

      {screen === 'clipping-reactions' && (
        <SectionCard
          title="Authentic Recorded Reactions Register (DEMO)"
          meta="Only authentic recorded source reactions are queued for split-screen/PiP where rights permit"
        >
          <div className="space-y-3">
            {workspace.clipCandidates.flatMap((c) =>
              c.reactions.map((rx) => (
                <motion.div
                  key={rx.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="flex flex-col justify-between gap-2 rounded-lg border border-[#E4E4E7] p-4 text-xs sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                >
                  <div>
                    <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
                      <Users className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="font-mono text-amber-700 dark:text-amber-400">{rx.sourceTimecode}</span>
                      <span>·</span>
                      <span>{c.title}</span>
                    </div>
                    <p className="mt-1 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{rx.description}</p>
                  </div>
                  <StatusText
                    tone={rx.authenticSource && rx.rightsClearedForPiP ? 'green' : 'amber'}
                    label={
                      rx.authenticSource
                        ? rx.rightsClearedForPiP
                          ? 'Authentic Source · PiP Cleared'
                          : 'Authentic Source · Review PiP'
                        : 'Synthetic (Must Label)'
                    }
                  />
                </motion.div>
              ))
            )}
          </div>
        </SectionCard>
      )}

      {/* Full Interactive Prototype (e) & (f): Clip Review Queue */}
      {screen === 'clipping-queue' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Candidate List */}
          <div className="space-y-3 lg:col-span-4">
            <div className="flex items-center gap-1 rounded-md bg-slate-200/70 p-1 dark:bg-[#1A1A1A]">
              {(['all', 'pending_review', 'approved', 'held_rights'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setStatusFilter(tab)}
                  className={`relative flex-1 rounded px-2 py-1 text-[11px] font-medium whitespace-nowrap ${
                    statusFilter === tab
                      ? 'text-[#0A0A0A] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {statusFilter === tab && (
                    <motion.div
                      layoutId="clip-status-filter"
                      transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                      className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#111111]"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">
                    {tab === 'all'
                      ? 'All'
                      : tab === 'pending_review'
                        ? 'Pending'
                        : tab === 'approved'
                          ? 'Approved'
                          : 'Held'}
                  </span>
                </button>
              ))}
            </div>

            {filteredCandidates.map((cand, idx) => {
              const isSelected = activeCandidate?.id === cand.id;
              return (
                <motion.button
                  key={cand.id}
                  type="button"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  whileHover={{ y: -1 }}
                  transition={{ duration: 0.18, delay: idx * 0.03 }}
                  onClick={() => {
                    setSelectedCandidateId(cand.id);
                    setNoteDraft(cand.reviewerNote ?? '');
                  }}
                  className={`w-full rounded-lg border p-3.5 text-left transition-colors ${
                    isSelected
                      ? 'border-blue-700 bg-white ring-1 ring-blue-700 dark:border-blue-500 dark:bg-[#1A1A1A] dark:ring-blue-500'
                      : 'border-[#E4E4E7] bg-white hover:border-slate-300 dark:border-[#2A2A2A] dark:bg-[#111111] dark:hover:border-[#333333]'
                  }`}
                >
                  <div className="flex items-center justify-between text-[11px] text-slate-500">
                    <span className="font-mono">
                      {cand.startTimecode.slice(0, 8)}–{cand.endTimecode.slice(0, 8)}
                    </span>
                    <StatusText
                      tone={
                        cand.status === 'approved'
                          ? 'green'
                          : cand.status === 'pending_review'
                            ? 'amber'
                            : 'red'
                      }
                      label={
                        cand.status === 'approved'
                          ? 'Approved'
                          : cand.status === 'pending_review'
                            ? 'Pending Review'
                            : cand.status === 'held_rights'
                              ? 'Held (Rights)'
                              : 'Corrections'
                      }
                    />
                  </div>
                  <div className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    {cand.title}
                  </div>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span className="truncate">{cand.projectTitle}</span>
                    <span className="font-mono font-semibold text-blue-700 dark:text-blue-400">
                      Est. {cand.estimatedViralScore}/100
                    </span>
                  </div>
                </motion.button>
              );
            })}
          </div>

          {/* Candidate Detailed Inspector */}
          <div className="lg:col-span-8">
            <AnimatePresence mode="wait">
              {activeCandidate ? (
                <motion.div
                  key={activeCandidate.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: STUDIO_EASE }}
                >
                  <SectionCard
                    title={activeCandidate.title}
                    meta={`${activeCandidate.projectTitle} · ${activeCandidate.category} · ${activeCandidate.startTimecode} – ${activeCandidate.endTimecode} (${activeCandidate.durationSec}s)`}
                    action={
                      <StatusText
                        tone={
                          activeCandidate.rightsState === 'Green'
                            ? 'green'
                            : activeCandidate.rightsState === 'Amber'
                              ? 'amber'
                              : 'red'
                        }
                        label={`Rights ${activeCandidate.rightsState}`}
                      />
                    }
                  >
                    <div className="space-y-5">
                      {/* Visual Timeline / Interactive Aspect-Ratio Monitor Preview */}
                      <div className="rounded-lg border border-[#2A2A2A] bg-[#0A0A0A] p-4 text-slate-100">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                          <span className="inline-flex items-center gap-1.5">
                            <Film className="h-3.5 w-3.5 text-blue-400" />
                            <span>Source Monitor Preview (DEMO Untouched Master Preserved)</span>
                          </span>
                          <div className="flex flex-wrap items-center gap-2">
                            {(['9:16', '16:9', '1:1', '4:5'] as const).map((ratio) => (
                              <button
                                key={ratio}
                                type="button"
                                onClick={() => setPreviewAspect(ratio)}
                                className={`rounded px-2 py-0.5 font-mono text-[11px] transition-colors ${
                                  previewAspect === ratio
                                    ? 'bg-blue-600 text-white'
                                    : 'border border-[#2A2A2A] text-slate-400 hover:text-white'
                                }`}
                              >
                                {ratio}
                              </button>
                            ))}
                            <button
                              type="button"
                              onClick={() => setCaptionsEnabled((v) => !v)}
                              className={`rounded px-2 py-0.5 text-[11px] transition-colors ${
                                captionsEnabled
                                  ? 'bg-amber-600/20 text-amber-300 border border-amber-600/40'
                                  : 'border border-[#2A2A2A] text-slate-400'
                              }`}
                            >
                              Captions {captionsEnabled ? 'On' : 'Off'}
                            </button>
                            <span className="font-mono text-amber-400">
                              IN {activeCandidate.startTimecode} · OUT {activeCandidate.endTimecode}
                            </span>
                          </div>
                        </div>
                        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                          <div className="flex items-center justify-center rounded border border-[#2A2A2A] bg-[#050505] p-3">
                            <div
                              className={`flex flex-col justify-between rounded border border-blue-500/40 bg-[#111111] p-3 transition-all ${
                                previewAspect === '9:16'
                                  ? 'aspect-[9/16] h-48'
                                  : previewAspect === '16:9'
                                    ? 'aspect-video w-full'
                                    : previewAspect === '4:5'
                                      ? 'aspect-[4/5] h-44'
                                      : 'aspect-square h-40'
                              }`}
                            >
                              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                                <span>{previewAspect} CROP</span>
                                <span className="text-blue-400">Face Track</span>
                              </div>
                              <div className="text-xs font-semibold text-white">
                                “{activeCandidate.hooks.find((h) => h.id === activeCandidate.selectedHookId)?.hookText}”
                              </div>
                              {captionsEnabled && (
                                <div className="rounded bg-black/70 px-1.5 py-1 text-center font-mono text-[10px] text-amber-300">
                                  [Caption Safe-Zone · {activeCandidate.durationSec}s]
                                </div>
                              )}
                            </div>
                          </div>
                          <div className="flex flex-col justify-between rounded border border-[#2A2A2A] bg-[#111111]/80 p-3 sm:col-span-2">
                            <div className="flex items-center justify-between text-[11px] text-slate-400">
                              <span>Estimated Viral Opportunity</span>
                              <span className="font-mono text-slate-300">
                                {activeCandidate.scoreModelVersion} · Confidence: {activeCandidate.scoreConfidence}
                              </span>
                            </div>
                            <div className="my-2 grid grid-cols-4 gap-2 text-center text-[11px]">
                              <div>
                                <div className="font-mono text-sm font-semibold text-white">
                                  {activeCandidate.scoreBreakdown.attention}
                                </div>
                                <div className="text-slate-400">Attention</div>
                              </div>
                              <div>
                                <div className="font-mono text-sm font-semibold text-white">
                                  {activeCandidate.scoreBreakdown.shareability}
                                </div>
                                <div className="text-slate-400">Shareability</div>
                              </div>
                              <div>
                                <div className="font-mono text-sm font-semibold text-white">
                                  {activeCandidate.scoreBreakdown.discussionPotential}
                                </div>
                                <div className="text-slate-400">Discussion</div>
                              </div>
                              <div>
                                <div className="font-mono text-sm font-semibold text-blue-400">
                                  {activeCandidate.estimatedViralScore}/100
                                </div>
                                <div className="text-slate-400">Composite Est.</div>
                              </div>
                            </div>
                            <AnimatedProgressBar pct={activeCandidate.estimatedViralScore} className="my-1.5" />
                            <div className="text-[11px] text-slate-400">
                              {activeCandidate.rationale} (Estimate only — does not guarantee performance.)
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Context-Preserving Transcript */}
                      <div>
                        <h3 className="text-xs font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          Transcript Context & Continuity Check
                        </h3>
                        <div className="mt-2 space-y-1.5 rounded-md border border-[#E4E4E7] p-3 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                          <p className="text-slate-500 dark:text-slate-400">
                            <span className="font-medium">Context Before:</span> {activeCandidate.transcriptBefore}
                          </p>
                          <p className="font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                            <Clock className="mr-1 inline h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                            {activeCandidate.transcriptMoment}
                          </p>
                          <p className="text-slate-500 dark:text-slate-400">
                            <span className="font-medium">Context After:</span> {activeCandidate.transcriptAfter}
                          </p>
                        </div>
                      </div>

                      {/* Selectable Truthful Hook Variants */}
                      <div>
                        <h3 className="text-xs font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          Proposed Hook Variants (Select Active Hook)
                        </h3>
                        <div className="mt-2 space-y-2">
                          {activeCandidate.hooks.map((hook) => {
                            const selected = activeCandidate.selectedHookId === hook.id;
                            return (
                              <motion.button
                                key={hook.id}
                                whileTap={{ scale: 0.99 }}
                                type="button"
                                onClick={() =>
                                  onDecideClipCandidate(activeCandidate.id, {
                                    status: activeCandidate.status,
                                    selectedHookId: hook.id,
                                  })
                                }
                                className={`w-full rounded-md border p-3 text-left text-xs transition-colors ${
                                  selected
                                    ? 'border-blue-700 bg-blue-50/50 dark:border-blue-500 dark:bg-blue-950/30'
                                    : 'border-[#E4E4E7] hover:border-slate-300 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40'
                                }`}
                              >
                                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                                  <span className="font-semibold text-[#0A0A0A] dark:text-slate-200">
                                    {hook.style} {selected ? '· Active Hook' : ''}
                                  </span>
                                  <span className="font-mono text-amber-700 dark:text-amber-400">
                                    Source {hook.sourceTimecode}
                                  </span>
                                </div>
                                <div className="mt-1 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                                  “{hook.hookText}”
                                </div>
                                <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                  Evidence trace: {hook.verbatimTrace}
                                </div>
                              </motion.button>
                            );
                          })}
                        </div>
                      </div>

                      {/* Authentic Reaction Evidence + Rights Flags */}
                      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                        <div className="rounded-md border border-[#E4E4E7] p-3 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                          <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            <Sparkles className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                            <span>Authentic Reaction Evidence</span>
                          </div>
                          <ul className="mt-2 space-y-2">
                            {activeCandidate.reactions.map((rx) => (
                              <li key={rx.id} className="text-[#52525B] dark:text-slate-300">
                                <span className="font-mono text-amber-700 dark:text-amber-400">
                                  {rx.sourceTimecode}
                                </span>{' '}
                                · {rx.description}
                              </li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-md border border-[#E4E4E7] p-3 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                          <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Rights Evidence & Export Gate</span>
                          </div>
                          <p className="mt-2 text-[#52525B] dark:text-slate-300">{activeCandidate.rightsNotes}</p>
                          <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                            Targets: {activeCandidate.platformProfiles.join(', ')}
                          </div>
                        </div>
                      </div>

                      {/* Human Approval / Correction Controls */}
                      <div className="border-t border-[#E4E4E7] pt-4 dark:border-[#2A2A2A]">
                        <label htmlFor="clip-reviewer-note" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                          Editorial / Correction Note
                        </label>
                        <input
                          id="clip-reviewer-note"
                          type="text"
                          value={noteDraft}
                          onChange={(e) => setNoteDraft(e.target.value)}
                          placeholder="Optional note for editor or rights reviewer..."
                          className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                        />
                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            disabled={activeCandidate.rightsState === 'Red'}
                            onClick={() => setConfirmApproveId(activeCandidate.id)}
                            className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-40 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            <span>Approve for Export</span>
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() =>
                              onDecideClipCandidate(activeCandidate.id, {
                                status: 'corrections_requested',
                                reviewerNote: noteDraft || 'Corrections requested by Clipping Manager.',
                              })
                            }
                            className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                          >
                            <MessageSquareWarning className="h-3.5 w-3.5" />
                            <span>Request Corrections</span>
                          </motion.button>
                          <motion.button
                            whileTap={{ scale: 0.98 }}
                            type="button"
                            onClick={() =>
                              onDecideClipCandidate(activeCandidate.id, {
                                status: 'held_rights',
                                reviewerNote: noteDraft || 'Held pending Rights Centre clearance.',
                              })
                            }
                            className="rounded-md border border-amber-300 px-3.5 py-2 text-xs font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
                          >
                            Hold for Rights
                          </motion.button>
                          {activeCandidate.status !== 'pending_review' && (
                            <button
                              type="button"
                              onClick={() =>
                                onDecideClipCandidate(activeCandidate.id, {
                                  status: 'pending_review',
                                  reviewerNote: '',
                                })
                              }
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                            >
                              <Undo2 className="h-3.5 w-3.5" />
                              <span>Undo Decision</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </SectionCard>
                </motion.div>
              ) : (
                <SectionCard title="No Candidate Selected">
                  <p className="text-xs text-slate-500">Select a clipping candidate from the queue to review.</p>
                </SectionCard>
              )}
            </AnimatePresence>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmApproveId)}
        title="Approve Clip Candidate for Export Package"
        message="Confirm human editorial & rights review sign-off for this clip candidate? External platform publishing remains manual in DEMO mode."
        confirmLabel="Approve Clip"
        onCancel={() => setConfirmApproveId(null)}
        onConfirm={() => {
          if (confirmApproveId) {
            onDecideClipCandidate(confirmApproveId, {
              status: 'approved',
              reviewerNote: noteDraft || 'Approved in Clip Review Queue.',
            });
          }
          setConfirmApproveId(null);
        }}
      />
    </div>
  );
}
