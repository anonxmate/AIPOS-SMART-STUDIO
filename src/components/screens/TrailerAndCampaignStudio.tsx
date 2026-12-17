import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  AlertTriangle,
  ArrowUpRight,
  CalendarDays,
  CheckCircle2,
  Film,
  Kanban,
  Lock,
  ShieldCheck,
  Sliders,
  Volume2,
  Wand2,
} from 'lucide-react';
import type {
  CampaignItem,
  CampaignStageKey,
  ScreenId,
  TrailerCutPackage,
  TrailerLifecycleState,
  TrailerSpoilerCeiling,
  WorkspaceSnapshot,
} from '../../types/aipos';
import { PageHeader, STUDIO_EASE, SectionCard, StatusText } from '../ui/Primitives';

const TRAILER_SECTIONS = [
  'Brief',
  'Source Production',
  'Moment Library',
  'Spoiler Policy',
  'Storyboard',
  'Trailer Timeline',
  'Audio',
  'Platform Versions',
  'QC',
  'Rights',
  'Approval',
  'Exports',
  'Campaign',
  'Analytics',
] as const;

type TrailerSection = (typeof TRAILER_SECTIONS)[number];

const TRAILER_LIFECYCLE: TrailerLifecycleState[] = [
  'Draft',
  'Moment Selection',
  'Assembly',
  'Audio Review',
  'QC',
  'Rights Review',
  'Awaiting Approval',
  'Approved',
  'Exported',
  'Delivered to Content Team',
  'Published',
];

/** The saved state keeps its old name; AIPOS makes a release package, there is no content team. */
const lifecycleLabel = (state: TrailerLifecycleState) =>
  state === 'Delivered to Content Team' ? 'Release Package Made' : state;

const CAMPAIGN_STAGES: CampaignStageKey[] = [
  'Stage 1: Mystery Teaser',
  'Stage 2: Character Introductions',
  'Stage 3: Official Main Trailer',
  'Stage 4: Making-Of (AI Production Process)',
  'Stage 5: Countdown Posts',
  'Stage 6: Premiere Announcement',
  'Stage 7: Post-Release Learning',
];

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const TRAILER_CAMPAIGN_LISTS = ['campaignItems', 'trailerCuts'] as const;

export function TrailerAndCampaignStudio({
  screen,
  workspace,
  onNavigate,
  onOpenProject,
  onToggleTrailerMoment,
  onSetTrailerSpoilerCeiling,
  onAdvanceTrailerLifecycle,
  onUpdateCampaignItem,
}: {
  screen: 'production-trailer' | 'production-campaign';
  /** Only the lists named in TRAILER_CAMPAIGN_LISTS. */
  workspace: Pick<WorkspaceSnapshot, (typeof TRAILER_CAMPAIGN_LISTS)[number]>;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onToggleTrailerMoment: (trailerId: string, momentId: string) => Promise<void>;
  onSetTrailerSpoilerCeiling: (trailerId: string, ceiling: TrailerSpoilerCeiling) => Promise<void>;
  onAdvanceTrailerLifecycle: (
    trailerId: string,
    nextState: TrailerLifecycleState,
    verifiedPlatformConfirmation?: boolean
  ) => Promise<void>;
  onUpdateCampaignItem: (
    campaignId: string,
    payload: {
      status?: CampaignItem['status'];
      approvalStatus?: CampaignItem['approvalStatus'];
      plannedDate?: string;
    }
  ) => Promise<void>;
}) {
  const [selectedTrailerId, setSelectedTrailerId] = useState<string>(
    workspace.trailerCuts[0]?.id ?? 'trl-01'
  );
  const [activeSection, setActiveSection] = useState<TrailerSection>('Moment Library');
  const [campaignView, setCampaignView] = useState<'kanban' | 'calendar'>('kanban');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmPublishReady, setConfirmPublishReady] = useState(false);
  const [lifecycleError, setLifecycleError] = useState<string | null>(null);

  const selectedTrailer: TrailerCutPackage | undefined =
    workspace.trailerCuts.find((t) => t.id === selectedTrailerId) ?? workspace.trailerCuts[0];

  const handleLifecycleTransition = async (
    trailerId: string,
    nextState: TrailerLifecycleState,
    verifiedPlatformConfirmation = false
  ) => {
    setLifecycleError(null);
    setBusyId(`lifecycle-${trailerId}`);
    try {
      await onAdvanceTrailerLifecycle(trailerId, nextState, verifiedPlatformConfirmation);
      setConfirmPublishReady(false);
    } catch (err) {
      setLifecycleError(err instanceof Error ? err.message : 'Unable to advance trailer lifecycle.');
    } finally {
      setBusyId(null);
    }
  };

  if (screen === 'production-campaign') {
    const missingCount = workspace.campaignItems.filter((c) => Boolean(c.missingAssetsAlert)).length;
    const readyCount = workspace.campaignItems.filter(
      (c) => c.status === 'ready_for_content_team' || c.status === 'delivered_to_content_team'
    ).length;

    return (
      <div className="space-y-6">
        <PageHeader
          title="Movie Anticipation Campaign Manager"
          subtitle="Seven-stage promotional roadmap from mystery teaser through the making-of, countdowns, premiere announcement, and authorised post-release learning."
          maturity="Implemented (Demo)"
          actions={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-1 rounded-md bg-slate-100 p-1 dark:bg-[#1A1A1A]">
                <button
                  type="button"
                  onClick={() => setCampaignView('kanban')}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    campaignView === 'kanban'
                      ? 'bg-white text-[#0A0A0A] shadow-sm dark:bg-[#111111] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Kanban className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Stage Kanban</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCampaignView('calendar')}
                  className={`inline-flex items-center gap-1.5 rounded px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    campaignView === 'calendar'
                      ? 'bg-white text-[#0A0A0A] shadow-sm dark:bg-[#111111] dark:text-white'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Release Calendar</span>
                </button>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('production-trailer')}
                className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                Open SITE Trailer Engine
              </button>
            </div>
          }
        />

        {/* Safeguard Notice */}
        <div className="rounded-lg border border-[#E4E4E7] bg-white px-4 py-3 text-xs text-[#52525B] dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-[#A1A1AA]">
          <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Campaign Governance Safeguard:</span>{' '}
          Stage 4 shows <strong>the real AI production process only</strong>: prompts, references, takes and edit decisions. Generated images are never presented as footage from a real set. Nothing is published automatically; approved packs become a release package. No guaranteed views, virality, growth, or revenue.
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          <SectionCard>
            <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Target Premiere Date</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#0A0A0A] dark:text-[#F5F5F5]">
              2027-02-14
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Lagos Midnight Express</div>
          </SectionCard>
          <SectionCard>
            <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Campaign Stages</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-[#0A0A0A] dark:text-[#F5F5F5]">
              {workspace.campaignItems.length} / 7
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Mystery teaser to post-release</div>
          </SectionCard>
          <SectionCard>
            <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Release Packages Ready</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
              {readyCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Approved & packaged</div>
          </SectionCard>
          <SectionCard>
            <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Missing Asset Alerts</div>
            <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
              {missingCount}
            </div>
            <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">Waiting for approved takes</div>
          </SectionCard>
        </div>

        {campaignView === 'kanban' ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {CAMPAIGN_STAGES.map((stageKey) => {
              const items = workspace.campaignItems.filter((c) => c.stage === stageKey);
              return (
                <SectionCard
                  key={stageKey}
                  title={stageKey}
                  meta={`${items.length} scheduled deliverable(s)`}
                >
                  <div className="space-y-3">
                    {items.map((item) => (
                      <div
                        key={item.id}
                        className="rounded-md border border-[#E4E4E7] p-3.5 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                            {item.plannedDate} · {item.channel}
                          </span>
                          <StatusText
                            tone={
                              item.approvalStatus === 'approved'
                                ? 'green'
                                : item.missingAssetsAlert
                                  ? 'red'
                                  : 'amber'
                            }
                            label={
                              item.approvalStatus === 'approved'
                                ? 'Approved'
                                : item.missingAssetsAlert
                                  ? 'Missing Asset'
                                  : 'Pending Gate'
                            }
                          />
                        </div>
                        <h3 className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          {item.title}
                        </h3>
                        <p className="mt-1 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                          Prepared by: {item.owner} · Languages: {item.languageVariants.join(', ')}
                        </p>
                        <div className="mt-2 space-y-1 text-[11px] text-slate-600 dark:text-slate-300">
                          <div className="font-medium">Required Assets:</div>
                          <ul className="list-disc pl-4 space-y-0.5">
                            {item.requiredAssets.map((a) => (
                              <li key={a}>{a}</li>
                            ))}
                          </ul>
                        </div>
                        {item.missingAssetsAlert && (
                          <div className="mt-2 rounded bg-rose-50 px-2.5 py-1.5 text-[11px] text-rose-700 dark:bg-rose-950/40 dark:text-rose-300">
                            <AlertTriangle className="mr-1 inline h-3 w-3" aria-hidden="true" />
                            {item.missingAssetsAlert}
                          </div>
                        )}
                        <div className="mt-2 text-[11px] italic text-slate-500 dark:text-slate-400">
                          {item.genuineMaterialOnlyNote}
                        </div>
                        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E4E4E7]/70 pt-2.5 dark:border-[#2A2A2A]">
                          {item.approvalStatus !== 'approved' && (
                            <button
                              type="button"
                              disabled={busyId === item.id || Boolean(item.missingAssetsAlert)}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onUpdateCampaignItem(item.id, {
                                    approvalStatus: 'approved',
                                    status: 'ready_for_content_team',
                                  });
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                            >
                              Approve & Package
                            </button>
                          )}
                          {item.approvalStatus === 'approved' && item.status !== 'delivered_to_content_team' && (
                            <button
                              type="button"
                              disabled={busyId === item.id}
                              onClick={async () => {
                                setBusyId(item.id);
                                try {
                                  await onUpdateCampaignItem(item.id, {
                                    status: 'delivered_to_content_team',
                                  });
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className="rounded border border-[#E4E4E7] px-2.5 py-1 text-[11px] font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                            >
                              Make Release Package
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenProject(item.projectId)}
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            <span>Project</span>
                            <ArrowUpRight className="h-3 w-3" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </SectionCard>
              );
            })}
          </div>
        ) : (
          <SectionCard
            title="Chronological Release Calendar (DEMO)"
            meta="All 7 stages ordered by planned rollout date toward 2027-02-14 release"
          >
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left text-xs">
                <thead>
                  <tr className="border-b border-[#E4E4E7] text-[#52525B] dark:border-[#2A2A2A] dark:text-[#A1A1AA]">
                    <th className="py-2 pr-4 font-medium">Planned Date</th>
                    <th className="py-2 pr-4 font-medium">Stage & Deliverable</th>
                    <th className="py-2 pr-4 font-medium">Channels & Languages</th>
                    <th className="py-2 pr-4 font-medium">Owner</th>
                    <th className="py-2 pr-4 font-medium">Readiness</th>
                    <th className="py-2 text-right font-medium">Gate Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                  {workspace.campaignItems.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-[#1A1A1A]/40">
                      <td className="py-3 pr-4 font-mono tabular-nums text-[#0A0A0A] dark:text-slate-200">
                        {item.plannedDate}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{item.title}</div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">{item.stage}</div>
                      </td>
                      <td className="py-3 pr-4 text-[#52525B] dark:text-[#A1A1AA]">
                        <div>{item.channel}</div>
                        <div className="text-[11px]">{item.languageVariants.join(' · ')}</div>
                      </td>
                      <td className="py-3 pr-4 text-[#52525B] dark:text-[#A1A1AA]">{item.owner}</td>
                      <td className="py-3 pr-4">
                        <StatusText
                          tone={
                            item.status === 'delivered_to_content_team' || item.status === 'ready_for_content_team'
                              ? 'green'
                              : item.missingAssetsAlert
                                ? 'red'
                                : 'amber'
                          }
                          label={item.status.replace(/_/g, ' ')}
                        />
                      </td>
                      <td className="py-3 text-right">
                        {item.approvalStatus !== 'approved' ? (
                          <button
                            type="button"
                            disabled={Boolean(item.missingAssetsAlert)}
                            title={item.missingAssetsAlert}
                            onClick={() =>
                              onUpdateCampaignItem(item.id, {
                                approvalStatus: 'approved',
                                status: 'ready_for_content_team',
                              })
                            }
                            className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                          >
                            Approve Gate
                          </button>
                        ) : (
                          <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                            Release Package Ready
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </SectionCard>
        )}
      </div>
    );
  }

  // SITE: Smart Intelligence Trailer Engine
  const includedMoments = selectedTrailer?.moments.filter((m) => m.includedInCut) ?? [];
  const totalSelectedDuration = includedMoments.reduce((s, m) => s + m.durationSec, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Smart Intelligence Trailer Engine (SITE)"
        subtitle="Assemble authentic teasers, main trailers, character cuts, and platform variants strictly from traced production scenes while enforcing spoiler ceilings, loudness QC, 4K honesty, and Owner approval."
        maturity="Implemented (Demo)"
        actions={
          <div className="flex max-w-full flex-wrap items-center gap-2">
            <select
              aria-label="Select Trailer Package"
              value={selectedTrailer?.id ?? ''}
              onChange={(e) => {
                setSelectedTrailerId(e.target.value);
                setConfirmPublishReady(false);
                setLifecycleError(null);
              }}
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
            >
              {workspace.trailerCuts.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title} ({lifecycleLabel(t.lifecycleState)})
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => onNavigate('production-campaign')}
              className="rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
            >
              Anticipation Campaign
            </button>
          </div>
        }
      />

      {selectedTrailer && (
        <>
          {/* SITE Telemetry & Resolution Honesty Strip */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <SectionCard>
              <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Trailer Lifecycle State</div>
              <div className="mt-1.5 text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                {lifecycleLabel(selectedTrailer.lifecycleState)}
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {selectedTrailer.trailerType} · {selectedTrailer.version}
              </div>
            </SectionCard>
            <SectionCard>
              <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Output & Source Resolution</div>
              <div className="mt-1.5 flex items-baseline gap-2">
                <span className="font-mono text-lg font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  {selectedTrailer.targetResolution}
                </span>
                <span className="text-[11px] text-emerald-700 dark:text-emerald-400">
                  Native {selectedTrailer.sourceNativeResolution}
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Never labels low-res upscales as native 4K
              </div>
            </SectionCard>
            <SectionCard>
              <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Assembled Cut Timing</div>
              <div className="mt-1.5 font-mono text-lg font-semibold tabular-nums text-[#0A0A0A] dark:text-[#F5F5F5]">
                {totalSelectedDuration}s ({includedMoments.length}/{selectedTrailer.moments.length} moments)
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                Spoiler Ceiling: {selectedTrailer.spoilerCeiling}
              </div>
            </SectionCard>
            <SectionCard>
              <div className="text-xs text-[#52525B] dark:text-[#A1A1AA]">Audio & Rights Readiness</div>
              <div className="mt-1.5 flex items-center gap-2">
                <StatusText
                  tone={
                    selectedTrailer.rightsState === 'Green'
                      ? 'green'
                      : selectedTrailer.rightsState === 'Amber'
                        ? 'amber'
                        : 'red'
                  }
                  label={`Rights ${selectedTrailer.rightsState}`}
                />
                <span className="text-slate-300 dark:text-slate-700">·</span>
                <span className="font-mono text-xs tabular-nums text-[#0A0A0A] dark:text-slate-200">
                  {selectedTrailer.loudnessLufs} LUFS
                </span>
              </div>
              <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                {selectedTrailer.adFreeMasterPreserved ? 'Ad-free master preserved' : 'Sponsored cut'}
              </div>
            </SectionCard>
          </div>

          {/* 14-Section SITE Navigation Tabs */}
          <div className="flex flex-wrap gap-1.5 border-b border-[#E4E4E7] pb-3 dark:border-[#2A2A2A]">
            {TRAILER_SECTIONS.map((sec) => {
              const active = activeSection === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => setActiveSection(sec)}
                  className={`relative rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-blue-700 text-white dark:bg-blue-600'
                      : 'border border-[#E4E4E7] bg-white text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-300 dark:hover:bg-[#222222]'
                  }`}
                >
                  {sec}
                </button>
              );
            })}
          </div>

          {/* Main Section Content */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
            <div className="space-y-6 lg:col-span-2">
              {(activeSection === 'Moment Library' || activeSection === 'Source Production' || activeSection === 'Trailer Timeline') && (
                <SectionCard
                  title={`Authentic Source Moment Traceability (${activeSection})`}
                  meta="Every selected moment traces directly to an approved scene, asset version, source timecode, and rights state — zero fabricated scenes"
                >
                  <div className="space-y-3">
                    {selectedTrailer.moments.map((moment) => (
                      <motion.div
                        key={moment.id}
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.16, ease: STUDIO_EASE }}
                        className={`rounded-md border p-4 text-xs transition-colors ${
                          moment.includedInCut
                            ? 'border-blue-300 bg-blue-50/40 dark:border-blue-800/60 dark:bg-blue-950/20'
                            : 'border-[#E4E4E7] dark:border-[#2A2A2A]'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                              #{moment.sequenceOrder} · {moment.sourceTimecode}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-medium text-blue-700 dark:text-blue-400">
                              {moment.category}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-mono text-slate-500 dark:text-slate-400">
                              Score {moment.creativePotentialScore}/100
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <StatusText
                              tone={
                                moment.rightsStatus === 'Green'
                                  ? 'green'
                                  : moment.rightsStatus === 'Amber'
                                    ? 'amber'
                                    : 'red'
                              }
                              label={`Rights ${moment.rightsStatus}`}
                            />
                            <button
                              type="button"
                              disabled={busyId === moment.id}
                              onClick={async () => {
                                setBusyId(moment.id);
                                try {
                                  await onToggleTrailerMoment(selectedTrailer.id, moment.id);
                                } finally {
                                  setBusyId(null);
                                }
                              }}
                              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors whitespace-nowrap ${
                                moment.includedInCut
                                  ? 'bg-blue-700 text-white hover:bg-blue-800 dark:bg-blue-600'
                                  : 'border border-[#E4E4E7] bg-white text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200'
                              }`}
                            >
                              {moment.includedInCut ? 'Included in Cut' : 'Include Moment'}
                            </button>
                          </div>
                        </div>

                        <div className="mt-2 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                          {moment.sourceSceneRef} ({moment.sourceAssetVersion}) · {moment.durationSec}s
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">{moment.description}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
                          <span>Spoiler Risk: {moment.spoilerRisk}</span>
                          <span aria-hidden="true">·</span>
                          <span>Rationale: {moment.rationale}</span>
                        </div>
                      </motion.div>
                    ))}
                  </div>
                </SectionCard>
              )}

              {(activeSection === 'Platform Versions' || activeSection === 'Exports') && (
                <SectionCard
                  title="Native Platform Versions & Handoff Package"
                  meta="Platform-adapted framing, safe zones, durations, captions, and calls-to-action"
                >
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[620px] text-left text-xs">
                      <thead>
                        <tr className="border-b border-[#E4E4E7] text-[#52525B] dark:border-[#2A2A2A] dark:text-[#A1A1AA]">
                          <th className="py-2 pr-3 font-medium">Platform</th>
                          <th className="py-2 pr-3 font-medium">Aspect & Resolution</th>
                          <th className="py-2 pr-3 font-medium">Duration</th>
                          <th className="py-2 pr-3 font-medium">Safe Zones</th>
                          <th className="py-2 font-medium">Verified CTA Copy</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                        {selectedTrailer.platformVersions.map((pv) => (
                          <tr key={pv.platform}>
                            <td className="py-2.5 pr-3 font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">
                              {pv.platform}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-600 dark:text-slate-300">
                              {pv.aspectRatio} · {pv.resolutionLabel}
                            </td>
                            <td className="py-2.5 pr-3 font-mono tabular-nums">{pv.durationSec}s</td>
                            <td className="py-2.5 pr-3">
                              <StatusText
                                tone={pv.safeZoneStatus === 'Verified' ? 'green' : 'amber'}
                                label={pv.safeZoneStatus}
                              />
                            </td>
                            <td className="py-2.5 text-[#52525B] dark:text-[#A1A1AA]">{pv.ctaCopy}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </SectionCard>
              )}

              {(activeSection === 'Brief' ||
                activeSection === 'Spoiler Policy' ||
                activeSection === 'Storyboard' ||
                activeSection === 'Audio' ||
                activeSection === 'QC' ||
                activeSection === 'Rights' ||
                activeSection === 'Approval' ||
                activeSection === 'Campaign' ||
                activeSection === 'Analytics') && (
                <SectionCard
                  title={`SITE Workspace · ${activeSection}`}
                  meta={`Trailer brief, creative pacing, audio mix, technical QC, and Owner approval controls for ${selectedTrailer.projectTitle}`}
                >
                  <div className="space-y-4 text-xs">
                    <div>
                      <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Creative Direction & Story Structure
                      </div>
                      <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                        {selectedTrailer.creativeDirection}
                      </p>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div className="rounded-md border border-[#E4E4E7] p-3 dark:border-[#2A2A2A]">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <Volume2 className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          <span>Audio & Loudness Profile</span>
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                          Integrated loudness: <span className="font-mono">{selectedTrailer.loudnessLufs} LUFS</span> · Dialogue intelligibility: {selectedTrailer.dialogueIntelligibilityOk ? 'Pass (Clean Separation)' : 'Check Mix'}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Music Licence: {selectedTrailer.musicLicenceRef}
                        </p>
                      </div>

                      <div className="rounded-md border border-[#E4E4E7] p-3 dark:border-[#2A2A2A]">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <Film className="h-3.5 w-3.5 text-blue-600" aria-hidden="true" />
                          <span>Master & Export Honesty</span>
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                          Target: {selectedTrailer.targetResolution} · Source: {selectedTrailer.sourceNativeResolution}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          {selectedTrailer.adFreeMasterPreserved ? 'Ad-free master locked & preserved.' : 'Ad-enabled variant.'}
                        </p>
                      </div>
                    </div>

                    <div className="rounded-md border border-[#E4E4E7] p-3 dark:border-[#2A2A2A]">
                      <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Included Trailer Sequence ({includedMoments.length} scenes · {totalSelectedDuration}s)
                      </div>
                      <ol className="mt-2 list-decimal space-y-1 pl-4 text-[#52525B] dark:text-[#A1A1AA]">
                        {includedMoments.map((m) => (
                          <li key={m.id}>
                            <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{m.sourceSceneRef}</span> ({m.sourceTimecode}) — {m.category}
                          </li>
                        ))}
                      </ol>
                    </div>
                  </div>
                </SectionCard>
              )}
            </div>

            {/* Right Control Column: Spoiler Ceiling + 11-State Review Lifecycle */}
            <div className="space-y-6">
              <SectionCard
                title="Spoiler Ceiling Policy"
                meta="Automatically locks protected twists & endings out of trailer assembly"
              >
                <div className="space-y-2">
                  {(
                    [
                      'Teaser Safe (Act 1 Only)',
                      'Main Trailer Ceiling (Mid-Act 2)',
                      'Final Push (Up to Climax Setup)',
                    ] as TrailerSpoilerCeiling[]
                  ).map((ceiling) => {
                    const active = selectedTrailer.spoilerCeiling === ceiling;
                    return (
                      <button
                        key={ceiling}
                        type="button"
                        onClick={() => onSetTrailerSpoilerCeiling(selectedTrailer.id, ceiling)}
                        className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left text-xs font-medium transition-colors ${
                          active
                            ? 'border-blue-600 bg-blue-50 text-blue-800 dark:border-blue-500 dark:bg-blue-950/40 dark:text-blue-300'
                            : 'border-[#E4E4E7] text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-300 dark:hover:bg-[#1A1A1A]'
                        }`}
                      >
                        <span>{ceiling}</span>
                        {active && <Sliders className="h-3.5 w-3.5" aria-hidden="true" />}
                      </button>
                    );
                  })}
                </div>
              </SectionCard>

              <SectionCard
                title="11-State Review Lifecycle & Content-Team Handoff"
                meta="Human Owner approval is mandatory before export & content-team delivery"
              >
                <div className="space-y-1.5 text-xs">
                  {TRAILER_LIFECYCLE.map((st, idx) => {
                    const currentIdx = TRAILER_LIFECYCLE.indexOf(selectedTrailer.lifecycleState);
                    const isDone = idx < currentIdx;
                    const isCurrent = idx === currentIdx;
                    return (
                      <div
                        key={st}
                        className={`flex items-center justify-between rounded px-2.5 py-1.5 ${
                          isCurrent
                            ? 'bg-blue-50 font-semibold text-blue-800 dark:bg-blue-950/50 dark:text-blue-300'
                            : isDone
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-500 dark:text-slate-400'
                        }`}
                      >
                        <span>
                          {idx + 1}. {lifecycleLabel(st)}
                        </span>
                        {isDone && <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />}
                        {st === 'Published' && !isCurrent && (
                          <Lock className="h-3 w-3 text-slate-400" aria-hidden="true" />
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="mt-4 space-y-2 border-t border-[#E4E4E7] pt-3 dark:border-[#2A2A2A]">
                  {lifecycleError && (
                    <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-2 text-[11px] text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300">
                      {lifecycleError}
                    </div>
                  )}

                  {(() => {
                    const currentIdx = TRAILER_LIFECYCLE.indexOf(selectedTrailer.lifecycleState);
                    const approvalIdx = TRAILER_LIFECYCLE.indexOf('Approved');
                    const isPreApproval = currentIdx >= 0 && currentIdx < approvalIdx;
                    const nextStage = isPreApproval ? TRAILER_LIFECYCLE[currentIdx + 1] : null;
                    const isBusy = busyId === `lifecycle-${selectedTrailer.id}`;

                    return (
                      <>
                        {nextStage && nextStage !== 'Approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleLifecycleTransition(selectedTrailer.id, nextStage)}
                            className="flex w-full items-center justify-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 disabled:opacity-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
                          >
                            <span>Move to Next Stage: {nextStage}</span>
                          </button>
                        )}

                        {isPreApproval && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleLifecycleTransition(selectedTrailer.id, 'Approved')}
                            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Approve Trailer Gate (Owner)</span>
                          </button>
                        )}

                        {selectedTrailer.lifecycleState === 'Approved' && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleLifecycleTransition(selectedTrailer.id, 'Exported')}
                            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                          >
                            <Film className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Export Master Package ({selectedTrailer.targetResolution})</span>
                          </button>
                        )}

                        {(selectedTrailer.lifecycleState === 'Approved' ||
                          selectedTrailer.lifecycleState === 'Exported') && (
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() =>
                              handleLifecycleTransition(selectedTrailer.id, 'Delivered to Content Team')
                            }
                            className="flex w-full items-center justify-center gap-1.5 rounded-md bg-emerald-700 px-3 py-2 text-xs font-medium text-white hover:bg-emerald-800 disabled:opacity-50"
                          >
                            <Wand2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Make Release Package</span>
                          </button>
                        )}

                        {selectedTrailer.lifecycleState === 'Delivered to Content Team' && (
                          <div className="space-y-2 rounded border border-[#E4E4E7] bg-[#FAFAFA] p-3 text-[11px] dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
                            <label className="flex cursor-pointer items-start gap-2 text-[#0A0A0A] dark:text-slate-200">
                              <input
                                type="checkbox"
                                checked={confirmPublishReady}
                                onChange={(e) => setConfirmPublishReady(e.target.checked)}
                                className="mt-0.5"
                              />
                              <span>
                                I confirm external platform account auth & final human release verification.
                              </span>
                            </label>
                            <button
                              type="button"
                              disabled={!confirmPublishReady || isBusy}
                              onClick={() =>
                                handleLifecycleTransition(selectedTrailer.id, 'Published', true)
                              }
                              className="flex w-full items-center justify-center gap-1.5 rounded-md bg-blue-700 px-3 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-blue-600"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Confirm External Platform Publication</span>
                            </button>
                          </div>
                        )}

                        {selectedTrailer.lifecycleState === 'Published' && (
                          <div className="rounded bg-blue-50 p-2.5 text-[11px] text-blue-800 dark:bg-blue-950/30 dark:text-blue-300">
                            External platform publication verified and recorded in audit trail.
                          </div>
                        )}
                      </>
                    );
                  })()}

                  {selectedTrailer.contentTeamHandoffReady && (
                    <div className="rounded bg-emerald-50 p-2.5 text-[11px] text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300">
                      Release package made (master, 5 native cuts, captions, source manifest, rights proof). External publishing requires separate verified auth.
                    </div>
                  )}
                </div>
              </SectionCard>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
