import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  Film,
  Languages,
  ListChecks,
  Lock,
  Pause,
  PenTool,
  Play,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type {
  DocumentarySourceRecord,
  ProductionVertical,
  ProjectStatus,
  ProjectSummary,
  ProjectTabId,
  ScreenId,
  ProjectRecords,
} from '../../types/aipos';
import {
  AnimatedProgressBar,
  PageHeader,
  STUDIO_EASE,
  SectionCard,
  StatusText,
} from '../ui/Primitives';
import { aiposApi } from '../../lib/api';
import { FileUpload } from '../ui/FileUpload';
import { TiltCard3D } from '../ui/TiltCard3D';

const CORE_LOCALIZATION_LANGUAGES = [
  'English',
  'Nigerian Pidgin',
  'Yoruba',
  'Igbo',
  'Hausa',
  'French',
];

const TABS: { id: ProjectTabId; label: string }[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'plan', label: 'Plan' },
  { id: 'research', label: 'Research' },
  { id: 'assets', label: 'Assets' },
  { id: 'characters', label: 'Characters / Speakers' },
  { id: 'script', label: 'Script / Transcript' },
  { id: 'storyboard', label: 'Storyboard' },
  { id: 'shot-list', label: 'Shot List' },
  { id: 'timeline', label: 'Timeline / Clips' },
  { id: 'tasks', label: 'Tasks' },
  { id: 'quality', label: 'Quality' },
  { id: 'rights', label: 'Rights' },
  { id: 'costs', label: 'Costs' },
  { id: 'versions', label: 'Versions' },
  { id: 'approvals', label: 'Approvals' },
];

export function ProjectWorkspace({
  project,
  records,
  onBack,
  onNavigate,
  onOpenScriptEngine,
  onControlProject,
  onControlTask,
  onToggleAdPolicy,
  onApprovalDecision,
  onAddDocumentarySource,
  onUploadFile,
}: {
  project: ProjectSummary;
  /** This project's own records, loaded by the screen's container from GET /api/projects/:id. */
  records: ProjectRecords;
  onBack: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenScriptEngine: (vertical?: ProductionVertical) => void;
  onControlProject: (
    projectId: string,
    payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }
  ) => void;
  onControlTask: (taskId: string, action: 'pause' | 'resume' | 'retry' | 'cancel') => void;
  onToggleAdPolicy: (projectId: string, enabled: boolean) => void;
  onApprovalDecision: (approvalId: string, decision: 'approved' | 'rejected' | 'pending') => void;
  onUploadFile: (projectId: string, file: File) => Promise<void>;
  onAddDocumentarySource: (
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
  ) => Promise<void>;
}) {
  const [activeTab, setActiveTab] = useState<ProjectTabId>('overview');
  const [subtitleLang, setSubtitleLang] = useState<string>(
    project.languageTracks?.[0] ?? 'English'
  );
  const [subtitleFormat, setSubtitleFormat] = useState<'SRT' | 'VTT' | 'ASS'>('SRT');
  const [showSourceForm, setShowSourceForm] = useState(false);
  const [claimText, setClaimText] = useState('');
  const [claimClass, setClaimClass] =
    useState<DocumentarySourceRecord['classification']>('Verified Fact');
  const [claimPublisher, setClaimPublisher] = useState('');
  const [claimRef, setClaimRef] = useState('');
  const [claimDate, setClaimDate] = useState('2026-12-09');
  const [claimReliability, setClaimReliability] =
    useState<DocumentarySourceRecord['reliability']>('Primary / Official');
  const [claimConflict, setClaimConflict] = useState('');
  const [savingSource, setSavingSource] = useState(false);

  const planSteps = records.planSteps;
  const assets = records.assets;
  const characters = records.characters;
  const scripts = records.scripts;
  const projectPackages = records.scriptPackages;
  const projectSources = records.documentarySources;
  const clipCandidates = records.clipCandidates;
  const tasks = records.tasks;
  const rights = records.rightsRecords;
  const costs = records.costLedger;
  const approvals = records.approvals;

  const handleSubmitSource = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!claimText.trim() || !claimPublisher.trim()) return;
    setSavingSource(true);
    try {
      await onAddDocumentarySource(project.id, {
        claimText: claimText.trim(),
        classification: claimClass,
        publisher: claimPublisher.trim(),
        sourceUrlOrFileId: claimRef.trim() || 'manual-intake-record',
        publicationOrAccessDate: claimDate,
        reliability: claimReliability,
        conflictingEvidenceNote: claimConflict.trim() || undefined,
      });
      setClaimText('');
      setClaimPublisher('');
      setClaimRef('');
      setClaimConflict('');
      setShowSourceForm(false);
    } finally {
      setSavingSource(false);
    }
  };

  const availableLanguages = useMemo(() => {
    const combined = new Set([...(project.languageTracks ?? []), ...CORE_LOCALIZATION_LANGUAGES]);
    return Array.from(combined);
  }, [project.languageTracks]);

  const subtitlePreview = useMemo(() => {
    const sampleLines =
      scripts.length > 0
        ? scripts.slice(0, 3)
        : [
            {
              id: 'sub-demo',
              timecodeOrScene: '00:00:02',
              speakerOrCharacter: project.title,
              text: 'Sample final-audio track line prepared for localization timing check.',
            },
          ];

    if (subtitleFormat === 'VTT') {
      return `WEBVTT\nKind: captions\nLanguage: ${subtitleLang}\n\n${sampleLines
        .map(
          (l, idx) =>
            `${String(idx + 1)}\n00:00:${String(idx * 6 + 2).padStart(2, '0')}.000 --> 00:00:${String(
              idx * 6 + 6
            ).padStart(2, '0')}.500\n[${l.speakerOrCharacter}] (${subtitleLang} Track): ${l.text}`
        )
        .join('\n\n')}`;
    }
    if (subtitleFormat === 'ASS') {
      return `[Script Info]\nTitle: ${project.title} (${subtitleLang})\n\n[Events]\nFormat: Layer, Start, End, Style, Name, Text\n${sampleLines
        .map(
          (l, idx) =>
            `Dialogue: 0,0:00:${String(idx * 6 + 2).padStart(2, '0')}.00,0:00:${String(
              idx * 6 + 6
            ).padStart(2, '0')}.50,Default,${l.speakerOrCharacter},${l.text}`
        )
        .join('\n')}`;
    }
    return sampleLines
      .map(
        (l, idx) =>
          `${idx + 1}\n00:00:${String(idx * 6 + 2).padStart(2, '0')},000 --> 00:00:${String(
            idx * 6 + 6
          ).padStart(2, '0')},500\n[${l.speakerOrCharacter}] (${subtitleLang}): ${l.text}`
      )
      .join('\n\n');
  }, [scripts, subtitleFormat, subtitleLang, project.title]);

  const maxCharsPerLine = scripts.reduce((max, s) => Math.max(max, s.text.length), 64);
  const estimatedCps = Number((maxCharsPerLine / 4.5).toFixed(1));

  return (
    <div className="space-y-6">
      <PageHeader
        title={project.title}
        subtitle={`${project.code} · ${project.division === 'production' ? 'Production Studio' : 'Clipping Studio'} · Isolated Namespace: ${project.isolationNamespace}`}
        maturity="Implemented (Demo)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Command Centre</span>
            </motion.button>
            {project.status === 'running' ? (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onControlProject(project.id, { status: 'paused' })}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
              >
                <Pause className="h-3.5 w-3.5" />
                <span>Pause Project</span>
              </motion.button>
            ) : (
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onControlProject(project.id, { status: 'running' })}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Play className="h-3.5 w-3.5" />
                <span>Resume Project</span>
              </motion.button>
            )}
          </div>
        }
      />

      {/* Project Isolation Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#E4E4E7] bg-white px-4 py-2.5 text-xs dark:border-[#2A2A2A] dark:bg-[#111111]">
        <div className="flex items-center gap-2 text-[#52525B] dark:text-slate-300">
          <Lock className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
          <span>
            Project Isolation Boundary: <span className="font-mono font-medium text-amber-700 dark:text-amber-400">{project.isolationNamespace}</span> · Other projects cannot read or mutate these assets, prompts, costs, or transcripts.
          </span>
        </div>
        <StatusText
          tone={
            project.rightsState === 'Green'
              ? 'green'
              : project.rightsState === 'Amber'
                ? 'amber'
                : 'red'
          }
          label={`Rights ${project.rightsState}`}
        />
      </div>

      {/* Horizontal Scrollable Workspace Tabs with gliding layoutId */}
      <div className="overflow-x-auto border-b border-[#E4E4E7] dark:border-[#2A2A2A]">
        <div className="flex items-center gap-1 pb-2" role="tablist" aria-label="Project workspace sections">
          {TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`relative rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'text-white'
                    : 'text-[#52525B] hover:bg-slate-100 hover:text-[#0A0A0A] dark:text-slate-400 dark:hover:bg-[#1A1A1A] dark:hover:text-slate-100'
                }`}
              >
                {active && (
                  <motion.div
                    layoutId="workspace-active-tab"
                    transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                    className="absolute inset-0 rounded-md bg-blue-700 dark:bg-blue-600"
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Animated Tab Panel Transitions */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: STUDIO_EASE }}
        >
          {activeTab === 'overview' && (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              <SectionCard title="Project Context & Metadata" className="lg:col-span-2">
                <p className="text-sm text-[#3F3F46] dark:text-slate-300">{project.summary}</p>
                <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#E4E4E7]/70 pt-4 text-xs sm:grid-cols-3 dark:border-[#2A2A2A]">
                  <div>
                    <dt className="text-slate-500">Current Stage</dt>
                    <dd className="mt-0.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{project.currentStage}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Format & Genre</dt>
                    <dd className="mt-0.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {project.format} · {project.genreOrCategory}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Project Manager</dt>
                    <dd className="mt-0.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{project.manager}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Spent / Reserved / Cap (DEMO)</dt>
                    <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                      ${project.spentUsd.toFixed(2)} / ${project.reservedUsd.toFixed(2)} / ${project.budgetCapUsd}
                    </dd>
                  </div>
                  {project.characterCount !== undefined && (
                    <div>
                      <dt className="text-slate-500">Registered Cast / Speakers</dt>
                      <dd className="mt-0.5 font-mono tabular-nums font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {project.characterCount} profiles
                      </dd>
                    </div>
                  )}
                  {project.languageTracks && (
                    <div>
                      <dt className="text-slate-500">Localization Tracks</dt>
                      <dd className="mt-0.5 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {project.languageTracks.join(', ')}
                      </dd>
                    </div>
                  )}
                </dl>
              </SectionCard>

              <TiltCard3D delay={0.06} className="p-5">
                <div className="mb-4 border-b border-[#E4E4E7]/70 pb-3 dark:border-[#2A2A2A]">
                  <h2 className="text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    Scoped Health & Gates
                  </h2>
                </div>
                <div className="space-y-3 text-xs">
                  <div className="flex items-center justify-between border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                    <span className="text-slate-500">Pipeline Status</span>
                    <StatusText
                      tone={project.status === 'running' ? 'blue' : project.status === 'blocked' ? 'red' : 'slate'}
                      label={project.status}
                    />
                  </div>
                  <div className="space-y-1.5 border-b border-[#E4E4E7]/70 pb-2.5 dark:border-[#2A2A2A]">
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Progress</span>
                      <span className="font-mono tabular-nums font-semibold">{project.progressPct}%</span>
                    </div>
                    <AnimatedProgressBar pct={project.progressPct} />
                  </div>
                  <div className="flex items-center justify-between border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                    <span className="text-slate-500">Active Tasks</span>
                    <span className="font-mono tabular-nums font-semibold">{tasks.length}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-slate-500">Pending Approvals</span>
                    <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                      {approvals.filter((a) => a.status === 'pending').length}
                    </span>
                  </div>
                </div>
              </TiltCard3D>
            </div>
          )}

          {activeTab === 'plan' && (
            <SectionCard title="Execution Plan & Stage Gates">
              {planSteps.length === 0 ? (
                <p className="text-xs text-slate-500">No detailed plan steps recorded for this demo project yet.</p>
              ) : (
                <div className="divide-y divide-[#E4E4E7]/70 text-xs dark:divide-[#2A2A2A]">
                  {planSteps.map((step) => (
                    <div key={step.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                      <div>
                        <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <span className="font-mono text-amber-700 dark:text-amber-400">
                            {String(step.order).padStart(2, '0')}.
                          </span>{' '}
                          {step.stage}
                        </div>
                        <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                          Engine: {step.assignedEngine} · {step.notes}
                        </div>
                      </div>
                      <StatusText
                        tone={
                          step.status === 'done'
                            ? 'green'
                            : step.status === 'active'
                              ? 'blue'
                              : step.status === 'blocked'
                                ? 'red'
                                : 'slate'
                        }
                        label={step.status}
                      />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'research' && (
            <div className="space-y-6">
              <SectionCard
                title="Primary-Source Claim Register & Research Dossier"
                meta="Separates verified facts, allegations, opinions, and illustrative reenactments; never fabricates citations"
                action={
                  <button
                    type="button"
                    onClick={() => setShowSourceForm((s) => !s)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{showSourceForm ? 'Close Form' : 'Add Source Claim'}</span>
                  </button>
                }
              >
                {showSourceForm && (
                  <form
                    onSubmit={handleSubmitSource}
                    className="mb-5 space-y-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60"
                  >
                    <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      Register Verified Source or Claim (DEMO)
                    </div>
                    <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                      <div className="md:col-span-2">
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Exact Claim / Figure / Quotation
                        </label>
                        <input
                          type="text"
                          required
                          value={claimText}
                          onChange={(e) => setClaimText(e.target.value)}
                          placeholder="e.g. Submarine fiber outage recovery took 18 days per NCC Q3 filing."
                          className="mt-1 w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Classification
                        </label>
                        <select
                          value={claimClass}
                          onChange={(e) =>
                            setClaimClass(e.target.value as DocumentarySourceRecord['classification'])
                          }
                          className="mt-1 w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                        >
                          <option value="Verified Fact">Verified Fact</option>
                          <option value="Allegation">Allegation</option>
                          <option value="Opinion">Opinion</option>
                          <option value="Hypothesis">Hypothesis</option>
                          <option value="Illustrative Reenactment">Illustrative Reenactment</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Reliability Tier
                        </label>
                        <select
                          value={claimReliability}
                          onChange={(e) =>
                            setClaimReliability(
                              e.target.value as DocumentarySourceRecord['reliability']
                            )
                          }
                          className="mt-1 w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                        >
                          <option value="Primary / Official">Primary / Official</option>
                          <option value="Corroborated Secondary">Corroborated Secondary</option>
                          <option value="Single Unverified Source">Single Unverified Source</option>
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Publisher / Archive
                        </label>
                        <input
                          type="text"
                          required
                          value={claimPublisher}
                          onChange={(e) => setClaimPublisher(e.target.value)}
                          placeholder="e.g. Nigerian Communications Commission"
                          className="mt-1 w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                        />
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          URL or File ID & Publication Date
                        </label>
                        <div className="mt-1 flex gap-2">
                          <input
                            type="text"
                            value={claimRef}
                            onChange={(e) => setClaimRef(e.target.value)}
                            placeholder="doc://ncc-report-2026"
                            className="w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                          />
                          <input
                            type="date"
                            value={claimDate}
                            onChange={(e) => setClaimDate(e.target.value)}
                            className="rounded border border-[#E4E4E7] bg-white px-2 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                          />
                        </div>
                      </div>
                      <div className="md:col-span-2">
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Conflicting Evidence Note (optional)
                        </label>
                        <input
                          type="text"
                          value={claimConflict}
                          onChange={(e) => setClaimConflict(e.target.value)}
                          placeholder="Note any disputed range or secondary disagreement..."
                          className="mt-1 w-full rounded border border-[#E4E4E7] bg-white px-2.5 py-1.5 dark:border-[#2A2A2A] dark:bg-[#111111]"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setShowSourceForm(false)}
                        className="rounded border border-[#E4E4E7] px-3 py-1.5 font-medium dark:border-[#2A2A2A]"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={savingSource}
                        className="rounded bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                      >
                        {savingSource ? 'Saving…' : 'Save Source Record'}
                      </button>
                    </div>
                  </form>
                )}

                {projectSources.length === 0 ? (
                  <p className="text-xs text-slate-500">
                    No documentary claims logged in this namespace yet. Click "Add Source Claim" to record primary evidence.
                  </p>
                ) : (
                  <div className="space-y-3 text-xs">
                    {projectSources.map((src) => (
                      <div
                        key={src.id}
                        className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            <BookOpen className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                            <span>{src.classification}</span>
                          </span>
                          <StatusText
                            tone={
                              src.verificationState === 'Verified'
                                ? 'green'
                                : src.verificationState === 'Conflicting Evidence'
                                  ? 'red'
                                  : 'amber'
                            }
                            label={`${src.verificationState} · ${src.reliability}`}
                          />
                        </div>
                        <p className="mt-1.5 text-[#0A0A0A] dark:text-slate-200">{src.claimText}</p>
                        <div className="mt-1.5 font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          Publisher: {src.publisher} · Ref: {src.sourceUrlOrFileId} · Date: {src.publicationOrAccessDate}
                        </div>
                        {src.conflictingEvidenceNote && (
                          <div className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400">
                            Conflict Note: {src.conflictingEvidenceNote}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </SectionCard>

              {projectPackages.length > 0 && (
                <SectionCard
                  title="Linked Script Research Dossier"
                  meta="Brain knowledge & factual verification checks attached to this project's screenplay package"
                >
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                    <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                      <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Research Insights
                      </div>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[#52525B] dark:text-slate-300">
                        {projectPackages[0].researchDossier.researchInsights.map((ins) => (
                          <li key={ins}>{ins}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                      <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Verification Checklist & Brain Rules
                      </div>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-[#52525B] dark:text-slate-300">
                        {projectPackages[0].researchDossier.verificationChecklist.map((chk) => (
                          <li key={chk}>{chk}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </SectionCard>
              )}
            </div>
          )}

          {activeTab === 'assets' && (
            <SectionCard title="Isolated Project Asset Registry" meta="Immutable originals preserved; proposed/synthetic renders explicitly labelled">
              <FileUpload onUpload={(file) => onUploadFile(project.id, file)} />
              {assets.length === 0 ? (
                <p className="text-xs text-slate-500">No assets registered in this project namespace yet.</p>
              ) : (
                <div className="divide-y divide-[#E4E4E7]/70 text-xs dark:divide-[#2A2A2A]">
                  {assets.map((asset) => (
                    <div key={asset.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                      <div>
                        <div className="font-mono font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{asset.name}</div>
                        <div className="mt-0.5 text-slate-500 dark:text-slate-400">
                          {asset.format} · {asset.durationOrSize} ·{' '}
                          {asset.sha256 ? (
                            <a
                              href={aiposApi.projectFileUrl(project.id, asset.id)}
                              download={asset.name}
                              className="font-medium text-[var(--studio-accent)] underline underline-offset-4"
                            >
                              Download<span className="sr-only"> {asset.name} {asset.version}</span>
                            </a>
                          ) : (
                            <span className="font-mono">{asset.storageKey} (DEMO record, no file)</span>
                          )}
                        </div>
                        <div className="mt-0.5 text-[11px] text-[#52525B] dark:text-slate-300">
                          Provenance: {asset.provenanceLabel}
                        </div>
                      </div>
                      <StatusText
                        tone={asset.isSyntheticOrProposed ? 'amber' : asset.immutableOriginal ? 'green' : 'blue'}
                        label={
                          asset.isSyntheticOrProposed
                            ? 'Proposed / Labelled'
                            : asset.immutableOriginal && !asset.sha256
                              ? 'Immutable Master'
                              : asset.version
                        }
                      />
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'characters' && (
            <SectionCard title="Characters / Diarised Speakers" meta="Canonical identities, continuity rules, and voice consent records">
              {characters.length === 0 ? (
                <p className="text-xs text-slate-500">No character or speaker records added to this project yet.</p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                  {characters.map((ch) => (
                    <div key={ch.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{ch.canonicalName}</span>
                        <StatusText tone={ch.consentVerified ? 'green' : 'red'} label={ch.consentVerified ? 'Consent Verified' : 'Consent Pending'} />
                      </div>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">{ch.roleOrLabel} · {ch.voiceProfile}</div>
                      <p className="mt-2 text-[#52525B] dark:text-slate-300">Continuity: {ch.continuityRules}</p>
                      <p className="mt-1 text-[11px] text-slate-500">{ch.appearanceNotes}</p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'script' && (
            <div className="space-y-6">
              {(() => {
                const projectPackages = records.scriptPackages;
                const targetVertical: ProductionVertical =
                  project.vertical !== 'universal-clipping' ? project.vertical : 'movie';
                return (
                  <SectionCard
                    title="Script / Verified Transcript"
                    meta="Primary-source quotes, writers-room screenplay scenes, and final-edited-audio diarised timecodes"
                    action={
                      <button
                        type="button"
                        onClick={() => onOpenScriptEngine(targetVertical)}
                        className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                      >
                        <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Open in Script Production Engine</span>
                      </button>
                    }
                  >
                    {projectPackages.length > 0 && (
                      <div className="mb-4 space-y-2 rounded-lg border border-blue-200 bg-blue-50/70 p-3.5 text-xs dark:border-blue-900/60 dark:bg-blue-950/25">
                        {projectPackages.slice(0, 1).map((pkg) => (
                          <div key={pkg.id} className="space-y-1.5">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                                Script Package: {pkg.title} ({pkg.format} · {pkg.targetLength})
                              </span>
                              <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                                Lead: {pkg.leadAgentTeam}
                              </span>
                            </div>
                            <p className="text-[#3F3F46] dark:text-slate-300">{pkg.logline}</p>
                            {pkg.researchDossier?.researchInsights?.[0] && (
                              <div className="text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                                <span className="font-semibold text-[#0A0A0A] dark:text-slate-200">Research Insight:</span>{' '}
                                {pkg.researchDossier.researchInsights[0]}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    {scripts.length === 0 ? (
                      <p className="text-xs text-slate-500">
                        No script scenes or transcript lines indexed yet. Launch the Script Production Engine to generate ideas, hooks, research dossiers, and scene breakdowns for this project.
                      </p>
                    ) : (
                      <div className="space-y-3 text-xs">
                        {scripts.map((line) => (
                          <div key={line.id} className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                            <div className="flex items-center justify-between font-mono text-[11px] text-amber-700 dark:text-amber-400">
                              <span>{line.timecodeOrScene}</span>
                              <span>{line.speakerOrCharacter}</span>
                            </div>
                            <p className="mt-1.5 text-[#0A0A0A] dark:text-slate-200">{line.text}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </SectionCard>
                );
              })()}

              <SectionCard
                title="Subtitles & Localization Track Studio (Part H)"
                meta="Transcribed from final edited audio (not screenplay-only) with dialect verification and <= 17 CPS reading-speed check"
              >
                <div className="space-y-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <Languages className="mr-1 h-4 w-4 text-blue-700 dark:text-blue-400" />
                      {availableLanguages.map((lang) => (
                        <button
                          key={lang}
                          type="button"
                          onClick={() => setSubtitleLang(lang)}
                          className={`rounded border px-2.5 py-1 transition-colors ${
                            subtitleLang === lang
                              ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                              : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] hover:bg-slate-100 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200'
                          }`}
                        >
                          {lang}
                        </button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      {(['SRT', 'VTT', 'ASS'] as const).map((fmt) => (
                        <button
                          key={fmt}
                          type="button"
                          onClick={() => setSubtitleFormat(fmt)}
                          className={`rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                            subtitleFormat === fmt
                              ? 'border-amber-600 bg-amber-600 text-white'
                              : 'border-[#E4E4E7] bg-white text-slate-600 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-300'
                          }`}
                        >
                          .{fmt.toLowerCase()}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#E4E4E7] bg-[#FAFAFA] px-3 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60">
                    <span>
                      Reading-Speed Telemetry (DEMO): <strong className="font-mono tabular-nums">{estimatedCps} CPS</strong>
                    </span>
                    <StatusText
                      tone={estimatedCps <= 17 ? 'green' : 'amber'}
                      label={estimatedCps <= 17 ? 'Within <=17 CPS Limit' : 'Exceeds 17 CPS — Split Caption Recommended'}
                    />
                  </div>

                  <pre className="overflow-x-auto rounded-lg border border-[#2A2A2A] bg-[#0A0A0A] p-3 font-mono text-[11px] leading-relaxed text-slate-200">
                    {subtitlePreview}
                  </pre>
                </div>
              </SectionCard>
            </div>
          )}

          {activeTab === 'storyboard' && (
            <SectionCard
              title="Visual Storyboard & Camera Look Board (DEMO)"
              meta="Translates each approved script scene into camera framing, lighting, continuity cues & AI video prompts"
              action={
                <button
                  type="button"
                  onClick={() =>
                    onOpenScriptEngine(
                      project.vertical !== 'universal-clipping' ? project.vertical : 'movie'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                >
                  <Film className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                  <span>Edit Scenes in Script Kitchen</span>
                </button>
              }
            >
              {projectPackages.length === 0 || projectPackages[0].scenes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No script scenes generated for this project yet. Cook a script in the Script Production Engine to populate visual storyboard panels automatically.
                </p>
              ) : (
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
                  {projectPackages[0].scenes.map((scene, idx) => (
                    <div
                      key={scene.id}
                      className="flex flex-col justify-between rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                          <span>FRAME {String(idx + 1).padStart(2, '0')} · {scene.sceneHeading}</span>
                          <span>{scene.contextTag.toUpperCase()}</span>
                        </div>
                        <div className="mt-2 rounded border border-dashed border-[#D4D4D8] bg-slate-900/95 p-3 font-mono text-[11px] leading-relaxed text-slate-200 dark:border-[#303030]">
                          <div className="text-[10px] uppercase tracking-wide text-blue-400">
                            Camera & Visual Intent (DEMO Frame Preview)
                          </div>
                          <p className="mt-1 text-slate-100">{scene.visualOrDirectionCue}</p>
                        </div>
                        <div className="mt-2.5">
                          <div className="text-[11px] font-semibold text-[#0A0A0A] dark:text-slate-200">
                            Video Generation Adapter Prompt
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-slate-300">
                            {scene.videoGenerationPrompt}
                          </p>
                        </div>
                      </div>
                      <div className="mt-3 border-t border-[#E4E4E7]/70 pt-2 text-[11px] text-slate-500 dark:border-[#2A2A2A] dark:text-slate-400">
                        Voice Cue: {scene.voiceoverDirection}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'shot-list' && (
            <SectionCard
              title="Production Shot List & Continuity Checklist (DEMO)"
              meta="Structured scene-to-shot durations, dialogue/VO assignments, continuity locks & caption readiness"
            >
              {projectPackages.length === 0 || projectPackages[0].scenes.length === 0 ? (
                <p className="text-xs text-slate-500">
                  No structured shot list available yet. Approve or cook a script package to derive shot timings and asset requirements.
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-[#E4E4E7] text-[11px] text-slate-500 dark:border-[#2A2A2A] dark:text-slate-400">
                        <th className="py-2 pr-3 font-medium">Shot #</th>
                        <th className="py-2 pr-3 font-medium">Scene / Visual Setup</th>
                        <th className="py-2 pr-3 font-medium">Speaker / Audio Cue</th>
                        <th className="py-2 pr-3 font-medium">Est. Duration</th>
                        <th className="py-2 pr-3 font-medium">Continuity / Fact Guardrail</th>
                        <th className="py-2 font-medium">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                      {projectPackages[0].scenes.map((scene, idx) => {
                        const wordEst = Math.max(12, scene.dialogueOrNarration.split(/\s+/).length);
                        const estSec = Math.max(8, Math.round(wordEst / 2.3));
                        return (
                          <tr key={scene.id} className="align-top">
                            <td className="py-3 pr-3 font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                              SH-{String(idx + 1).padStart(2, '0')}
                            </td>
                            <td className="py-3 pr-3">
                              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                                {scene.sceneHeading}
                              </div>
                              <div className="mt-0.5 text-[11px] text-[#52525B] dark:text-slate-300">
                                {scene.visualOrDirectionCue}
                              </div>
                            </td>
                            <td className="py-3 pr-3">
                              <div className="font-medium text-[#0A0A0A] dark:text-slate-200">
                                {scene.speakerOrCharacter}
                              </div>
                              <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                                {scene.voiceoverDirection}
                              </div>
                            </td>
                            <td className="py-3 pr-3 font-mono tabular-nums whitespace-nowrap text-[#0A0A0A] dark:text-slate-200">
                              {estSec}s
                            </td>
                            <td className="py-3 pr-3 text-[11px] text-[#52525B] dark:text-slate-300">
                              {scene.continuityOrFactNote}
                            </td>
                            <td className="py-3 whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 font-mono text-[11px] text-blue-700 dark:text-blue-400">
                                <ListChecks className="h-3.5 w-3.5" />
                                <span>{projectPackages[0].directorTakeover.takenOver ? 'In Queue' : 'Planned'}</span>
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'timeline' && (
            <div className="space-y-6">
              <SectionCard
                title="Timeline / Clipping Candidates"
                action={
                  project.division === 'clipping' ? (
                    <button
                      type="button"
                      onClick={() => onNavigate('clipping-queue')}
                      className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                    >
                      Open Full Clip Review Queue
                    </button>
                  ) : undefined
                }
              >
                {clipCandidates.length > 0 ? (
                  <div className="space-y-3 text-xs">
                    {clipCandidates.map((c) => (
                      <div key={c.id} className="flex items-center justify-between rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                        <div>
                          <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{c.title}</div>
                          <div className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                            {c.startTimecode} – {c.endTimecode} ({c.durationSec}s)
                          </div>
                        </div>
                        <StatusText
                          tone={c.status === 'approved' ? 'green' : 'amber'}
                          label={c.status.replace('_', ' ')}
                        />
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-2 text-xs">
                    <div className="text-[#52525B] dark:text-slate-300">
                      Production sequence timeline ({project.progressPct}% assembled in DEMO studio workspace).
                    </div>
                    <div className="grid grid-cols-6 gap-1.5 rounded border border-[#2A2A2A] bg-[#0A0A0A] p-3 font-mono text-[11px] text-slate-200">
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        style={{ transformOrigin: 'left' }}
                        transition={{ duration: 0.35, ease: STUDIO_EASE }}
                        className="col-span-2 rounded bg-blue-900/70 p-2"
                      >
                        SEQ 01 · Establish
                      </motion.div>
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        style={{ transformOrigin: 'left' }}
                        transition={{ duration: 0.35, delay: 0.08, ease: STUDIO_EASE }}
                        className="col-span-2 rounded bg-[#1A1A1A] p-2"
                      >
                        SEQ 02 · Rising Arc
                      </motion.div>
                      <motion.div
                        initial={{ scaleX: 0 }}
                        animate={{ scaleX: 1 }}
                        style={{ transformOrigin: 'left' }}
                        transition={{ duration: 0.35, delay: 0.16, ease: STUDIO_EASE }}
                        className="col-span-1 rounded bg-emerald-900/70 p-2"
                      >
                        SEQ 03
                      </motion.div>
                      <div className="col-span-1 rounded border border-dashed border-slate-600 p-2 text-slate-400">
                        SEQ 04
                      </div>
                    </div>
                  </div>
                )}
              </SectionCard>

              <SectionCard
                title="Smart Advertising & Safe-Zone Insertion Policy (Part H)"
                meta="Optional by project/channel; ad-free master always preserved; strict child-safe exclusions on cartoons"
              >
                <div className="space-y-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
                    <div>
                      <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                        <span>Dynamic Pre/Mid/Post-Roll Ad Markers</span>
                      </div>
                      <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                        {project.vertical === 'cartoon'
                          ? 'Locked OFF by Child-Safe Governance (KN-002): children’s cartoons exclude monetization ad breaks.'
                          : 'Placed away from active dialogue, emotional peaks, reveals, and documentary editorial claims. Sponsorships are labelled separately.'}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <StatusText tone="green" label="Ad-Free Master Preserved" />
                      <button
                        type="button"
                        onClick={() => onToggleAdPolicy(project.id, !project.adInsertionEnabled)}
                        className={`rounded-md px-3 py-1.5 font-medium transition-colors ${
                          project.adInsertionEnabled
                            ? 'bg-emerald-700 text-white hover:bg-emerald-800 dark:bg-emerald-600'
                            : 'border border-[#E4E4E7] bg-white text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200'
                        }`}
                      >
                        {project.adInsertionEnabled ? 'Ad Markers Enabled' : 'Enable Ad Markers'}
                      </button>
                    </div>
                  </div>

                  {project.adInsertionEnabled && project.vertical !== 'cartoon' && (
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                      <div className="rounded border border-[#E4E4E7] p-2.5 dark:border-[#2A2A2A]">
                        <div className="font-mono text-[11px] text-amber-700 dark:text-amber-400">PRE-ROLL · 00:00:00</div>
                        <div className="mt-0.5 text-[#0A0A0A] dark:text-slate-200">Optional Bumper (External Distribution Only)</div>
                      </div>
                      <div className="rounded border border-[#E4E4E7] p-2.5 dark:border-[#2A2A2A]">
                        <div className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">MID-ROLL SAFE GAP · 00:04:12</div>
                        <div className="mt-0.5 text-[#0A0A0A] dark:text-slate-200">Scene transition silence (no dialogue or peak cut)</div>
                      </div>
                      <div className="rounded border border-[#E4E4E7] p-2.5 dark:border-[#2A2A2A]">
                        <div className="font-mono text-[11px] text-blue-700 dark:text-blue-400">POST-ROLL · END CARD</div>
                        <div className="mt-0.5 text-[#0A0A0A] dark:text-slate-200">Clear editorial/sponsorship separator</div>
                      </div>
                    </div>
                  )}
                </div>
              </SectionCard>
            </div>
          )}

          {activeTab === 'tasks' && (
            <SectionCard title="Project-Scoped Worker Queue">
              {tasks.length === 0 ? (
                <p className="text-xs text-slate-500">No active tasks queued for this project.</p>
              ) : (
                <div className="divide-y divide-[#E4E4E7]/70 text-xs dark:divide-[#2A2A2A]">
                  {tasks.map((t) => (
                    <div key={t.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                      <div>
                        <div className="font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{t.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {t.engine} · Idempotency: <span className="font-mono">{t.idempotencyKey}</span> · Retries {t.retries}/{t.maxRetries}
                        </div>
                        {t.blocker && (
                          <div className="mt-0.5 text-[11px] text-rose-700 dark:text-rose-400">{t.blocker}</div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <StatusText
                          tone={t.status === 'running' ? 'blue' : t.status === 'blocked' || t.status === 'failed' ? 'red' : 'amber'}
                          label={t.status.replace('_', ' ')}
                        />
                        {t.status === 'running' ? (
                          <button
                            type="button"
                            onClick={() => onControlTask(t.id, 'pause')}
                            className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] px-2 py-1 text-[11px] dark:border-[#2A2A2A]"
                          >
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onControlTask(t.id, 'resume')}
                            disabled={t.status === 'blocked' || t.status === 'failed'}
                            className="inline-flex items-center gap-1 rounded border border-[#E4E4E7] px-2 py-1 text-[11px] disabled:opacity-40 dark:border-[#2A2A2A]"
                          >
                            <Play className="h-3 w-3" />
                            <span>Resume</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onControlTask(t.id, 'retry')}
                          disabled={t.status === 'blocked'}
                          className="inline-flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-[11px] text-amber-800 disabled:opacity-40 dark:border-amber-800 dark:text-amber-300"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Retry</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onControlTask(t.id, 'cancel')}
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] text-rose-700 dark:border-rose-900 dark:text-rose-300"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'quality' && (
            <SectionCard
              title="Quality & Film Excellence Diagnostics"
              meta="Critical rights, factual, safety, or integrity defects override any numeric composite score"
            >
              {project.excellenceComposite ? (
                <div className="space-y-4 text-xs">
                  {project.excellenceComposite.overrideActive && (
                    <div className="rounded-md border border-rose-200 bg-rose-50 p-3 text-rose-800 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                      <ShieldAlert className="mr-1.5 inline h-4 w-4" />
                      <strong>Quality Override Active:</strong> {project.excellenceComposite.overrideReason}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                    {[
                      ['Story (15%)', project.excellenceComposite.story],
                      ['Direction (15%)', project.excellenceComposite.direction],
                      ['Cinematography (15%)', project.excellenceComposite.cinematography],
                      ['Editing (10%)', project.excellenceComposite.editing],
                      ['Sound (10%)', project.excellenceComposite.sound],
                      ['Continuity (10%)', project.excellenceComposite.continuity],
                      ['Prod. Design (10%)', project.excellenceComposite.productionDesign],
                      ['VFX (5%)', project.excellenceComposite.vfx],
                      ['Technical (5%)', project.excellenceComposite.technical],
                      ['Originality (5%)', project.excellenceComposite.originality],
                    ].map(([label, score]) => (
                      <div key={String(label)} className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{label}</div>
                        <div className="mt-1 font-mono text-lg font-semibold tabular-nums">{score}/100</div>
                        <AnimatedProgressBar pct={Number(score)} className="mt-1.5" />
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[#52525B] dark:text-slate-300">
                  Clipping QC checks audio sync, 9:16 safe-zone framing, verbatim hook traces, and caption reading-speed limits (DEMO).
                </p>
              )}
            </SectionCard>
          )}

          {activeTab === 'rights' && (
            <SectionCard title="Project Rights Register" meta="Automated similarity scanning is never legal clearance">
              {rights.length === 0 ? (
                <p className="text-xs text-slate-500">No rights alerts logged; baseline source clearance attached.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {rights.map((r) => (
                    <div key={r.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{r.assetOrClaim}</span>
                        <StatusText
                          tone={r.riskState === 'Green' ? 'green' : r.riskState === 'Amber' ? 'amber' : 'red'}
                          label={`Risk ${r.riskState}`}
                        />
                      </div>
                      <div className="mt-1 text-slate-500 dark:text-slate-400">
                        Owner: {r.sourceOwnership} · Evidence: {r.licenceEvidence}
                      </div>
                      <p className="mt-1.5 text-[#52525B] dark:text-slate-300">{r.notes}</p>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}

          {activeTab === 'costs' && (
            <SectionCard title="Project Cost Ledger (DEMO)" meta="Estimate -> Reserve -> Settle -> Release unused reserve">
              <div className="mb-4 grid grid-cols-3 gap-4 text-xs">
                <div className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                  <div className="text-slate-500 dark:text-slate-400">Hard Budget Cap</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">${project.budgetCapUsd.toFixed(2)}</div>
                </div>
                <div className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                  <div className="text-slate-500 dark:text-slate-400">Active Reservation</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">${project.reservedUsd.toFixed(2)}</div>
                </div>
                <div className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                  <div className="text-slate-500 dark:text-slate-400">Settled Spend (DEMO)</div>
                  <div className="mt-1 font-mono text-lg font-semibold tabular-nums">${project.spentUsd.toFixed(2)}</div>
                </div>
              </div>
              {costs.map((c) => (
                <div key={c.id} className="flex items-center justify-between border-t border-[#E4E4E7]/70 py-2.5 text-xs dark:border-[#2A2A2A]">
                  <div>
                    <div className="font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{c.operation}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{c.providerName} · {c.units}</div>
                  </div>
                  <div className="font-mono tabular-nums font-medium">${c.settledUsd.toFixed(2)}</div>
                </div>
              ))}
            </SectionCard>
          )}

          {activeTab === 'versions' && (
            <SectionCard title="Immutable Version History" meta="No destructive overwrite of originals or approved releases">
              <div className="space-y-2 text-xs">
                {assets.map((a) => (
                  <div key={a.id} className="flex items-center justify-between border-b border-[#E4E4E7]/70 py-2 dark:border-[#2A2A2A]">
                    <span>{a.name}</span>
                    <span className="font-mono text-amber-700 dark:text-amber-400">{a.version}</span>
                  </div>
                ))}
                {assets.length === 0 && <p className="text-slate-500">Initial v1.0 workspace snapshot active.</p>}
              </div>
            </SectionCard>
          )}

          {activeTab === 'approvals' && (
            <SectionCard title="Project Approval Gates">
              {approvals.length === 0 ? (
                <p className="text-xs text-slate-500">No pending Owner approval gates for this project.</p>
              ) : (
                <div className="space-y-3 text-xs">
                  {approvals.map((a) => (
                    <div key={a.id} className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">{a.title}</span>
                        <StatusText
                          tone={a.status === 'approved' ? 'green' : a.status === 'rejected' ? 'red' : 'amber'}
                          label={a.status}
                        />
                      </div>
                      <p className="mt-1 text-[#52525B] dark:text-slate-300">{a.riskSummary}</p>
                      <div className="mt-3 flex items-center gap-2">
                        {a.status === 'pending' ? (
                          <>
                            <motion.button
                              whileTap={{ scale: 0.98 }}
                              type="button"
                              onClick={() => onApprovalDecision(a.id, 'approved')}
                              className="rounded bg-blue-700 px-3 py-1.5 font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              Approve Gate
                            </motion.button>
                            <motion.button
                              whileTap={{ scale: 0.98 }}
                              type="button"
                              onClick={() => onApprovalDecision(a.id, 'rejected')}
                              className="rounded border border-[#E4E4E7] px-3 py-1.5 font-medium text-slate-700 dark:border-[#2A2A2A] dark:text-slate-200"
                            >
                              Reject
                            </motion.button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApprovalDecision(a.id, 'pending')}
                            className="text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Undo Decision
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionCard>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
