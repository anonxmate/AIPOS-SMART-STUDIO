import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Brain,
  Film,
  Megaphone,
  Pause,
  PenTool,
  Play,
  RotateCcw,
  Scissors,
  TrendingUp,
  Users,
  XCircle,
} from 'lucide-react';
import type { ProjectStatus, ScreenId, WorkspaceSnapshot } from '../../types/aipos';
import {
  AnimatedProgressBar,
  ConfirmDialog,
  PageHeader,
  STUDIO_EASE,
  SectionCard,
  StatusText,
} from '../ui/Primitives';
import { TiltCard3D } from '../ui/TiltCard3D';
import { StudioOrchestrationStage3D } from '../three/StudioOrchestrationStage3D';

export function CommandCentre({
  workspace,
  darkMode,
  onNavigate,
  onOpenProject,
  onControlProject,
  onResetDemo,
}: {
  workspace: WorkspaceSnapshot;
  darkMode: boolean;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onControlProject: (
    projectId: string,
    payload: { status?: ProjectStatus; priority?: 'high' | 'normal' | 'low' }
  ) => void;
  onResetDemo: () => void;
}) {
  const [divisionFilter, setDivisionFilter] = useState<'all' | 'production' | 'clipping'>('all');
  const [verticalFilter, setVerticalFilter] = useState<string>('all');
  const [priorityFilter, setPriorityFilter] = useState<string>('all');
  const [stateFilter, setStateFilter] = useState<string>('all');
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [activeSectionTab, setActiveSectionTab] = useState<'projects' | 'telemetry' | 'governance'>('projects');

  const hasActiveFilters =
    divisionFilter !== 'all' || verticalFilter !== 'all' || priorityFilter !== 'all' || stateFilter !== 'all';

  const resetFilters = () => {
    setDivisionFilter('all');
    setVerticalFilter('all');
    setPriorityFilter('all');
    setStateFilter('all');
  };

  const movieCount = workspace.projects.filter((p) => p.vertical === 'movie').length;
  const docCount = workspace.projects.filter((p) => p.vertical === 'documentary').length;
  const cartoonCount = workspace.projects.filter((p) => p.vertical === 'cartoon').length;
  const realEstateCount = workspace.projects.filter((p) => p.vertical === 'real-estate').length;
  const facelessCount = workspace.projects.filter((p) => p.vertical === 'faceless').length;
  const clippingCount = workspace.projects.filter((p) => p.division === 'clipping').length;

  const queuedTasks = workspace.tasks.filter((t) => t.status === 'queued').length;
  const runningTasks = workspace.tasks.filter((t) => t.status === 'running').length;
  const blockedTasks = workspace.tasks.filter((t) => t.status === 'blocked').length;
  const failedTasks = workspace.tasks.filter((t) => t.status === 'failed').length;
  const reviewTasks = workspace.clipCandidates.filter((c) => c.status === 'pending_review').length;
  const approvalTasks = workspace.tasks.filter((t) => t.status === 'awaiting_approval').length;
  const completedTasks = workspace.tasks.filter((t) => t.status === 'completed').length;

  const totalSpent = workspace.projects.reduce((s, p) => s + p.spentUsd, 0);
  const totalReserved = workspace.projects.reduce((s, p) => s + p.reservedUsd, 0);
  const totalCap = workspace.projects.reduce((s, p) => s + p.budgetCapUsd, 0);
  const totalRemaining = Math.max(0, totalCap - totalSpent - totalReserved);

  const filteredProjects = workspace.projects.filter((p) => {
    if (divisionFilter !== 'all' && p.division !== divisionFilter) return false;
    if (verticalFilter !== 'all' && p.vertical !== verticalFilter) return false;
    if (priorityFilter !== 'all' && p.priority !== priorityFilter) return false;
    if (stateFilter !== 'all' && p.status !== stateFilter) return false;
    return true;
  });

  const telemetry = workspace.resourceTelemetry;
  const workerPct = Math.round((telemetry.workerSlotsUsed / Math.max(1, telemetry.workerSlotsTotal)) * 100);
  const storagePct = Math.round((telemetry.storageUsedGb / Math.max(1, telemetry.storageQuotaGb)) * 100);

  const projectToCancel = workspace.projects.find((p) => p.id === confirmCancelId);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Command Centre"
        subtitle="Unified orchestration across Full Media Production Studio, Advanced Smart Intelligence Clipping Studio, and AIPOS Brain Centre."
        maturity="Implemented (Demo)"
        actions={
          <div className="flex items-center gap-2">
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => onNavigate('brain-feeding')}
              className="rounded-md border border-[#E2E5EA] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]"
            >
              Feed Brain Centre
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={onResetDemo}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E2E5EA] bg-white px-3 py-2 text-xs font-medium text-[#4B5563] transition-colors hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-300 dark:hover:bg-[#1E293B]"
              title="Reset sample DEMO dataset to baseline"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Demo Data</span>
            </motion.button>
          </div>
        }
      />

      {/* Explicit DEMO & Authority Disclaimer */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: 0.04, ease: STUDIO_EASE }}
        className="rounded-lg border border-[#E2E5EA] bg-white px-4 py-3 text-xs text-[#4B5563] dark:border-[#1F2A3C] dark:bg-[#121824] dark:text-[#9CA3AF]"
      >
        <span className="font-semibold text-amber-700 dark:text-amber-400">DEMO ENVIRONMENT NOTICE:</span>{' '}
        All project counts, cost estimates, queue depths, and provider records shown below use sample demonstration data and mock adapters. External providers are explicitly marked unverified until credentials, terms, and Owner approvals are recorded.
      </motion.div>

      {/* Start Here — 1-Click Studio Launchpad */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {[
          {
            step: '01. Production Scripting',
            title: 'Write & Spice a Script',
            desc: 'Story Kitchen, viral retention check, costing & Director handover',
            screen: 'production-script-engine' as ScreenId,
            icon: PenTool,
          },
          {
            step: '02. Trailers & Campaigns',
            title: 'Trailers & Release Rollout',
            desc: 'SITE moment picker, spoiler ceiling & 7-stage rollout calendar',
            screen: 'production-trailer' as ScreenId,
            icon: Film,
          },
          {
            step: '03. SEO & Growth Team',
            title: 'SEO & Organic Viral Growth',
            desc: 'Search-intent titles, hook packaging, chapters & viral clusters',
            screen: 'seo-growth' as ScreenId,
            icon: TrendingUp,
          },
          {
            step: '04. Content Studio',
            title: 'Content Studio & Social Pages',
            desc: 'Distributes productions, trailers & clips; turns audience comments into ideas',
            screen: 'content-studio' as ScreenId,
            icon: Megaphone,
          },
          {
            step: '05. Clipping Studio',
            title: 'Clip Any Long Video',
            desc: 'Source timecodes, truthful hooks, reaction proof & captions',
            screen: 'clipping-home' as ScreenId,
            icon: Scissors,
          },
          {
            step: '06. Autonomous Brain',
            title: 'Feed & Train the Brain',
            desc: 'Ingest online courses & docs, self-practice drills & apply playbooks',
            screen: 'brain-feeding' as ScreenId,
            icon: Brain,
          },
        ].map((card) => {
          const Icon = card.icon;
          return (
            <motion.button
              key={card.screen}
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.985 }}
              type="button"
              onClick={() => onNavigate(card.screen)}
              className="flex items-start gap-3 rounded-lg border border-[#E2E5EA] bg-white p-4 text-left transition-colors hover:border-blue-500 dark:border-[#1F2A3C] dark:bg-[#121824] dark:hover:border-blue-500"
            >
              <div className="rounded-md bg-[#F4F5F7] p-2.5 text-blue-700 dark:bg-[#172030] dark:text-blue-400">
                <Icon className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="font-mono text-[10px] font-semibold text-amber-700 dark:text-amber-400">
                  {card.step}
                </div>
                <div className="mt-0.5 text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  {card.title}
                </div>
                <p className="mt-1 text-[11px] leading-snug text-[#4B5563] dark:text-[#9CA3AF]">
                  {card.desc}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      {/* Studio Organization: All 7 Teams, Roles & End-to-End Pipeline */}
      <SectionCard
        delay={0.05}
        title={`Studio Teams, Roles & End-to-End Pipeline (${workspace.studioTeams.length} Specialist Teams)`}
        meta="AIPOS operates as a full multi-team media organization — from Scripting & Production through SEO Optimization, Content Studio Social Distribution, Audience Feedback Loops, and Autonomous Brain Learning."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate('content-studio')}
              className="rounded-md border border-[#E2E5EA] px-2.5 py-1 text-xs font-medium text-[#111827] hover:bg-slate-50 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
            >
              Open Content Studio
            </button>
            <button
              type="button"
              onClick={() => onNavigate('seo-growth')}
              className="rounded-md bg-blue-700 px-2.5 py-1 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Open SEO Team
            </button>
          </div>
        }
      >
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-md border border-[#E2E5EA] bg-[#F9FAFB] px-3 py-2 text-[11px] text-[#374151] dark:border-[#1F2A3C] dark:bg-[#172030]/60 dark:text-slate-300">
          <span className="font-semibold text-blue-700 dark:text-blue-400">Operating Pipeline:</span>
          <span>1. Brain Academy & Research</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span>2. Production & Scripting</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span>3. Trailers (SITE) & Clipping</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span className="font-semibold text-teal-700 dark:text-teal-400">4. SEO & Viral Growth</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span className="font-semibold text-amber-700 dark:text-amber-400">5. Content Studio & Social Pages</span>
          <ArrowRight className="h-3 w-3 text-slate-400" />
          <span>6. Audience Requests Loop Back</span>
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {workspace.studioTeams.map((team) => (
            <div
              key={team.id}
              className="flex flex-col justify-between rounded-lg border border-[#E2E5EA] bg-[#F9FAFB]/70 p-3.5 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]/40"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                    {team.pillar}
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 dark:text-slate-400">
                    <Users className="h-3 w-3" />
                    {team.leadRole}
                  </span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  {team.name}
                </h3>
                <p className="mt-1 text-[11px] leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
                  {team.coreMandate}
                </p>
                <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                  Roles: {team.rolesIncluded.join(' · ')}
                </div>
                <div className="mt-2.5 space-y-1 border-t border-[#E2E5EA]/70 pt-2 text-[11px] dark:border-[#1F2A3C]">
                  <div>
                    <span className="font-medium text-[#111827] dark:text-slate-200">In:</span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">{team.receivesFrom}</span>
                  </div>
                  <div>
                    <span className="font-medium text-[#111827] dark:text-slate-200">Out:</span>{' '}
                    <span className="text-slate-500 dark:text-slate-400">{team.handsOffTo}</span>
                  </div>
                  <div className="text-amber-700 dark:text-amber-400">
                    Gate: {team.approvalBoundary}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(team.targetScreen)}
                className="mt-3 inline-flex items-center justify-between rounded border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-[11px] font-medium text-[#111827] transition-colors hover:border-blue-500 dark:border-[#1F2A3C] dark:bg-[#121824] dark:text-slate-200"
              >
                <span>Open {team.name}</span>
                <ArrowUpRight className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
              </button>
            </div>
          ))}
        </div>
      </SectionCard>

      {/* Interactive 3D Spatial Orchestration Stage */}
      <StudioOrchestrationStage3D
        projects={workspace.projects}
        darkMode={darkMode}
        onNavigate={onNavigate}
        onOpenProject={onOpenProject}
        onControlProject={onControlProject}
      />

      {/* Top KPI Strip (3D Perspective Tilt Cards) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            delay: 0.05,
            content: (
              <>
                <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                  Active Projects by Vertical (DEMO)
                </div>
                <div className="mt-2.5 grid grid-cols-3 gap-x-3 gap-y-1.5 text-xs">
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">{movieCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Movies</span>
                  </div>
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">{docCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Docs</span>
                  </div>
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">{cartoonCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Cartoons</span>
                  </div>
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">{realEstateCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Real Est.</span>
                  </div>
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">{facelessCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Faceless</span>
                  </div>
                  <div>
                    <span className="font-mono font-semibold tabular-nums text-teal-700 dark:text-teal-400">{clippingCount}</span>{' '}
                    <span className="text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">Clipping</span>
                  </div>
                </div>
              </>
            ),
          },
          {
            delay: 0.09,
            content: (
              <>
                <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                  Task Queue States (DEMO)
                </div>
                <div className="mt-2 grid grid-cols-4 gap-1.5 text-center">
                  <div>
                    <div className="font-mono text-base font-semibold tabular-nums text-blue-700 dark:text-blue-400">{runningTasks}</div>
                    <div className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">Running</div>
                  </div>
                  <div>
                    <div className="font-mono text-base font-semibold tabular-nums text-[#111827] dark:text-slate-200">{queuedTasks}</div>
                    <div className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">Queued</div>
                  </div>
                  <div>
                    <div className="font-mono text-base font-semibold tabular-nums text-rose-700 dark:text-rose-400">{blockedTasks + failedTasks}</div>
                    <div className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">Blk/Fail</div>
                  </div>
                  <div>
                    <div className="font-mono text-base font-semibold tabular-nums text-amber-700 dark:text-amber-400">{reviewTasks + approvalTasks}</div>
                    <div className="text-[10px] text-[#4B5563] dark:text-[#9CA3AF]">Rev/Gate</div>
                  </div>
                </div>
                <div className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  Completed: <span className="font-mono tabular-nums">{completedTasks}</span> · Failed: <span className="font-mono tabular-nums">{failedTasks}</span>
                </div>
              </>
            ),
          },
          {
            delay: 0.13,
            content: (
              <>
                <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                  Cost Snapshot (DEMO)
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                    ${totalSpent.toFixed(2)}
                  </span>
                  <span className="font-mono text-xs tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
                    / ${totalCap.toFixed(0)} cap
                  </span>
                </div>
                <div className="mt-2 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                  Reserved: <span className="font-mono tabular-nums">${totalReserved.toFixed(0)}</span> · Rem:{' '}
                  <span className="font-mono tabular-nums">${totalRemaining.toFixed(0)}</span>
                </div>
              </>
            ),
          },
          {
            delay: 0.17,
            content: (
              <>
                <div className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                  Resource Utilisation (DEMO)
                </div>
                <div className="mt-2 flex items-baseline gap-2">
                  <span className="font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                    {workerPct}%
                  </span>
                  <span className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                    {telemetry.workerSlotsUsed} / {telemetry.workerSlotsTotal} worker slots
                  </span>
                </div>
                <AnimatedProgressBar pct={workerPct} className="mt-2.5" />
              </>
            ),
          },
        ].map((card, i) => (
          <TiltCard3D key={i} delay={card.delay}>
            {card.content}
          </TiltCard3D>
        ))}
      </div>

      {/* Structured Command Centre Section Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-[#E2E5EA] bg-white p-1 dark:border-[#1F2A3C] dark:bg-[#121824]">
        {(
          [
            {
              id: 'projects',
              label: `01. Active Projects & Alerts (${workspace.projects.length})`,
            },
            {
              id: 'telemetry',
              label: `02. Resource Telemetry & Backlogs (${telemetry.queueDepth} queued)`,
            },
            {
              id: 'governance',
              label: `03. Providers & Audit Trail (${workspace.auditEvents.length})`,
            },
          ] as const
        ).map((tab) => {
          const active = activeSectionTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveSectionTab(tab.id)}
              className={`relative rounded-md px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'text-white'
                  : 'text-[#4B5563] hover:text-[#111827] dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {active && (
                <motion.div
                  layoutId="cmd-centre-section-tab"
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

      {activeSectionTab === 'telemetry' && (
        <SectionCard
          delay={0.08}
          title="Resource Telemetry & Pipeline Backlogs (DEMO)"
          meta="Simulated queue depth, worker concurrency, transcription/media backlogs, storage quota, and export packages"
        >
          <div className="grid grid-cols-2 gap-4 text-xs sm:grid-cols-3 lg:grid-cols-6">
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Queue Depth</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.queueDepth} jobs
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Worker Capacity</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.workerSlotsUsed} / {telemetry.workerSlotsTotal}
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Transcription Backlog</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.transcriptionBacklogJobs} pending
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Media Processing</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.mediaProcessingJobs} active
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Storage Used ({storagePct}%)</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.storageUsedGb} / {telemetry.storageQuotaGb} GB
              </div>
            </div>
            <div>
              <div className="text-[#4B5563] dark:text-[#9CA3AF]">Export Backlog</div>
              <div className="mt-1 font-mono text-lg font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                {telemetry.exportBacklogJobs} queued
              </div>
            </div>
          </div>
        </SectionCard>
      )}

      {activeSectionTab === 'projects' && (
        <div className="space-y-6">
          {/* Critical Alerts & Approval Blockers */}
          {workspace.projects.some((p) => p.status === 'blocked' || p.rightsState === 'Red') && (
            <SectionCard
              delay={0.08}
              title="Critical Alerts & Rights Blockers"
              meta="Items requiring human intervention before pipeline execution or export can continue"
              action={
                <button
                  type="button"
                  onClick={() => onNavigate('quality-rights')}
                  className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Open Quality & Rights Centre
                </button>
              }
            >
              <div className="divide-y divide-[#E2E5EA] dark:divide-[#1F2A3C]">
                {workspace.projects
                  .filter((p) => p.status === 'blocked' || p.rightsState === 'Red')
                  .map((p) => (
                    <div
                      key={p.id}
                      className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 text-xs">
                          <StatusText tone="red" label={`Rights ${p.rightsState}`} />
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-mono text-slate-500 dark:text-slate-400">{p.code}</span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-medium text-[#111827] dark:text-[#F3F4F6]">{p.title}</span>
                        </div>
                        <p className="mt-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                          <AlertTriangle
                            className="mr-1 inline h-3.5 w-3.5 text-rose-600 dark:text-rose-400"
                            aria-hidden="true"
                          />
                          {p.blockedReason || 'Blocked at human approval gate.'}
                        </p>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.98 }}
                        type="button"
                        onClick={() => onOpenProject(p.id)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E2E5EA] px-3 py-1.5 text-xs font-medium text-[#111827] hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
                      >
                        <span>Inspect Project</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </motion.button>
                    </div>
                  ))}
              </div>
            </SectionCard>
          )}

          {/* Multi-Project Orchestration Monitor */}
          <SectionCard
            delay={0.12}
            title="Concurrent Project Orchestration (DEMO)"
            meta="Filter by division, vertical, priority, and state across isolated workspaces"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter by vertical"
                  value={verticalFilter}
                  onChange={(e) => setVerticalFilter(e.target.value)}
                  className="rounded border border-[#E2E5EA] bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200"
                >
                  <option value="all">All Types</option>
                  <option value="movie">Movies</option>
                  <option value="documentary">Documentaries</option>
                  <option value="cartoon">Cartoons</option>
                  <option value="real-estate">Real Estate</option>
                  <option value="faceless">Faceless</option>
                  <option value="universal-clipping">Clipping</option>
                </select>
                <select
                  aria-label="Filter by priority"
                  value={priorityFilter}
                  onChange={(e) => setPriorityFilter(e.target.value)}
                  className="rounded border border-[#E2E5EA] bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200"
                >
                  <option value="all">All Priorities</option>
                  <option value="high">High Priority</option>
                  <option value="normal">Normal Priority</option>
                  <option value="low">Low Priority</option>
                </select>
                <select
                  aria-label="Filter by state"
                  value={stateFilter}
                  onChange={(e) => setStateFilter(e.target.value)}
                  className="rounded border border-[#E2E5EA] bg-white px-2.5 py-1 text-xs text-slate-700 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200"
                >
                  <option value="all">All States</option>
                  <option value="running">Running</option>
                  <option value="queued">Queued</option>
                  <option value="paused">Paused</option>
                  <option value="blocked">Blocked</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="rounded border border-[#E2E5EA] px-2.5 py-1 text-xs font-medium text-blue-700 hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:text-blue-400 dark:hover:bg-[#172030]"
                  >
                    Reset Filters
                  </button>
                )}
                <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 dark:bg-[#172030]">
                  {(['all', 'production', 'clipping'] as const).map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setDivisionFilter(tab)}
                      className={`relative rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        divisionFilter === tab
                          ? 'text-[#111827] dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                      }`}
                    >
                      {divisionFilter === tab && (
                        <motion.div
                          layoutId="cmd-division-filter"
                          transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                          className="absolute inset-0 rounded bg-white shadow-sm dark:bg-[#121824]"
                          aria-hidden="true"
                        />
                      )}
                      <span className="relative z-10">
                        {tab === 'all' ? 'All' : tab === 'production' ? 'Production' : 'Clipping'}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            }
          >
            {filteredProjects.length === 0 ? (
              <div className="py-10 text-center text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                <div>No projects match your current filters.</div>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-2 font-medium text-blue-700 hover:underline dark:text-blue-400"
                >
                  Reset All Filters
                </button>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                      <th className="py-2.5 pr-4 font-medium">Project & Division</th>
                      <th className="py-2.5 pr-4 font-medium">Stage & Progress</th>
                      <th className="py-2.5 pr-4 font-medium">Status</th>
                      <th className="py-2.5 pr-4 font-medium">Rights</th>
                      <th className="py-2.5 pr-4 text-right font-medium">Spent / Cap</th>
                      <th className="py-2.5 pr-4 font-medium">Priority</th>
                      <th className="py-2.5 text-right font-medium">Orchestration Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                    {filteredProjects.map((project, idx) => (
                      <motion.tr
                        key={project.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.18, delay: idx * 0.03 }}
                        className="transition-colors hover:bg-slate-50/70 dark:hover:bg-[#172030]/60"
                      >
                        <td className="py-3 pr-4">
                          <button
                            type="button"
                            onClick={() => onOpenProject(project.id)}
                            className="text-left font-medium text-[#111827] hover:text-blue-700 hover:underline dark:text-[#F3F4F6] dark:hover:text-blue-400"
                          >
                            {project.title}
                          </button>
                          <div className="mt-0.5 text-[11px] text-[#4B5563] dark:text-[#9CA3AF]">
                            <span className="font-mono">{project.code}</span> ·{' '}
                            {project.division === 'production' ? 'Production' : 'Clipping'} · {project.vertical}
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <div className="text-[#111827] dark:text-slate-200">{project.currentStage}</div>
                          <div className="mt-1 flex items-center gap-2">
                            <AnimatedProgressBar
                              pct={project.progressPct}
                              tone={project.status === 'blocked' ? 'rose' : 'blue'}
                              className="w-24"
                            />
                            <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                              {project.progressPct}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 pr-4">
                          <StatusText
                            tone={
                              project.status === 'running'
                                ? 'blue'
                                : project.status === 'blocked' || project.status === 'cancelled'
                                  ? 'red'
                                  : project.status === 'completed'
                                    ? 'green'
                                    : 'slate'
                            }
                            label={project.status.charAt(0).toUpperCase() + project.status.slice(1)}
                          />
                        </td>
                        <td className="py-3 pr-4">
                          <StatusText
                            tone={
                              project.rightsState === 'Green'
                                ? 'green'
                                : project.rightsState === 'Amber'
                                  ? 'amber'
                                  : 'red'
                            }
                            label={project.rightsState}
                          />
                        </td>
                        <td className="py-3 pr-4 text-right font-mono tabular-nums text-[#111827] dark:text-slate-200">
                          ${project.spentUsd.toFixed(0)} / ${project.budgetCapUsd.toFixed(0)}
                        </td>
                        <td className="py-3 pr-4">
                          <select
                            aria-label={`Priority for ${project.title}`}
                            value={project.priority}
                            onChange={(e) =>
                              onControlProject(project.id, {
                                priority: e.target.value as 'high' | 'normal' | 'low',
                              })
                            }
                            className="rounded border border-[#E2E5EA] bg-white px-2 py-1 text-xs text-slate-700 dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-slate-200"
                          >
                            <option value="high">High</option>
                            <option value="normal">Normal</option>
                            <option value="low">Low</option>
                          </select>
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            {project.status === 'running' ? (
                              <button
                                type="button"
                                onClick={() => onControlProject(project.id, { status: 'paused' })}
                                className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#1E293B]"
                                title="Pause project"
                              >
                                <Pause className="h-3 w-3" />
                                <span>Pause</span>
                              </button>
                            ) : project.status !== 'cancelled' && project.status !== 'completed' ? (
                              <button
                                type="button"
                                onClick={() => onControlProject(project.id, { status: 'running' })}
                                className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-xs text-slate-700 transition-colors hover:bg-slate-100 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#1E293B]"
                                title="Resume project"
                              >
                                <Play className="h-3 w-3" />
                                <span>Resume</span>
                              </button>
                            ) : null}
                            {project.status !== 'cancelled' && (
                              <button
                                type="button"
                                onClick={() => setConfirmCancelId(project.id)}
                                className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-xs text-rose-700 transition-colors hover:bg-rose-50 dark:border-[#1F2A3C] dark:text-rose-400 dark:hover:bg-rose-950/30"
                                title="Cancel project"
                              >
                                <XCircle className="h-3 w-3" />
                                <span>Cancel</span>
                              </button>
                            )}
                            <motion.button
                              whileTap={{ scale: 0.97 }}
                              type="button"
                              onClick={() => onOpenProject(project.id)}
                              className="rounded bg-blue-700 px-2.5 py-1 text-xs font-medium text-white transition-colors hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              Workspace
                            </motion.button>
                          </div>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </div>
      )}

      {activeSectionTab === 'governance' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <SectionCard
            delay={0.08}
            title="Provider Adapter Readiness (No Fake Live Health)"
            meta="External video/voice providers use mock sandbox adapters until API terms & Owner approval are verified"
            action={
              <button
                type="button"
                onClick={() => onNavigate('provider-registry')}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Manage Registry
              </button>
            }
          >
            <div className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
              {workspace.providers.slice(0, 6).map((prov) => (
                <div key={prov.id} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0 text-xs">
                  <div>
                    <div className="font-medium text-[#111827] dark:text-[#F3F4F6]">
                      {prov.name}{' '}
                      <span className="font-normal text-[#4B5563] dark:text-[#9CA3AF]">
                        · {prov.modality} (Pref #{prov.preferenceRank})
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{prov.apiAvailability}</div>
                  </div>
                  <StatusText
                    tone={prov.healthStatus === 'Server Ready (Optional)' ? 'blue' : 'amber'}
                    label={prov.healthStatus}
                  />
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            delay={0.12}
            title="Recent Governance & Audit Activity"
            meta="Correlation-tracked state transitions across Production, Clipping, and Brain"
            action={
              <button
                type="button"
                onClick={() => onNavigate('settings')}
                className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                Full Audit Log
              </button>
            }
          >
            <div className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
              {workspace.auditEvents.slice(0, 5).map((ev) => (
                <div key={ev.id} className="py-2.5 first:pt-0 last:pb-0 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-medium text-[#111827] dark:text-slate-200">{ev.action}</span>
                    <span className="font-mono text-[11px] text-slate-400">{ev.timestamp.slice(11, 19)} UTC</span>
                  </div>
                  <p className="mt-0.5 text-[#4B5563] dark:text-[#9CA3AF]">{ev.detail}</p>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {ev.actor} · {ev.scope} · {ev.correlationId}
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmCancelId)}
        title="Confirm Project Cancellation"
        message={
          projectToCancel
            ? `Cancel "${projectToCancel.title}" (${projectToCancel.code})? Active queued tasks will halt while preserving immutable originals and audit logs.`
            : ''
        }
        confirmLabel="Confirm Cancel"
        danger
        onCancel={() => setConfirmCancelId(null)}
        onConfirm={() => {
          if (confirmCancelId) {
            onControlProject(confirmCancelId, { status: 'cancelled' });
          }
          setConfirmCancelId(null);
        }}
      />
    </div>
  );
}
