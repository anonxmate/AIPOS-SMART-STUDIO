import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Globe,
  Megaphone,
  MessageSquare,
  Send,
  Share2,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import type {
  ContentDistributionPackage,
  ScreenId,
  WorkspaceSnapshot,
} from '../../types/aipos';
import {
  AnimatedProgressBar,
  PageHeader,
  STUDIO_EASE,
  SectionCard,
  StatusText,
} from '../ui/Primitives';
import { TiltCard3D } from '../ui/TiltCard3D';

export function ContentAndSeoStudio({
  screen,
  workspace,
  onNavigate,
  onOpenProject,
  onAdvanceContentPackageStage,
  onRespondAudienceInteraction,
  onOptimizeSeoBrief,
}: {
  screen: 'content-studio' | 'seo-growth';
  workspace: WorkspaceSnapshot;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onAdvanceContentPackageStage: (
    packageId: string,
    stage: ContentDistributionPackage['stage']
  ) => Promise<void>;
  onRespondAudienceInteraction: (
    interactionId: string,
    payload: { action: 'reply' | 'route_to_production'; replyText?: string }
  ) => Promise<void>;
  onOptimizeSeoBrief: (briefId: string, customKeyword?: string) => Promise<void>;
}) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [keywordDrafts, setKeywordDrafts] = useState<Record<string, string>>({});

  const readyPackages = workspace.contentPackages.filter(
    (p) => p.stage === 'scheduled_demo' || p.stage === 'published_verified'
  ).length;
  const openQuestions = workspace.audienceInteractions.filter((a) => a.status === 'needs_reply').length;
  const avgSeoScore = workspace.seoBriefs.length
    ? Math.round(
        workspace.seoBriefs.reduce((s, b) => s + b.organicViralityScore, 0) / workspace.seoBriefs.length
      )
    : 0;

  const isContent = screen === 'content-studio';

  return (
    <div className="space-y-6">
      <PageHeader
        title={
          isContent
            ? 'Content Studio & External Social Channels'
            : 'SEO & Organic Viral Growth Team'
        }
        subtitle={
          isContent
            ? 'Robust external distribution & community arm operating outside production: manages delivered Productions, Trailers, Clips & Faceless series across social pages and audience conversations.'
            : 'Dedicated organic discoverability team optimizing search-intent titles, hook packaging, keyword clusters, chapters, and multilingual metadata so AIPOS content spreads naturally.'
        }
        maturity="Implemented (Demo)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigate(isContent ? 'seo-growth' : 'content-studio')}
              className="rounded-md border border-[#E2E5EA] bg-white px-3.5 py-2 text-xs font-medium text-[#111827] hover:bg-slate-50 whitespace-nowrap dark:border-[#1F2A3C] dark:bg-[#172030] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]"
            >
              {isContent ? 'Open SEO Growth Team' : 'Open Content Studio'}
            </button>
            <button
              type="button"
              onClick={() => onNavigate('brain-lab')}
              className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              Train SEO & Growth Playbooks
            </button>
          </div>
        }
      />

      {/* Explicit End-to-End Studio Teams & Pipeline Ribbon */}
      <SectionCard
        title="How Studio Teams Connect Along the Production -> Content -> SEO Pipeline"
        meta="AIPOS is a multi-team organization—each department holds a clear mandate, handoff contract, and human release boundary"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-xs">
          {[
            {
              step: 'Stage 01 · Internal',
              team: 'Production Pipeline & Trailer / Clipping Units',
              detail: 'Researches, scripts, directs, generates, localizes (<= 17 CPS), and passes Rights & QC.',
              actionLabel: 'Production Studio',
              target: 'production-home' as ScreenId,
            },
            {
              step: 'Stage 02 · Discoverability',
              team: 'SEO & Organic Viral Growth Team',
              detail: 'Tunes search-intent titles, thumbnail hooks, keyword clusters, and chapters for organic reach.',
              actionLabel: 'SEO Team Desk',
              target: 'seo-growth' as ScreenId,
            },
            {
              step: 'Stage 03 · External Social',
              team: 'Content Studio & Social Pages',
              detail: 'Packages approved Productions, Trailers & Clips for YouTube, TikTok, Reels, Facebook & X.',
              actionLabel: 'Content Studio',
              target: 'content-studio' as ScreenId,
            },
            {
              step: 'Stage 04 · Audience Loop',
              team: 'Community Replies -> Brain & Next Scripts',
              detail: 'Answers external viewers and routes audience questions straight back into Production topics.',
              actionLabel: 'Brain Academy',
              target: 'brain-home' as ScreenId,
            },
          ].map((node, idx) => (
            <motion.div
              key={node.step}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, delay: idx * 0.04, ease: STUDIO_EASE }}
              className="flex flex-col justify-between rounded-lg border border-[#E2E5EA] bg-[#F9FAFB] p-3.5 dark:border-[#1F2A3C] dark:bg-[#172030]/60"
            >
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-wide text-blue-700 dark:text-blue-400">
                  {node.step}
                </div>
                <div className="mt-1 font-semibold text-[#111827] dark:text-[#F3F4F6]">{node.team}</div>
                <p className="mt-1 text-[11px] leading-relaxed text-[#4B5563] dark:text-slate-300">{node.detail}</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate(node.target)}
                className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
              >
                <span>Open {node.actionLabel}</span>
                <ArrowRight className="h-3 w-3" />
              </button>
            </motion.div>
          ))}
        </div>
      </SectionCard>

      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <TiltCard3D delay={0.04}>
          <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Packages Managed by Content Studio</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-[#111827] dark:text-[#F3F4F6]">
            {workspace.contentPackages.length}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Trailers, Productions, Faceless & Clips
          </div>
        </TiltCard3D>
        <TiltCard3D delay={0.08}>
          <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Ready / Scheduled (DEMO)</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
            {readyPackages}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Owner release gate + Green rights verified
          </div>
        </TiltCard3D>
        <TiltCard3D delay={0.12}>
          <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Audience Questions Awaiting Reply</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-amber-700 dark:text-amber-400">
            {openQuestions}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            YouTube, TikTok, Instagram & X comments
          </div>
        </TiltCard3D>
        <TiltCard3D delay={0.16}>
          <div className="text-xs text-[#4B5563] dark:text-[#9CA3AF]">Avg SEO Organic Readiness</div>
          <div className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-700 dark:text-blue-400">
            {avgSeoScore}/100
          </div>
          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
            Search intent & hook framing (DEMO estimate)
          </div>
        </TiltCard3D>
      </div>

      {isContent && (
        <>
          {/* Multi-Channel Content Release Queue */}
          <SectionCard
            title="Content Studio Release Desk · Production, Trailer, Faceless & Clip Handoffs (DEMO)"
            meta="Content Studio prepares social packaging, coordinates with SEO Team, and holds external rollout until Owner Approval & Green Rights clearance"
          >
            <div className="space-y-4 text-xs">
              {workspace.contentPackages.map((pkg) => {
                const blockedByRights = pkg.rightsState !== 'Green';
                return (
                  <div
                    key={pkg.id}
                    className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                            {pkg.packageType}
                          </span>
                          <span className="text-slate-300 dark:text-slate-700">·</span>
                          <span className="font-semibold text-sm text-[#111827] dark:text-[#F3F4F6]">
                            {pkg.title}
                          </span>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                          Project: {pkg.projectTitle} · Lead: {pkg.assignedLead} · Channels: {pkg.channels.join(', ')}
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-mono tabular-nums text-[11px] text-[#111827] dark:text-slate-200">
                          SEO {pkg.seoScore}/100
                        </span>
                        <StatusText
                          tone={pkg.rightsState === 'Green' ? 'green' : pkg.rightsState === 'Amber' ? 'amber' : 'red'}
                          label={`Rights ${pkg.rightsState}`}
                        />
                        <StatusText
                          tone={
                            pkg.stage === 'scheduled_demo' || pkg.stage === 'published_verified'
                              ? 'green'
                              : pkg.stage === 'awaiting_owner_release_gate'
                                ? 'amber'
                                : 'blue'
                          }
                          label={pkg.stage.replace(/_/g, ' ')}
                        />
                      </div>
                    </div>

                    <p className="mt-2 text-[#4B5563] dark:text-slate-300">{pkg.captionSummary}</p>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#E2E5EA]/70 pt-3 dark:border-[#1F2A3C]">
                      <div className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                        Window: {pkg.scheduledWindow}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(pkg.projectId)}
                          className="inline-flex items-center gap-1 rounded border border-[#E2E5EA] px-2.5 py-1 text-[11px] font-medium hover:bg-slate-50 dark:border-[#1F2A3C] dark:hover:bg-[#172030]"
                        >
                          <span>Inspect Project</span>
                          <ArrowUpRight className="h-3 w-3" />
                        </button>
                        {pkg.stage === 'received_from_production' && (
                          <button
                            type="button"
                            disabled={busyId === pkg.id}
                            onClick={async () => {
                              setBusyId(pkg.id);
                              try {
                                await onAdvanceContentPackageStage(pkg.id, 'seo_packaging');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded border border-blue-300 px-2.5 py-1 text-[11px] font-medium text-blue-800 hover:bg-blue-50 dark:border-blue-800 dark:text-blue-300 dark:hover:bg-blue-950/30"
                          >
                            Send to SEO Packaging
                          </button>
                        )}
                        {pkg.stage === 'seo_packaging' && (
                          <button
                            type="button"
                            disabled={busyId === pkg.id}
                            onClick={async () => {
                              setBusyId(pkg.id);
                              try {
                                await onAdvanceContentPackageStage(pkg.id, 'awaiting_owner_release_gate');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded border border-amber-300 px-2.5 py-1 text-[11px] font-medium text-amber-800 hover:bg-amber-50 dark:border-amber-800 dark:text-amber-300 dark:hover:bg-amber-950/30"
                          >
                            Submit for Owner Release Gate
                          </button>
                        )}
                        {pkg.stage === 'awaiting_owner_release_gate' && (
                          <button
                            type="button"
                            disabled={busyId === pkg.id || blockedByRights}
                            onClick={async () => {
                              setBusyId(pkg.id);
                              try {
                                await onAdvanceContentPackageStage(pkg.id, 'scheduled_demo');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded bg-blue-700 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600"
                          >
                            Approve & Queue Social Schedule (DEMO)
                          </button>
                        )}
                        {pkg.stage === 'scheduled_demo' && (
                          <button
                            type="button"
                            disabled={busyId === pkg.id || blockedByRights}
                            onClick={async () => {
                              setBusyId(pkg.id);
                              try {
                                await onAdvanceContentPackageStage(pkg.id, 'published_verified');
                              } finally {
                                setBusyId(null);
                              }
                            }}
                            className="rounded border border-emerald-300 px-2.5 py-1 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                          >
                            Mark Platform Publication Verified
                          </button>
                        )}
                        {blockedByRights && (
                          <span className="inline-flex items-center gap-1 text-[11px] text-rose-700 dark:text-rose-400">
                            <ShieldAlert className="h-3.5 w-3.5" />
                            <span>Rights Hold ({pkg.rightsState}) blocks rollout</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>

          {/* External Social Audience Interactions & Feedback Loop */}
          <SectionCard
            title="External Social Pages & Audience Interaction Feed (DEMO)"
            meta="Content Studio responds to audience comments outside production and feeds real viewer curiosity back into Production topics & Brain research"
          >
            <div className="space-y-4 text-xs">
              {workspace.audienceInteractions.map((item) => {
                const draft = replyDrafts[item.id] ?? item.suggestedReply;
                return (
                  <div
                    key={item.id}
                    className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <MessageSquare className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
                          {item.platform} · {item.handleOrChannel}
                        </span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="font-mono text-slate-500">{item.authorName}</span>
                        <span className="text-slate-300 dark:text-slate-700">·</span>
                        <span className="text-slate-500">{item.sentiment}</span>
                      </div>
                      <StatusText
                        tone={
                          item.status === 'routed_to_production_idea'
                            ? 'green'
                            : item.status === 'replied_by_content_team'
                              ? 'blue'
                              : 'amber'
                        }
                        label={item.status.replace(/_/g, ' ')}
                      />
                    </div>

                    <p className="mt-2 rounded bg-[#F9FAFB] p-2.5 text-[#111827] dark:bg-[#121824] dark:text-slate-200">
                      "{item.commentText}"
                    </p>
                    <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                      Related Release: {item.linkedProjectTitle}
                      {item.routedIdeaNote ? ` · ${item.routedIdeaNote}` : ''}
                    </div>

                    <div className="mt-3 space-y-2">
                      <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        Content Studio Draft Reply (DEMO Preview — does not post live externally without connected OAuth)
                      </label>
                      <textarea
                        rows={2}
                        value={draft}
                        onChange={(e) =>
                          setReplyDrafts((prev) => ({ ...prev, [item.id]: e.target.value }))
                        }
                        className="w-full rounded border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#121824]"
                      />
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          disabled={busyId === item.id}
                          onClick={async () => {
                            setBusyId(item.id);
                            try {
                              await onRespondAudienceInteraction(item.id, {
                                action: 'reply',
                                replyText: draft,
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded bg-blue-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                        >
                          <Send className="h-3 w-3" />
                          <span>Log Reply Draft (DEMO)</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === item.id || item.status === 'routed_to_production_idea'}
                          onClick={async () => {
                            setBusyId(item.id);
                            try {
                              await onRespondAudienceInteraction(item.id, {
                                action: 'route_to_production',
                              });
                            } finally {
                              setBusyId(null);
                            }
                          }}
                          className="inline-flex items-center gap-1.5 rounded border border-emerald-300 px-3 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-50 disabled:opacity-50 dark:border-emerald-800 dark:text-emerald-300 dark:hover:bg-emerald-950/30"
                        >
                          <Sparkles className="h-3 w-3" />
                          <span>
                            {item.status === 'routed_to_production_idea'
                              ? 'Sent to Production Backlog'
                              : 'Turn Audience Request into Production Topic'}
                          </span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </SectionCard>
        </>
      )}

      {!isContent && (
        <SectionCard
          title="SEO & Organic Viral Growth Workbench (DEMO Estimates — Zero Fake Traffic Promises)"
          meta="SEO Team optimizes titles, search intent keywords, opening hook framing, chapters, and multilingual tags using active AIPOS Brain Playbooks"
        >
          <div className="space-y-4 text-xs">
            {workspace.seoBriefs.map((brief) => {
              const kwVal = keywordDrafts[brief.id] ?? brief.primaryKeyword;
              return (
                <div
                  key={brief.id}
                  className="rounded-lg border border-[#E2E5EA] p-4 dark:border-[#1F2A3C] dark:bg-[#172030]/40"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 font-semibold text-sm text-[#111827] dark:text-[#F3F4F6]">
                        <TrendingUp className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                        <span>{brief.targetTitle}</span>
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Project: {brief.projectTitle} · Intent: {brief.searchIntent} · Languages: {brief.localisedLanguages.join(', ')}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold tabular-nums text-emerald-700 dark:text-emerald-400">
                        Organic Fit {brief.organicViralityScore}/100 (Est.)
                      </span>
                      <StatusText
                        tone={brief.status === 'applied_to_content_package' ? 'green' : 'blue'}
                        label={brief.status.replace(/_/g, ' ')}
                      />
                    </div>
                  </div>

                  <AnimatedProgressBar pct={brief.organicViralityScore} tone="emerald" className="mt-2.5" />

                  <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#111827] dark:text-slate-200">
                        Search Keywords & Discovery Recommendations
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Primary: <span className="font-mono font-semibold">{brief.primaryKeyword}</span> · Secondary:{' '}
                        {brief.secondaryKeywords.join(', ')}
                      </div>
                      <ul className="space-y-1 text-[11px] text-[#4B5563] dark:text-slate-300">
                        {brief.recommendedHooks.map((hk, i) => (
                          <li key={i}>• {hk}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="space-y-1.5">
                      <div className="font-semibold text-[#111827] dark:text-slate-200">
                        Timestamped Chapters & Brain Rules Applied
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">
                        Chapters: {brief.chapterOutline.join(' · ')}
                      </div>
                      <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                        Active Brain Playbooks: {brief.appliedBrainRules.join(' · ') || 'None applied yet'}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{brief.descriptionMeta}</p>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-[#E2E5EA]/70 pt-3 dark:border-[#1F2A3C]">
                    <input
                      type="text"
                      value={kwVal}
                      onChange={(e) =>
                        setKeywordDrafts((prev) => ({ ...prev, [brief.id]: e.target.value }))
                      }
                      aria-label="Primary target keyword"
                      className="min-w-[240px] flex-1 rounded border border-[#E2E5EA] bg-white px-2.5 py-1.5 text-xs dark:border-[#1F2A3C] dark:bg-[#121824]"
                    />
                    <button
                      type="button"
                      disabled={busyId === brief.id}
                      onClick={async () => {
                        setBusyId(brief.id);
                        try {
                          await onOptimizeSeoBrief(brief.id, kwVal);
                        } finally {
                          setBusyId(null);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded bg-blue-700 px-3 py-1.5 text-[11px] font-medium text-white hover:bg-blue-800 dark:bg-blue-600"
                    >
                      <Sparkles className="h-3 w-3" />
                      <span>Run Organic SEO Tune-Up & Push to Content Studio</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </SectionCard>
      )}
    </div>
  );
}
