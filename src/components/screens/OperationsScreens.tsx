import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  Cpu,
  DollarSign,
  FolderKanban,
  Pause,
  Play,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
  XCircle,
} from 'lucide-react';
import type {
  FeatureStatus,
  RightsRecord,
  RightsRiskState,
  ScreenId,
  TaskStatus,
  WorkspaceSnapshot,
} from '../../types/aipos';
import {
  AnimatedProgressBar,
  ConfirmDialog,
  PageHeader,
  SectionCard,
  StatusText,
} from '../ui/Primitives';
import { TiltCard3D } from '../ui/TiltCard3D';

const FEATURE_MATURITY_MATRIX: {
  capability: string;
  pillar: string;
  status: FeatureStatus;
  boundaryNote: string;
}[] = [
  {
    capability: 'Global Command Centre, 3D Orchestration Stage, Command Palette & Resource Telemetry',
    pillar: 'Core Shell',
    status: 'Implemented (Demo)',
    boundaryNote: 'Backed by local Express in-memory store with DEMO isolation namespaces, Cmd+K palette, and tabular KPIs.',
  },
  {
    capability: 'Script Kitchen & Story Intelligence Engine (5 Verticals, Multi-AI Routing, Viral Fine-Tune & Director Takeover)',
    pillar: 'Production Studio',
    status: 'Implemented (Demo)',
    boundaryNote: 'Supports Movie, Documentary, Cartoon, Real Estate & Faceless scripts with server-side Gemini/OpenAI/Anthropic/Custom adapters or offline demo engine.',
  },
  {
    capability: 'SITE Trailer Engine & Movie Anticipation Campaign Manager',
    pillar: 'Production Promotion',
    status: 'Implemented (Demo)',
    boundaryNote: '14-section SITE cockpit with traced moments, spoiler ceiling, 4K/1080p honesty, 11-state lifecycle & 7-stage genuine-BTS campaign board.',
  },
  {
    capability: 'Faceless Social Content Factory (Channels, Scored Topics & 14-Step Native Pipeline)',
    pillar: 'Production Studio',
    status: 'Implemented (Demo)',
    boundaryNote: 'Native 16:9 & 9:16 deliverables, cited topic backlog, and direct handoff into the Faceless Script Kitchen.',
  },
  {
    capability: '15-Tab Isolated Project Workspaces & Primary-Source Claim Register',
    pillar: 'Shared Workspaces',
    status: 'Implemented (Demo)',
    boundaryNote: 'Includes Research Claim Register, Storyboard, Shot List, Subtitles <=17 CPS preview, Ad Safe-Zones, Quality, Rights, Costs & Approvals.',
  },
  {
    capability: 'Content Studio & External Social Distribution Desk',
    pillar: 'Content Studio',
    status: 'Implemented (Demo)',
    boundaryNote: 'Manages external channel packages (Production, Trailers, Clips, Faceless), Rights-held Owner publish gates, and audience requests routed into production.',
  },
  {
    capability: 'SEO & Organic Viral Growth Team Workbench',
    pillar: 'SEO & Growth',
    status: 'Implemented (Demo)',
    boundaryNote: 'Optimizes organic keyword clusters, search-intent titles, hook packaging, chapters, and Brain playbook application without paid ad dependency.',
  },
  {
    capability: 'Autonomous Learning Center (Online Courses, Docs, Self-Practice & Playbook Application)',
    pillar: 'AIPOS Brain Centre',
    status: 'Implemented (Demo)',
    boundaryNote: 'SSRF-guarded URL course/doc ingestion, modular curriculum drilling, before/after self-practice evaluations, autopilot loop, and gated Knowledge Library promotion.',
  },
  {
    capability: 'Clipping Transcript Analyzer, 8-Factor Scoring & Hook Traces',
    pillar: 'Clipping Studio',
    status: 'Implemented (Demo)',
    boundaryNote: 'Transcript segmentation and framing previews work live in DEMO; binary transcoding mocked.',
  },
  {
    capability: 'Durable Queue Workers (BullMQ/Cloud Tasks) & PostgreSQL Persistence',
    pillar: 'Infrastructure',
    status: 'Partially Implemented',
    boundaryNote: 'Current Express store runs in-memory prototype persistence; DB migrations handed off for M1/M2.',
  },
  {
    capability: 'Video & Voice Provider Generation (Google Flow, VideoGrid, Kling, HunyuanVideo, Fish Audio, ElevenLabs)',
    pillar: 'Providers',
    status: 'Unavailable',
    boundaryNote: 'Kept behind mock sandbox adapter boundary until official commercial API keys and terms are verified.',
  },
  {
    capability: 'Automated Platform Analytics Ingestion & External Publishing (YouTube/TikTok/Reels)',
    pillar: 'Performance Learning',
    status: 'Planned',
    boundaryNote: 'Target milestone M7; prototype never pretends to publish externally or fabricate live analytics.',
  },
];

function RightsReviewRow({
  record,
  idx,
  onDecideRights,
}: {
  record: RightsRecord;
  idx: number;
  onDecideRights: (
    rightsId: string,
    payload: { riskState: RightsRiskState; publicationHeld: boolean; notes: string }
  ) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [riskState, setRiskState] = useState<RightsRiskState>(record.riskState);
  const [publicationHeld, setPublicationHeld] = useState<boolean>(record.publicationHeld);
  const [notes, setNotes] = useState<string>(record.notes);

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, delay: idx * 0.03 }}
      className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-semibold text-[#111827] dark:text-[#F3F4F6]">
          <ShieldCheck className="h-4 w-4 text-blue-700 dark:text-blue-400" />
          <span>{record.assetOrClaim}</span>
        </div>
        <div className="flex items-center gap-3">
          <StatusText
            tone={record.riskState === 'Green' ? 'green' : record.riskState === 'Amber' ? 'amber' : 'red'}
            label={`Risk ${record.riskState}${record.publicationHeld ? ' · Publication Held' : ''}`}
          />
          <button
            type="button"
            onClick={() => {
              setRiskState(record.riskState);
              setPublicationHeld(record.publicationHeld);
              setNotes(record.notes);
              setEditing((prev) => !prev);
            }}
            className="rounded border border-[#E2E5EA] px-2.5 py-1 text-[11px] font-medium text-[#111827] hover:bg-slate-50 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]"
          >
            {editing ? 'Close Review' : 'Human Review'}
          </button>
        </div>
      </div>

      <div className="mt-1 text-slate-500 dark:text-slate-400">
        Project: {record.projectTitle} · Owner: {record.sourceOwnership} · Licence: {record.licenceEvidence}
      </div>
      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
        Permitted Use: {record.permittedUse} · Territory/Term: {record.territoryAndTerm}
      </div>
      <p className="mt-2 text-[#4B5563] dark:text-slate-300">{record.notes}</p>
      {record.reviewerName && (
        <div className="mt-1.5 font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
          Last Human Sign-Off: {record.reviewerName} · {record.reviewedAt?.slice(0, 19).replace('T', ' ')}
        </div>
      )}

      {editing && (
        <div className="mt-3 space-y-3 border-t border-[#E2E5EA]/70 pt-3 dark:border-[#1F2A3C]">
          <div className="text-[11px] text-amber-700 dark:text-amber-400">
            Governance Rule: Automated similarity scans do not constitute legal clearance. Human counsel/owner review is mandatory before lifting a hold.
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Verified Risk State
              </label>
              <select
                value={riskState}
                onChange={(e) => {
                  const next = e.target.value as RightsRiskState;
                  setRiskState(next);
                  if (next === 'Red') setPublicationHeld(true);
                }}
                className="mt-1 w-full rounded border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#121824]"
              >
                <option value="Green">Green (Verified Evidence)</option>
                <option value="Amber">Amber (Review Required)</option>
                <option value="Red">Red (Permission Missing / Conflict)</option>
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="flex items-center gap-2 text-xs text-[#111827] dark:text-slate-200">
                <input
                  type="checkbox"
                  checked={publicationHeld}
                  onChange={(e) => setPublicationHeld(e.target.checked)}
                />
                <span>Hold External Publication</span>
              </label>
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
              Human Review & Legal Evidence Note
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mt-1 w-full rounded border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#121824]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="rounded border border-[#E2E5EA] px-3 py-1.5 text-xs font-medium dark:border-[#1F2A3C]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onDecideRights(record.id, { riskState, publicationHeld, notes });
                setEditing(false);
              }}
              className="rounded bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Save Human Review
            </button>
          </div>
        </div>
      )}
    </motion.div>
  );
}

export function OperationsScreens({
  screen,
  workspace,
  onOpenProject,
  onNavigate,
  onToggleProvider,
  onControlTask,
  onDecideRights,
}: {
  screen:
    | 'provider-registry'
    | 'library'
    | 'team-tasks'
    | 'quality-rights'
    | 'cost-usage'
    | 'settings';
  workspace: WorkspaceSnapshot;
  onOpenProject: (projectId: string) => void;
  onNavigate?: (screen: ScreenId) => void;
  onToggleProvider: (providerId: string, enabled: boolean) => void;
  onControlTask: (taskId: string, action: 'pause' | 'resume' | 'retry' | 'cancel') => void;
  onDecideRights: (
    rightsId: string,
    payload: { riskState: RightsRiskState; publicationHeld: boolean; notes: string }
  ) => void;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [taskStatusFilter, setTaskStatusFilter] = useState<'all' | TaskStatus>('all');
  const [auditOutcomeFilter, setAuditOutcomeFilter] = useState<'all' | 'allowed' | 'blocked' | 'pending_gate' | 'undone'>('all');
  const [auditSearch, setAuditSearch] = useState('');
  const [confirmProvider, setConfirmProvider] = useState<{ id: string; name: string; next: boolean } | null>(
    null
  );

  const titles: Record<typeof screen, { title: string; subtitle: string }> = {
    'provider-registry': {
      title: 'Provider Registry & Adapter Boundary',
      subtitle: 'Model-agnostic adapter registry tracking capabilities, commercial terms, rate cards, and verification dates.',
    },
    library: {
      title: 'Project & Asset Library',
      subtitle: 'Authoritative registry of isolated projects, immutable source masters, and labelled synthetic/proposed renders.',
    },
    'team-tasks': {
      title: 'Team & Task Orchestration',
      subtitle: 'Idempotent background job queues, retry ceilings, dead-letter isolation, and team workload visibility.',
    },
    'quality-rights': {
      title: 'Quality & Rights Centre',
      subtitle: 'Green/Amber/Red rights intelligence, human legal/editorial review routes, and documentary source verification.',
    },
    'cost-usage': {
      title: 'Cost & Usage Centre',
      subtitle: 'Estimate -> Reserve -> Settle ledger with hard per-project budget caps and zero silent auto-top-up.',
    },
    settings: {
      title: 'Settings, Roles & Audit Log',
      subtitle: 'Least-privilege RBAC authority matrix, feature maturity registry, and correlation-tracked audit trail.',
    },
  };

  const filteredTasks = workspace.tasks.filter(
    (t) => taskStatusFilter === 'all' || t.status === taskStatusFilter
  );

  const filteredAudit = workspace.auditEvents.filter((ev) => {
    if (auditOutcomeFilter !== 'all' && ev.outcome !== auditOutcomeFilter) return false;
    if (!auditSearch.trim()) return true;
    const q = auditSearch.toLowerCase();
    return (
      ev.action.toLowerCase().includes(q) ||
      ev.correlationId.toLowerCase().includes(q) ||
      ev.detail.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title={titles[screen].title}
        subtitle={titles[screen].subtitle}
        maturity="Implemented (Demo)"
      />

      {screen === 'provider-registry' && (
        <SectionCard
          title="Registered AI & Media Providers (Mock Sandbox Boundary)"
          meta="Product preference ranks are tracked separately from official API verification. Owner approval is required before enabling paid production usage."
        >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                  <th className="py-2.5 pr-4 font-medium">Provider & Modality</th>
                  <th className="py-2.5 pr-4 font-medium">API & Auth Verification</th>
                  <th className="py-2.5 pr-4 font-medium">Est. Unit Cost</th>
                  <th className="py-2.5 pr-4 font-medium">Data & Rate Policy</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Owner Gate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                {workspace.providers.map((prov, idx) => (
                  <motion.tr
                    key={prov.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: idx * 0.025 }}
                    className="transition-colors hover:bg-slate-50/70 dark:hover:bg-[#172030]/60"
                  >
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1.5 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        <Cpu className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span>{prov.name}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        {prov.modality} · Preference #{prov.preferenceRank} · {prov.domain}
                      </div>
                    </td>
                    <td className="py-3 pr-4">
                      <div className="text-[#111827] dark:text-slate-200">{prov.apiAvailability}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{prov.authMethod}</div>
                    </td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      ${prov.estimatedUnitCostUsd.toFixed(3)}
                      <div className="font-sans text-[11px] text-slate-500 dark:text-slate-400">{prov.pricingUnit}</div>
                    </td>
                    <td className="py-3 pr-4 max-w-xs">
                      <div className="text-[#374151] dark:text-slate-300">{prov.dataRetentionPolicy}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{prov.rateLimitNote}</div>
                    </td>
                    <td className="py-3 pr-4">
                      <StatusText
                        tone={prov.healthStatus === 'Server Ready (Optional)' ? 'blue' : 'amber'}
                        label={prov.healthStatus}
                      />
                    </td>
                    <td className="py-3 text-right">
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() =>
                          setConfirmProvider({
                            id: prov.id,
                            name: prov.name,
                            next: !prov.ownerApprovalEnabled,
                          })
                        }
                        className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                          prov.ownerApprovalEnabled
                            ? 'border border-emerald-300 text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30'
                            : 'border border-[#E2E5EA] text-slate-700 hover:bg-slate-50 dark:border-[#1F2A3C] dark:text-slate-200 dark:hover:bg-[#172030]'
                        }`}
                      >
                        {prov.ownerApprovalEnabled ? 'Approved (Mock)' : 'Approve Adapter'}
                      </motion.button>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </SectionCard>
      )}

      {screen === 'library' && (
        <div className="space-y-6">
          <SectionCard
            title={`All Isolated Projects (${workspace.projects.length} DEMO)`}
            action={
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search projects or assets…"
                  className="rounded-md border border-[#E2E5EA] bg-white py-1.5 pr-3 pl-8 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
                />
              </div>
            }
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {workspace.projects
                .filter(
                  (p) =>
                    !searchQuery.trim() ||
                    p.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                    p.code.toLowerCase().includes(searchQuery.toLowerCase())
                )
                .map((p, idx) => (
                  <TiltCard3D
                    key={p.id}
                    delay={idx * 0.03}
                    className="flex flex-col justify-between text-xs dark:bg-[#172030]/40"
                  >
                    <div>
                      <div className="flex items-center justify-between text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{p.code}</span>
                        <span className="capitalize">{p.division}</span>
                      </div>
                      <h3 className="mt-1 text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        {p.title}
                      </h3>
                      <div className="mt-0.5 text-slate-500 dark:text-slate-400">{p.isolationNamespace}</div>
                      <div className="mt-3 flex items-center gap-2">
                        <AnimatedProgressBar
                          pct={p.progressPct}
                          tone={p.status === 'blocked' ? 'rose' : 'blue'}
                        />
                        <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                          {p.progressPct}%
                        </span>
                      </div>
                    </div>
                    <div className="mt-4 flex items-center justify-between border-t border-[#E2E5EA]/70 pt-3 dark:border-[#1F2A3C]">
                      <StatusText
                        tone={p.rightsState === 'Green' ? 'green' : p.rightsState === 'Amber' ? 'amber' : 'red'}
                        label={`Rights ${p.rightsState}`}
                      />
                      <motion.button
                        whileTap={{ scale: 0.97 }}
                        type="button"
                        onClick={() => onOpenProject(p.id)}
                        className="rounded bg-blue-700 px-2.5 py-1 text-xs font-medium text-white dark:bg-blue-600"
                      >
                        Open
                      </motion.button>
                    </div>
                  </TiltCard3D>
                ))}
            </div>
          </SectionCard>

          <SectionCard delay={0.1} title={`Global Asset Register (${workspace.assets.length} DEMO)`}>
            <div className="divide-y divide-[#E2E5EA]/70 text-xs dark:divide-[#1F2A3C]">
              {workspace.assets.map((a) => (
                <div key={a.id} className="flex flex-col justify-between gap-2 py-3 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex items-center gap-1.5 font-mono font-medium text-[#111827] dark:text-[#F3F4F6]">
                      <FolderKanban className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                      <span>{a.name}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      {a.format} · {a.durationOrSize} · {a.provenanceLabel}
                    </div>
                  </div>
                  <StatusText
                    tone={a.isSyntheticOrProposed ? 'amber' : a.immutableOriginal ? 'green' : 'blue'}
                    label={a.isSyntheticOrProposed ? 'Proposed Render (Labelled)' : a.version}
                  />
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {screen === 'team-tasks' && (
        <div className="space-y-6">
          <SectionCard
            title={`Studio Teams, Departmental Roles & Pipeline (${workspace.studioTeams.length} Teams)`}
            meta="Clear division of responsibilities across Production, Trailers, SEO & Organic Growth, Content Studio Social Operations, Clipping, Brain Academy, and Governance."
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {workspace.studioTeams.map((team) => (
                <div
                  key={team.id}
                  className="flex flex-col justify-between rounded-lg border border-[#E2E5EA] bg-[#F9FAFB]/70 p-4 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] font-semibold uppercase text-blue-700 dark:text-blue-400">
                        {team.pillar}
                      </span>
                      <span className="font-mono text-[10px] text-slate-500 dark:text-slate-400">
                        Lead: {team.leadRole}
                      </span>
                    </div>
                    <h3 className="mt-1 text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                      {team.name}
                    </h3>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#4B5563] dark:text-[#9CA3AF]">
                      {team.coreMandate}
                    </p>
                    <div className="mt-2 text-[10px] text-slate-500 dark:text-slate-400">
                      Roles ({team.teamMembersCount}): {team.rolesIncluded.join(' · ')}
                    </div>
                    <div className="mt-3 space-y-1 border-t border-[#E2E5EA]/70 pt-2 text-[11px] dark:border-[#1F2A3C]">
                      <div>
                        <span className="font-medium text-[#111827] dark:text-slate-200">Receives From:</span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">{team.receivesFrom}</span>
                      </div>
                      <div>
                        <span className="font-medium text-[#111827] dark:text-slate-200">Hands Off To:</span>{' '}
                        <span className="text-slate-500 dark:text-slate-400">{team.handsOffTo}</span>
                      </div>
                      <div className="text-amber-700 dark:text-amber-400">
                        Approval Boundary: {team.approvalBoundary}
                      </div>
                    </div>
                  </div>
                  {onNavigate && (
                    <button
                      type="button"
                      onClick={() => onNavigate(team.targetScreen)}
                      className="mt-3 inline-flex items-center justify-between rounded border border-[#E2E5EA] bg-white px-3 py-1.5 text-[11px] font-medium text-[#111827] hover:border-blue-500 dark:border-[#1F2A3C] dark:bg-[#121824] dark:text-slate-200"
                    >
                      <span>Open Team Workspace</span>
                      <ArrowUpRight className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </SectionCard>

          <SectionCard
            title="Background Orchestration Queue (DEMO)"
            meta="Idempotent jobs with bounded retries; dead-letter isolation prevents runaway paid execution"
          >
          <div className="mb-4 flex flex-wrap gap-1.5 text-xs">
            {(['all', 'running', 'queued', 'blocked', 'awaiting_approval', 'failed'] as const).map((statusKey) => {
              const count =
                statusKey === 'all'
                  ? workspace.tasks.length
                  : workspace.tasks.filter((t) => t.status === statusKey).length;
              const active = taskStatusFilter === statusKey;
              return (
                <button
                  key={statusKey}
                  type="button"
                  onClick={() => setTaskStatusFilter(statusKey)}
                  className={`rounded-md border px-2.5 py-1 font-medium transition-colors ${
                    active
                      ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                      : 'border-[#E2E5EA] bg-[#F9FAFB] text-[#4B5563] hover:bg-slate-100 dark:border-[#1F2A3C] dark:bg-[#172030]/60 dark:text-slate-300'
                  }`}
                >
                  {statusKey === 'all' ? 'All' : statusKey.replace('_', ' ')} ({count})
                </button>
              );
            })}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                  <th className="py-2 pr-4 font-medium">Task & Engine</th>
                  <th className="py-2 pr-4 font-medium">Project</th>
                  <th className="py-2 pr-4 font-medium">Idempotency Key</th>
                  <th className="py-2 pr-4 font-medium">Retries</th>
                  <th className="py-2 pr-4 text-right font-medium">Est. Cost</th>
                  <th className="py-2 pr-4 font-medium">Status</th>
                  <th className="py-2 text-right font-medium">Queue Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                {filteredTasks.map((t, idx) => (
                  <motion.tr
                    key={t.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: idx * 0.025 }}
                  >
                    <td className="py-3 pr-4">
                      <div className="font-medium text-[#111827] dark:text-[#F3F4F6]">{t.title}</div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{t.engine} · {t.assignee}</div>
                      {t.blocker && (
                        <div className="mt-1 text-[11px] text-rose-700 dark:text-rose-400">{t.blocker}</div>
                      )}
                    </td>
                    <td className="py-3 pr-4 text-[#374151] dark:text-slate-300">{t.projectTitle}</td>
                    <td className="py-3 pr-4 font-mono text-[11px] text-slate-500 dark:text-slate-400">{t.idempotencyKey}</td>
                    <td className="py-3 pr-4 font-mono tabular-nums">
                      {t.retries}/{t.maxRetries}
                    </td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">${t.estimatedCostUsd.toFixed(2)}</td>
                    <td className="py-3 pr-4">
                      <StatusText
                        tone={t.status === 'running' ? 'blue' : t.status === 'blocked' || t.status === 'failed' ? 'red' : 'amber'}
                        label={t.status.replace('_', ' ')}
                      />
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        {t.status === 'running' ? (
                          <button
                            type="button"
                            onClick={() => onControlTask(t.id, 'pause')}
                            title="Pause to queue"
                            className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-[11px] hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
                          >
                            <Pause className="h-3 w-3" />
                            <span>Pause</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onControlTask(t.id, 'resume')}
                            disabled={t.status === 'blocked' || t.status === 'failed'}
                            title="Resume execution"
                            className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2 py-1 text-[11px] hover:bg-slate-50 disabled:opacity-40 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
                          >
                            <Play className="h-3 w-3" />
                            <span>Resume</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onControlTask(t.id, 'retry')}
                          title={`Bounded retry (${t.retries}/${t.maxRetries})`}
                          className="inline-flex items-center gap-1 rounded border border-amber-300 px-2 py-1 text-[11px] text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>Retry</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onControlTask(t.id, 'cancel')}
                          title="Cancel job"
                          className="inline-flex items-center gap-1 rounded border border-rose-200 px-2 py-1 text-[11px] text-rose-700 hover:bg-rose-50 dark:border-rose-900 dark:text-rose-300 dark:hover:bg-rose-950/30"
                        >
                          <XCircle className="h-3 w-3" />
                          <span>Cancel</span>
                        </button>
                      </div>
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          </SectionCard>
        </div>
      )}

      {screen === 'quality-rights' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TiltCard3D delay={0.04}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Cleared / Low Risk (DEMO)</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                {workspace.rightsRecords.filter((r) => r.riskState === 'Green').length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Verified ownership or licensed asset
              </div>
            </TiltCard3D>
            <TiltCard3D delay={0.08}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Amber Review Required (DEMO)</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                {workspace.rightsRecords.filter((r) => r.riskState === 'Amber').length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Requires explicit human rights review
              </div>
            </TiltCard3D>
            <TiltCard3D delay={0.12}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Red / Publication Held (DEMO)</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-rose-700 dark:text-rose-400">
                {workspace.rightsRecords.filter((r) => r.riskState === 'Red' || r.publicationHeld).length}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Blocked from external export until resolved
              </div>
            </TiltCard3D>
          </div>

          <SectionCard
            delay={0.14}
            title="Rights Intelligence & Publication Hold Register (DEMO)"
            meta="Automated similarity scanning is never legal clearance. Mandatory human review blocks release on Red or incomplete items."
          >
            <div className="space-y-4 text-xs">
              {workspace.rightsRecords.map((r, idx) => (
                <RightsReviewRow
                  key={r.id}
                  record={r}
                  idx={idx}
                  onDecideRights={onDecideRights}
                />
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      {screen === 'cost-usage' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <TiltCard3D delay={0.04}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Total Settled Spend (DEMO)</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
                ${workspace.projects.reduce((s, p) => s + p.spentUsd, 0).toFixed(2)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Across {workspace.projects.length} isolated projects
              </div>
            </TiltCard3D>
            <TiltCard3D delay={0.08}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Active Reserved Funds (DEMO)</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
                ${workspace.projects.reduce((s, p) => s + p.reservedUsd, 0).toFixed(2)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Pre-reserved before job execution
              </div>
            </TiltCard3D>
            <TiltCard3D delay={0.12}>
              <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Global Demo Budget Ceiling</div>
              <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
                ${workspace.projects.reduce((s, p) => s + p.budgetCapUsd, 0).toFixed(0)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Silent auto-top-up disabled
              </div>
            </TiltCard3D>
          </div>

          <SectionCard
            delay={0.14}
            title="Cost Intelligence & Reservation Ledger (DEMO)"
            meta="All paid operations reserve estimated funds before execution and settle actuals without silent auto-top-up"
          >
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-xs">
              <thead>
                <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                  <th className="py-2 pr-4 font-medium">Project</th>
                  <th className="py-2 pr-4 font-medium">Provider & Operation</th>
                  <th className="py-2 pr-4 font-medium">Units</th>
                  <th className="py-2 pr-4 text-right font-medium">Reserved</th>
                  <th className="py-2 pr-4 text-right font-medium">Settled (DEMO)</th>
                  <th className="py-2 text-right font-medium">Ledger State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                {workspace.costLedger.map((entry, idx) => (
                  <motion.tr
                    key={entry.id}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: idx * 0.03 }}
                  >
                    <td className="py-3 pr-4 font-medium text-[#111827] dark:text-[#F3F4F6]">
                      {entry.projectTitle}
                    </td>
                    <td className="py-3 pr-4">
                      <div className="flex items-center gap-1.5 text-[#111827] dark:text-slate-200">
                        <DollarSign className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400" />
                        <span>{entry.operation}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400">{entry.providerName}</div>
                    </td>
                    <td className="py-3 pr-4 text-[#4B5563] dark:text-slate-300">{entry.units}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums">${entry.reservedUsd.toFixed(2)}</td>
                    <td className="py-3 pr-4 text-right font-mono tabular-nums font-semibold">
                      ${entry.settledUsd.toFixed(2)}
                    </td>
                    <td className="py-3 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                      {entry.status}
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
          </SectionCard>
        </div>
      )}

      {screen === 'settings' && (
        <div className="space-y-6">
          <SectionCard
            title="Role-Based Access Control & Approval Boundaries"
            meta="Explicit human approval required for paid spend beyond caps, provider enablement, rights acceptance, external publishing, deletion, and policy changes"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                    <th className="py-2 pr-4 font-medium">Role</th>
                    <th className="py-2 pr-4 font-medium">Authority Summary</th>
                    <th className="py-2 pr-4 text-center font-medium">Spend</th>
                    <th className="py-2 pr-4 text-center font-medium">Brain Approve</th>
                    <th className="py-2 pr-4 text-center font-medium">Publish</th>
                    <th className="py-2 text-right font-medium">Members (DEMO)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                  {workspace.roles.map((r) => (
                    <tr key={r.role}>
                      <td className="py-3 pr-4 font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        <span className="inline-flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5 text-slate-400" />
                          <span>{r.role}</span>
                        </span>
                      </td>
                      <td className="py-3 pr-4 max-w-md text-[#4B5563] dark:text-slate-300">
                        {r.authoritySummary}
                      </td>
                      <td className="py-3 pr-4 text-center font-mono">{r.canApproveSpend ? 'Yes' : 'No'}</td>
                      <td className="py-3 pr-4 text-center font-mono">{r.canApproveKnowledge ? 'Yes' : 'No'}</td>
                      <td className="py-3 pr-4 text-center font-mono">{r.canPublishExternally ? 'Yes' : 'No'}</td>
                      <td className="py-3 text-right font-mono tabular-nums">{r.memberCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            delay={0.04}
            title="Feature Maturity & Readiness Matrix (Part A Disclosure)"
            meta="Honest prototype classification separating Implemented (Demo) capabilities from Unavailable or Planned production integrations"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E2E5EA] text-[#4B5563] dark:border-[#1F2A3C] dark:text-[#9CA3AF]">
                    <th className="py-2 pr-4 font-medium">Capability</th>
                    <th className="py-2 pr-4 font-medium">Pillar</th>
                    <th className="py-2 pr-4 font-medium">Maturity Label</th>
                    <th className="py-2 font-medium">Boundary & Handoff Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E5EA]/70 dark:divide-[#1F2A3C]">
                  {FEATURE_MATURITY_MATRIX.map((row) => (
                    <tr key={row.capability}>
                      <td className="py-2.5 pr-4 font-medium text-[#111827] dark:text-[#F3F4F6]">{row.capability}</td>
                      <td className="py-2.5 pr-4 text-slate-500 dark:text-slate-400">{row.pillar}</td>
                      <td className="py-2.5 pr-4">
                        <StatusText
                          tone={
                            row.status === 'Implemented (Demo)'
                              ? 'blue'
                              : row.status === 'Partially Implemented'
                                ? 'amber'
                                : row.status === 'Unavailable'
                                  ? 'red'
                                  : 'slate'
                          }
                          label={row.status}
                        />
                      </td>
                      <td className="py-2.5 text-[#4B5563] dark:text-slate-300">{row.boundaryNote}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>

          <SectionCard
            delay={0.08}
            title={`Audit Log (${filteredAudit.length} / ${workspace.auditEvents.length} Events)`}
            meta="Append-only correlation-tracked record of workspace actions and gate decisions"
            action={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Filter audit outcome"
                  value={auditOutcomeFilter}
                  onChange={(e) =>
                    setAuditOutcomeFilter(e.target.value as typeof auditOutcomeFilter)
                  }
                  className="rounded-md border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
                >
                  <option value="all">All outcomes</option>
                  <option value="allowed">allowed</option>
                  <option value="pending_gate">pending_gate</option>
                  <option value="blocked">blocked</option>
                  <option value="undone">undone</option>
                </select>
                <div className="relative">
                  <Search className="pointer-events-none absolute top-2 left-2.5 h-3.5 w-3.5 text-slate-400" />
                  <input
                    type="search"
                    value={auditSearch}
                    onChange={(e) => setAuditSearch(e.target.value)}
                    placeholder="Correlation ID or action…"
                    className="rounded-md border border-[#E2E5EA] bg-white py-1.5 pr-3 pl-8 text-xs dark:border-[#1F2A3C] dark:bg-[#172030]"
                  />
                </div>
              </div>
            }
          >
            <div className="divide-y divide-[#E2E5EA]/70 text-xs dark:divide-[#1F2A3C]">
              {filteredAudit.map((ev) => (
                <div key={ev.id} className="flex flex-col justify-between gap-2 py-2.5 sm:flex-row sm:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-semibold text-[#111827] dark:text-[#F3F4F6]">{ev.action}</span>
                      <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">{ev.correlationId}</span>
                      <span className="text-slate-500">· {ev.scope}</span>
                    </div>
                    <p className="mt-0.5 text-[#4B5563] dark:text-slate-300">{ev.detail}</p>
                  </div>
                  <div className="shrink-0 text-right font-mono text-[11px] text-slate-500 dark:text-slate-400">
                    <div>{ev.outcome}</div>
                    <div>{ev.timestamp.slice(0, 19).replace('T', ' ')}</div>
                  </div>
                </div>
              ))}
            </div>
          </SectionCard>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmProvider)}
        title={
          confirmProvider?.next
            ? `Approve Mock Adapter for ${confirmProvider.name}?`
            : `Disable Adapter Approval for ${confirmProvider?.name}?`
        }
        message="This records an Owner approval toggle in the DEMO registry. External provider adapters remain mocked until official production API keys, terms, and acceptance tests are separately verified."
        confirmLabel={confirmProvider?.next ? 'Record Owner Approval' : 'Revoke Approval'}
        onCancel={() => setConfirmProvider(null)}
        onConfirm={() => {
          if (confirmProvider) {
            onToggleProvider(confirmProvider.id, confirmProvider.next);
          }
          setConfirmProvider(null);
        }}
      />
    </div>
  );
}
