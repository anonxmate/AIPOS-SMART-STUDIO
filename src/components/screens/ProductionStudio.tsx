import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CalendarDays,
  Clapperboard,
  Cpu,
  Film,
  Layers,
  MapPin,
  PenTool,
  ShieldAlert,
  Sparkles,
  Tv,
  Video,
} from 'lucide-react';
import type {
  ProductionVertical,
  ScreenId,
  WorkspaceSnapshot,
} from '../../types/aipos';
import { AnimatedProgressBar, PageHeader, STUDIO_EASE, SectionCard, StatusText } from '../ui/Primitives';
import { TiltCard3D } from '../ui/TiltCard3D';

const PRODUCTION_WORKFLOW_STAGES = [
  'Idea',
  'Research',
  'Treatment',
  'Script',
  'Pre-production',
  'Storyboard / Shot Plan',
  'Generation / Filming',
  'Asset Review',
  'Edit',
  'Sound',
  'Subtitles / Localization',
  'QC',
  'Rights Review',
  'Trailer / Package',
  'Owner Approval',
  'Delivery / Publishing Approval',
];

const EXCELLENCE_WEIGHTS = [
  { label: 'Story / Screenplay', weight: '15%', pct: 100 },
  { label: 'Direction / Performance', weight: '15%', pct: 100 },
  { label: 'Cinematography', weight: '15%', pct: 100 },
  { label: 'Editing', weight: '10%', pct: 67 },
  { label: 'Sound / Music', weight: '10%', pct: 67 },
  { label: 'Continuity', weight: '10%', pct: 67 },
  { label: 'Production Design', weight: '10%', pct: 67 },
  { label: 'VFX', weight: '5%', pct: 33 },
  { label: 'Technical Delivery', weight: '5%', pct: 33 },
  { label: 'Originality / Experience', weight: '5%', pct: 33 },
];

const SPECIALIST_ENGINE_CLUSTERS = [
  {
    id: 'story-craft',
    title: 'Story, Direction & Performance',
    scope: 'Movies · Documentaries · Cartoons',
    engines: [
      'Screenwriting & Story Intelligence',
      'Autonomous Direction Engine',
      'Cinematography & Lens Framing',
      'Acting & Performance Guidance',
      'Production Design Intelligence',
      'Action & Stunt Choreography',
    ],
    guardrail: 'Preserves human creative sign-off on treatments, final scripts, and sensitive editorial framing.',
  },
  {
    id: 'craft-finishing',
    title: 'Previs, VFX, Sound & Editing',
    scope: 'All Production Verticals',
    engines: [
      'Previsualisation & Animatics',
      'VFX & Scene Compositing',
      'Sound Design & Music Direction',
      'Intelligent Multi-Pass Editing',
      'Casting Chemistry Engine',
    ],
    guardrail: 'Every generated render or audio stem tracks provider adapter provenance and never overwrites masters.',
  },
  {
    id: 'continuity-matrix',
    title: 'Continuity & Location Intelligence',
    scope: '100+ Cast Target · Multi-Episode',
    engines: [
      'Script-to-Screen Verification',
      'Location & Geographic Intelligence',
      'Wardrobe, Makeup & Prop Continuity',
      'Timeline, Lighting & Weather Continuity',
    ],
    guardrail: 'Cross-checks canonical identity sheets, seasonal timelines, and physical continuity before assembly.',
  },
  {
    id: 'franchise-localization',
    title: 'Universe, Promo & Localization',
    scope: 'Global Distribution Ready',
    engines: [
      'Movie Universe & Franchise Intelligence',
      'Trailer, Poster & Promotional Engine',
      'Subtitles & Localization Engine (EN/Pidgin/Yoruba/Igbo/Hausa/FR)',
      'Distribution Packaging & Ad Safe-Zones',
    ],
    guardrail: 'Transcribes final edited audio (not screenplay-only) and always keeps an ad-free master archive.',
  },
  {
    id: 'cartoon-animation',
    title: 'Cartoon & Canonical Animation',
    scope: 'Cartoons & Family Series',
    engines: [
      'Cartoon Animation Direction',
      'Canonical Character Design Lock',
      'Animation Performance Curves',
      'Multi-Dialect Lip-Sync Alignment',
      'Episode-to-Season Visual Continuity',
    ],
    guardrail: 'Enforces strict child-safe ad exclusions (KN-002) and blocks unapproved canonical character drift.',
  },
] as const;

const VERTICAL_CATALOGUE: Record<
  ProductionVertical,
  {
    genres: string[];
    formats: string[];
    highlightNote: string;
  }
> = {
  movie: {
    genres: [
      'Action',
      'Adventure',
      'African Folktales',
      'Crime',
      'Thriller',
      'Horror',
      'Romance',
      'Drama',
      'Comedy',
      'Science Fiction',
      'Fantasy',
      'Historical',
      'War',
      'Mystery',
      'Faith-Based',
      'Sports',
      'Musical',
    ],
    formats: ['Short Film', 'Feature Film', 'Mini-Series', 'Episodic Series', 'Anthology Film'],
    highlightNote: 'Supports 100+ cast characters with permanent internal identities and optional production aliases.',
  },
  documentary: {
    genres: [
      'Real Estate',
      'Business',
      'Finance',
      'Technology',
      'History',
      'Science',
      'Geography',
      'Crime / True Crime',
      'Politics & Society',
      'Nature',
      'Education',
      'Biography',
      'Travel',
      'Health',
      'Sports',
    ],
    formats: [
      'Investigative',
      'Historical',
      'Educational',
      'Biographical',
      'Explainer',
      'Mini-Documentary',
      'Feature Documentary',
      'Series',
    ],
    highlightNote: 'Requires a primary-source register for every claim, figure, quotation, and reenactment label.',
  },
  cartoon: {
    genres: [
      '2D Animation',
      '3D Animation',
      "Children's",
      'Adventure',
      'Comedy',
      'Educational',
      'African Folklore',
      'Fantasy',
      'Superhero',
      'Family',
      'Musical',
      'Anime-Inspired',
    ],
    formats: ['Short', 'Episode', 'Animated Film', 'Series', 'Educational / Musical Series'],
    highlightNote: 'Locks canonical names, proportions, voice profiles, and child-safe ad exclusions across seasons.',
  },
  'real-estate': {
    genres: [
      'Urban Infrastructure',
      'Commercial Development',
      'Residential Showcase',
      'Property Market Analysis',
      'Construction Progress',
      'Architectural Profile',
    ],
    formats: ['Property Mini-Doc', 'YouTube Channel Package', 'Developer Dossier', 'Multi-Site Series'],
    highlightNote: 'Enforces map/aerial broadcast licensing checks, dated yield citations, and proposed-render overlays.',
  },
  faceless: {
    genres: [
      'Tech & FinTech Explainers',
      'African History & Origins',
      'Macro Economics & Trade',
      'Science & Space',
      'Real Estate & Urban Growth',
      'Creator Case Studies',
    ],
    formats: ['YouTube Long-Form 16:9', 'YouTube Shorts 9:16', 'TikTok 9:16', 'Instagram Reels 9:16'],
    highlightNote: 'Runs 14-step faceless channel workflow with native multi-platform packages (no blind cropping) and cited research.',
  },
};

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const PRODUCTION_STUDIO_LISTS = ['campaignItems', 'projects', 'trailerCuts'] as const;

export function ProductionStudio({
  screen,
  workspace,
  onNavigate,
  onOpenProject,
  onOpenScriptEngine,
}: {
  screen:
    | 'production-home'
    | 'production-movies'
    | 'production-documentaries'
    | 'production-cartoons'
    | 'production-real-estate';
  /** Only the lists named in PRODUCTION_STUDIO_LISTS. */
  workspace: Pick<WorkspaceSnapshot, (typeof PRODUCTION_STUDIO_LISTS)[number]>;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onOpenScriptEngine: (vertical?: ProductionVertical) => void;
}) {
  const [selectedClusterId, setSelectedClusterId] = useState<string>(SPECIALIST_ENGINE_CLUSTERS[0].id);
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const prodProjects = workspace.projects.filter((p) => p.division === 'production');

  const verticalFilter: ProductionVertical | null =
    screen === 'production-movies'
      ? 'movie'
      : screen === 'production-documentaries'
        ? 'documentary'
        : screen === 'production-cartoons'
          ? 'cartoon'
          : screen === 'production-real-estate'
            ? 'real-estate'
            : null;

  const visibleProjects = verticalFilter
    ? prodProjects.filter((p) => p.vertical === verticalFilter)
    : prodProjects;

  const activeCluster =
    SPECIALIST_ENGINE_CLUSTERS.find((c) => c.id === selectedClusterId) ?? SPECIALIST_ENGINE_CLUSTERS[0];

  const titles: Record<typeof screen, { title: string; subtitle: string }> = {
    'production-home': {
      title: 'Full Media Production Studio',
      subtitle: 'What would you like to produce? Choose a production vertical or inspect active isolated studios.',
    },
    'production-movies': {
      title: 'Movies Studio',
      subtitle: 'Feature films, shorts, mini-series, episodic series, and anthologies with 100+ character continuity.',
    },
    'production-documentaries': {
      title: 'Documentaries Studio',
      subtitle: 'Investigative, historical, educational, and biographical productions backed by primary-source verification.',
    },
    'production-cartoons': {
      title: 'Cartoons & Animation Studio',
      subtitle: '2D, 3D, folklore, educational, and family series with canonical character locks and child-safe ad exclusions.',
    },
    'production-real-estate': {
      title: 'Real Estate Documentary Studio',
      subtitle: 'Specialised documentary vertical sharing the documentary engine with map licensing and proposed-render safeguards.',
    },
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={titles[screen].title}
        subtitle={titles[screen].subtitle}
        maturity="Implemented (Demo)"
        actions={
          screen !== 'production-home' ? (
            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onOpenScriptEngine(verticalFilter ?? 'movie')}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Open Script Engine</span>
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('production-home')}
                className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
              >
                All Production Verticals
              </motion.button>
            </div>
          ) : (
            <motion.button
              whileTap={{ scale: 0.98 }}
              type="button"
              onClick={() => onOpenScriptEngine('movie')}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <PenTool className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Open Script Production Engine</span>
            </motion.button>
          )
        }
      />

      {screen === 'production-home' && (
        <>
          <SectionCard
            delay={0.02}
            title="Script Production & Story Intelligence Engine"
            meta="Directed by Head Story & Script Director + Deep Cultural, Factual & Continuity Research Squad"
          >
            <div className="flex flex-col justify-between gap-4 rounded-lg border border-blue-200 bg-blue-50/70 p-4 lg:flex-row lg:items-center dark:border-blue-900/60 dark:bg-blue-950/25">
              <div className="space-y-1 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  <Sparkles className="h-4 w-4 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                  <span>Without scripting there is no production — generate ideas, research dossiers, hooks, beats & scene-to-storyboard prompts</span>
                </div>
                <p className="text-[#52525B] dark:text-[#A1A1AA]">
                  Combines guided ideation sparks, 3 high-retention opening hooks, alternate working titles, research verification, formatted scenes, voiceover direction cues, and upload packaging for Movies, Documentaries, Cartoons, and Real Estate.
                </p>
              </div>
              <div className="flex flex-wrap gap-2 2xl:shrink-0">
                {(
                  [
                    { id: 'movie', label: 'Movie Script Engine' },
                    { id: 'documentary', label: 'Documentary Script Engine' },
                    { id: 'cartoon', label: 'Cartoon Script Engine' },
                    { id: 'real-estate', label: 'Real Estate Script Engine' },
                    { id: 'faceless', label: 'Faceless Script Engine' },
                  ] as const
                ).map((item) => (
                  <motion.button
                    key={item.id}
                    whileTap={{ scale: 0.98 }}
                    type="button"
                    onClick={() => onOpenScriptEngine(item.id)}
                    className="rounded-md border border-blue-300 bg-white px-3 py-1.5 text-xs font-medium text-blue-800 transition-colors hover:bg-blue-700 hover:text-white dark:border-blue-800 dark:bg-[#111111] dark:text-blue-300 dark:hover:bg-blue-600 dark:hover:text-white"
                  >
                    {item.label}
                  </motion.button>
                ))}
              </div>
            </div>
          </SectionCard>

          <SectionCard
            delay={0.04}
            title="What would you like to produce?"
            meta="Select a studio vertical or promotional engine to inspect supported genres, formats, specialist workflows, and isolated projects"
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-5">
              {[
                {
                  id: 'production-movies' as ScreenId,
                  name: 'Movies',
                  icon: Film,
                  desc: 'Action, African folktales, thriller, drama, sci-fi, comedy, historical, musical · Shorts to Features.',
                  count: prodProjects.filter((p) => p.vertical === 'movie').length,
                },
                {
                  id: 'production-documentaries' as ScreenId,
                  name: 'Documentaries',
                  icon: Video,
                  desc: 'Business, technology, history, science, true crime, biography · Primary-source evidence register.',
                  count: prodProjects.filter((p) => p.vertical === 'documentary').length,
                },
                {
                  id: 'production-cartoons' as ScreenId,
                  name: 'Cartoons',
                  icon: Tv,
                  desc: '2D, 3D, folklore, family & educational series · Canonical character design & lip-sync continuity.',
                  count: prodProjects.filter((p) => p.vertical === 'cartoon').length,
                },
                {
                  id: 'production-real-estate' as ScreenId,
                  name: 'Real Estate Documentary',
                  icon: Building2,
                  desc: 'Geographic research, aerial cinematography, floor-plan animation, dated yield sources & map licensing.',
                  count: prodProjects.filter((p) => p.vertical === 'real-estate').length,
                },
                {
                  id: 'production-faceless' as ScreenId,
                  name: 'Faceless Content Factory',
                  icon: Layers,
                  desc: 'Channel profiles, scored topic backlog & 14-step native multi-platform explainers (16:9 + 9:16).',
                  count: prodProjects.filter((p) => p.vertical === 'faceless').length,
                },
              ].map((card, idx) => {
                const Icon = card.icon;
                return (
                  <TiltCard3D key={card.id} delay={0.05 + idx * 0.04} className="p-0">
                    <button
                      type="button"
                      onClick={() => onNavigate(card.id)}
                      className="group flex h-full w-full flex-col justify-between rounded-lg bg-[#FAFAFA] p-4 text-left transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-blue-600 dark:bg-[#1A1A1A]/60 dark:hover:bg-[#1A1A1A]"
                    >
                      <div>
                        <div className="flex items-center justify-between">
                          <Icon className="h-5 w-5 text-blue-700 dark:text-blue-400" aria-hidden="true" />
                          <span className="font-mono text-xs text-amber-700 dark:text-amber-400">
                            {card.count} demo
                          </span>
                        </div>
                        <h3 className="mt-3 text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          {card.name}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                          {card.desc}
                        </p>
                      </div>
                      <div className="mt-4 inline-flex items-center gap-1 text-xs font-medium text-blue-700 dark:text-blue-400">
                        <span>Open Studio</span>
                        <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                      </div>
                    </button>
                  </TiltCard3D>
                );
              })}
            </div>

            {/* Promotional & Release Sub-Studios */}
            <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    <Clapperboard className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    <span>SITE — Smart Intelligence Trailer Engine</span>
                  </div>
                  <p className="text-[#52525B] dark:text-[#A1A1AA]">
                    Traced moment ranking, spoiler ceilings, 4K/1080p honesty & 11-state content-team delivery ({workspace.trailerCuts.length} demo cuts).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('production-trailer')}
                  className="shrink-0 whitespace-nowrap rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                >
                  Open SITE
                </button>
              </div>
              <div className="flex flex-col justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 sm:flex-row sm:items-center dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
                <div className="space-y-1 text-xs">
                  <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    <CalendarDays className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    <span>Movie Anticipation Campaign Manager</span>
                  </div>
                  <p className="text-[#52525B] dark:text-[#A1A1AA]">
                    7-stage promotional calendar & kanban with genuine-BTS enforcement and missing-asset alerts ({workspace.campaignItems.length} demo items).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('production-campaign')}
                  className="shrink-0 whitespace-nowrap rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200 dark:hover:bg-[#222222]"
                >
                  Open Campaign
                </button>
              </div>
            </div>
          </SectionCard>

          <SectionCard
            delay={0.08}
            title="Autonomous Production Agent — 5 Specialist Engine Clusters"
            meta="Coordinated modular intelligence engines sharing Core Brain governance, budgets, and audit logs"
          >
            <div className="flex flex-wrap gap-2">
              {SPECIALIST_ENGINE_CLUSTERS.map((cluster) => {
                const active = cluster.id === activeCluster.id;
                return (
                  <button
                    key={cluster.id}
                    type="button"
                    onClick={() => setSelectedClusterId(cluster.id)}
                    className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                      active
                        ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                        : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] hover:bg-slate-100 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60 dark:text-slate-200 dark:hover:bg-[#1A1A1A]'
                    }`}
                  >
                    {cluster.title}
                  </button>
                );
              })}
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={activeCluster.id}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: STUDIO_EASE }}
                className="mt-4 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    <Cpu className="h-4 w-4 text-blue-700 dark:text-blue-400" />
                    <span>{activeCluster.title}</span>
                  </div>
                  <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                    Scope: {activeCluster.scope}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCluster.engines.map((engine) => (
                    <div
                      key={engine}
                      className="rounded border border-[#E4E4E7] bg-white px-3 py-2 font-medium text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200"
                    >
                      {engine}
                    </div>
                  ))}
                </div>
                <p className="mt-3 border-t border-[#E4E4E7]/70 pt-2.5 text-[11px] text-[#52525B] dark:border-[#2A2A2A] dark:text-[#A1A1AA]">
                  <span className="font-semibold text-[#0A0A0A] dark:text-slate-200">Governance Guardrail:</span>{' '}
                  {activeCluster.guardrail}
                </p>
              </motion.div>
            </AnimatePresence>
          </SectionCard>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <SectionCard
              delay={0.12}
              title="16-Stage Autonomous Production Workflow"
              meta="Routine stages execute within permissions; budget, rights, and publishing require explicit human gates"
            >
              <ol className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                {PRODUCTION_WORKFLOW_STAGES.map((stage, idx) => (
                  <motion.li
                    key={stage}
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.16, delay: 0.14 + idx * 0.015 }}
                    className="rounded border border-[#E4E4E7] px-2.5 py-2 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                  >
                    <span className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>{' '}
                    <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{stage}</span>
                  </motion.li>
                ))}
              </ol>
            </SectionCard>

            <SectionCard
              delay={0.16}
              title="Film Excellence Diagnostic Standard"
              meta="Internal weighted diagnostic (not an industry certification). Critical rights, factual, safety, or integrity defects override numeric scores."
            >
              <div className="grid grid-cols-1 gap-x-6 gap-y-2.5 text-xs sm:grid-cols-2">
                {EXCELLENCE_WEIGHTS.map((item) => (
                  <div key={item.label} className="space-y-1 border-b border-[#E4E4E7]/60 pb-2 dark:border-[#2A2A2A]">
                    <div className="flex items-center justify-between">
                      <span className="text-[#52525B] dark:text-slate-300">{item.label}</span>
                      <span className="font-mono tabular-nums font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {item.weight}
                      </span>
                    </div>
                    <AnimatedProgressBar pct={item.pct} />
                  </div>
                ))}
              </div>
            </SectionCard>
          </div>
        </>
      )}

      {verticalFilter && (
        <SectionCard
          delay={0.04}
          title="Supported Genres & Formats (Click to Inspect Blueprint Profile)"
          meta={VERTICAL_CATALOGUE[verticalFilter].highlightNote}
        >
          <div className="space-y-3 text-xs">
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">Genres & Styles</div>
              <div className="flex flex-wrap gap-1.5">
                {VERTICAL_CATALOGUE[verticalFilter].genres.map((g) => {
                  const active = selectedTag === g;
                  return (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : g)}
                      className={`rounded border px-2.5 py-1 transition-colors ${
                        active
                          ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                          : 'border-[#E4E4E7] bg-[#FAFAFA] text-[#0A0A0A] hover:bg-slate-100 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60 dark:text-slate-200'
                      }`}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <div className="mb-1.5 text-[11px] font-medium text-slate-500 dark:text-slate-400">Production Formats</div>
              <div className="flex flex-wrap gap-1.5">
                {VERTICAL_CATALOGUE[verticalFilter].formats.map((fmt) => {
                  const active = selectedTag === fmt;
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => setSelectedTag(active ? null : fmt)}
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        active
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-300'
                      }`}
                    >
                      {fmt}
                    </button>
                  );
                })}
              </div>
            </div>
            {selectedTag && (
              <div className="rounded border border-blue-200 bg-blue-50/70 p-3 text-[#00268A] dark:border-blue-900/60 dark:bg-blue-950/30 dark:text-blue-200">
                <span className="font-semibold">Blueprint Profile Active: {selectedTag}</span> — Isolated project workspace provisions tailored story/continuity templates, subtitle dictionaries, and vertical-specific rights gates when initialized.
              </div>
            )}
          </div>
        </SectionCard>
      )}

      {/* Vertical-specific capabilities & safeguards */}
      {screen === 'production-movies' && (
        <SectionCard
          title="Movie Production Capabilities & Specialist Engines"
          meta="Target capacity: 100+ cast characters per movie with permanent internal identity records"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Supported Genres & Formats</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Action, adventure, African folktales, crime, thriller, horror, romance, drama, comedy, sci-fi, fantasy, historical, war, mystery, faith-based, sports, musical · Shorts, features, mini-series, episodic series, anthologies.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Character Intelligence</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Permanent internal identity IDs with production-specific aliases, reference sheets, costume/prop continuity, voice locks, and relationship graphs.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Localization & Subtitles</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Final-edited-audio transcription (not screenplay-only) supporting English, Nigerian Pidgin, Yoruba, Igbo, Hausa, French, and SRT/VTT/ASS tracks.
              </p>
            </div>
          </div>
        </SectionCard>
      )}

      {screen === 'production-documentaries' && (
        <SectionCard
          title="Documentary Factual Integrity & Source Register"
          meta="Zero fabrication policy: never fabricate interviews, quotes, archival footage, statistics, or citations"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Source Provenance Discipline</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Every claim, date, figure, and quotation logs source title, publisher, URL, access/publication date, verification status, and any conflicting evidence.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Reenactment & Synthetic Visual Labelling</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Reenactments and synthetic illustrative visuals are visibly labelled whenever audiences could mistake them for authentic documentary evidence.
              </p>
            </div>
          </div>
        </SectionCard>
      )}

      {screen === 'production-cartoons' && (
        <SectionCard
          title="Cartoon Continuity & Child-Safe Governance"
          meta="Canonical character design, voice, personality, and signature traits locked across seasons"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 text-xs">
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Canonical Design Lock</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Cartoon characters retain canonical names, proportions, signature props, and voice profiles across episodes unless an approved redesign is recorded.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">Age-Appropriate Advertising Rules</div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Strict child-safe ad exclusions enforced by default on children’s animated series; an ad-free master is always preserved.
              </p>
            </div>
          </div>
        </SectionCard>
      )}

      {screen === 'production-real-estate' && (
        <SectionCard
          title="Real Estate Documentary Safeguards & Pipeline"
          meta="Shares core documentary engine while enforcing geographic licensing, dated market sources, and proposed-render labelling"
        >
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3 text-xs">
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                <MapPin className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                <span>Map & Aerial Licensing</span>
              </div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Google Maps/Earth and third-party aerial imagery require explicit commercial broadcast verification for YouTube and documentary distribution.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                <ShieldAlert className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Proposed vs Completed Assets</span>
              </div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                AI-generated property renders and 3D visualisations must carry an explicit "Proposed Render" overlay and never represent unfinished sites as completed assets.
              </p>
            </div>
            <div className="rounded border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                <Clapperboard className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                <span>Dated Market Claims</span>
              </div>
              <p className="mt-1 text-[#52525B] dark:text-[#A1A1AA]">
                Property valuations, rental yields, and infrastructure completion claims require dated primary sources on record.
              </p>
            </div>
          </div>
        </SectionCard>
      )}

      {/* Active Projects in this scope */}
      <SectionCard
        delay={0.2}
        title={`Isolated Projects (${visibleProjects.length} DEMO)`}
        meta="Click any project to open its isolated 15-tab workspace (Plan, Research, Assets, Characters, Script, Storyboard, Shot List, Timeline, Rights, Costs, Approvals)"
      >
        {visibleProjects.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500">
            No demo projects currently match this vertical. Use "New Project" in the top bar to create one.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {visibleProjects.map((project, idx) => (
              <TiltCard3D
                key={project.id}
                delay={0.05 + idx * 0.04}
                className="flex flex-col justify-between dark:bg-[#1A1A1A]/40"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-mono">{project.code}</span>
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
                  <h3 className="mt-1.5 text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    {project.title}
                  </h3>
                  <div className="mt-0.5 text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {project.genreOrCategory} · {project.format}
                  </div>
                  <p className="mt-2 text-xs text-[#52525B] dark:text-slate-300">{project.summary}</p>
                  <div className="mt-3 flex items-center gap-2">
                    <AnimatedProgressBar
                      pct={project.progressPct}
                      tone={project.status === 'blocked' ? 'rose' : 'blue'}
                    />
                    <span className="font-mono tabular-nums text-[11px] text-slate-500 dark:text-slate-400">
                      {project.progressPct}%
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#E4E4E7]/70 pt-3 text-xs dark:border-[#2A2A2A]">
                  <div className="font-mono tabular-nums text-[#52525B] dark:text-slate-300">
                    Stage: {project.currentStage} · ${project.spentUsd.toFixed(0)}/${project.budgetCapUsd}
                  </div>
                  <motion.button
                    whileTap={{ scale: 0.97 }}
                    type="button"
                    onClick={() => onOpenProject(project.id)}
                    className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Open Workspace
                  </motion.button>
                </div>
              </TiltCard3D>
            ))}
          </div>
        )}
      </SectionCard>
    </div>
  );
}
