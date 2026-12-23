import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Clock,
  Copy,
  Cpu,
  DollarSign,
  Film,
  Flame,
  Layers,
  Lightbulb,
  Mic,
  Play,
  Plus,
  Rocket,
  ShieldCheck,
  Sliders,
  Sparkles,
  TrendingDown,
  Tv,
  Users,
  Video,
  Wand2,
} from 'lucide-react';
import type {
  AiScriptProviderId,
  FacelessTopicItem,
  ProductionVertical,
  ScreenId,
  ScriptLengthCategory,
  ScriptPackage,
  WorkspaceSnapshot,
} from '../../types/aipos';
import { AnimatedProgressBar, PageHeader, STUDIO_EASE, SectionCard, StatusText } from '../ui/Primitives';
import { OwnScriptCard } from './OwnScriptCard';
import { TiltCard3D } from '../ui/TiltCard3D';

type OutputRoomTab = 'script' | 'viral' | 'costing' | 'director';

const LENGTH_TIERS: {
  id: ScriptLengthCategory;
  title: string;
  rangeLabel: string;
  bestFor: string;
  defaultSeconds: number;
  presets: { label: string; seconds: number }[];
}[] = [
  {
    id: 'short',
    title: 'Short & Snappy',
    rangeLabel: '15 sec – 90 sec',
    bestFor: 'TikTok · Reels · YouTube Shorts · Fast Teaser',
    defaultSeconds: 60,
    presets: [
      { label: '15s Blitz', seconds: 15 },
      { label: '30s Hook', seconds: 30 },
      { label: '60s Short', seconds: 60 },
      { label: '90s Reel', seconds: 90 },
    ],
  },
  {
    id: 'medium',
    title: 'Medium Story',
    rangeLabel: '3 min – 22 min',
    bestFor: 'YouTube Explainer · Mini-Doc · Cartoon Episode · Short Film',
    defaultSeconds: 660,
    presets: [
      { label: '3m Mini-Story', seconds: 180 },
      { label: '8m Explainer', seconds: 480 },
      { label: '11m Cartoon Ep', seconds: 660 },
      { label: '22m Half-Hour', seconds: 1320 },
    ],
  },
  {
    id: 'long',
    title: 'Long Feature',
    rangeLabel: '42 min – 110+ min',
    bestFor: 'Feature Movie · Deep Investigative Doc · Series Pilot',
    defaultSeconds: 5400,
    presets: [
      { label: '42m Doc Special', seconds: 2520 },
      { label: '60m Series Pilot', seconds: 3600 },
      { label: '90m Movie', seconds: 5400 },
      { label: '110m Epic', seconds: 6600 },
    ],
  },
];

const STORY_FLAVOURS = [
  { id: 'Kid-Friendly Simple Words', hint: 'Short clear words even a 5-year-old understands' },
  { id: 'Big Cliffhanger Opening', hint: 'Stops scrolling inside the first 3 seconds' },
  { id: 'Surprise Plot Twist', hint: 'Flips expectations in the final beat' },
  { id: 'Funny Moment', hint: 'Adds playful visual comedy or reaction beat' },
  { id: 'Emotional Heartbeat', hint: 'Builds warm family or personal stakes' },
  { id: 'Fast Viral Pacing', hint: 'Punchy transitions with tight <=17 CPS lines' },
  { id: 'Real-Life Proof Slot', hint: 'Marks where verified stats or witness clips belong' },
];

const VERTICAL_CONFIG: Record<
  ProductionVertical,
  {
    label: string;
    simpleHelper: string;
    icon: React.ComponentType<{ className?: string }>;
    defaultTitle: string;
    defaultGenre: string;
    defaultFormat: string;
    defaultTone: string;
    genres: string[];
    formats: string[];
    tones: string[];
    teamLead: string;
    sparks: { label: string; title: string; spark: string }[];
    guardrailSummary: string;
  }
> = {
  movie: {
    label: 'Movie Script Kitchen',
    simpleHelper: 'Action, drama, folklore, comedy, and cinematic stories.',
    icon: Film,
    defaultTitle: 'Eclipse Over Carter Bridge',
    defaultGenre: 'Action Thriller',
    defaultFormat: 'Feature Film',
    defaultTone: 'Cinematic High-Stakes Suspense',
    genres: [
      'Action Thriller',
      'African Folktales',
      'Family Drama',
      'Comedy',
      'Crime Mystery',
      'Sci-Fi',
      'Historical Epic',
      'Romance',
      'Faith-Based',
      'Musical',
    ],
    formats: ['Short Film', 'Feature Film', 'Mini-Series Pilot', 'Episodic Series', 'Anthology'],
    tones: [
      'Cinematic High-Stakes Suspense',
      'Warm Family Storytelling',
      'Mythic Folklore Grandeur',
      'Playful Comedy Energy',
    ],
    teamLead: 'Screenwriter Agent + Research & Fact-Check Agent',
    sparks: [
      {
        label: 'Midnight Bridge Rescue',
        title: 'Eclipse Over Carter Bridge',
        spark: 'A young bridge engineer spots a blinking warning sensor thirty minutes before an armoured train crosses in thick fog.',
      },
      {
        label: 'Hidden Royal Plaque',
        title: 'The Bronze Caster’s Daughter',
        spark: 'A clever apprentice discovers a secret carved message hidden inside a palace bronze shield just before the festival.',
      },
    ],
    guardrailSummary: 'Keeps permanent cast identity sheets (100+ cast scale target), costume continuity, and multilingual subtitles.',
  },
  documentary: {
    label: 'Documentary Script Kitchen',
    simpleHelper: 'True stories backed by verified proof, facts, and real people.',
    icon: Video,
    defaultTitle: 'Who Owns the Submarine Cable?',
    defaultGenre: 'Technology / Business',
    defaultFormat: 'Investigative Feature',
    defaultTone: 'Clear Evidence-Backed Explainer',
    genres: [
      'Technology / Business',
      'Finance & Everyday Life',
      'History & Society',
      'Science & Nature',
      'Biography',
      'Health',
      'Sports Investigation',
    ],
    formats: ['Investigative Feature', 'YouTube Mini-Doc', 'Biographical Profile', 'Doc Series'],
    tones: [
      'Clear Evidence-Backed Explainer',
      'Investigative Deep Dive',
      'Warm Human Observational',
    ],
    teamLead: 'Screenwriter Agent + Research & Fact-Check Agent',
    sparks: [
      {
        label: 'How Undersea Cables Work',
        title: 'Who Owns the Submarine Cable?',
        spark: 'Follow four coastal engineers who keep mobile banking and video calls running when deep-ocean fiber cables break.',
      },
      {
        label: 'Solar Ice Cold Rooms',
        title: 'Solar Ice Along the Savannah',
        spark: 'Show how solar-powered cold hubs keep market tomatoes fresh five times longer using real metered farmer data.',
      },
    ],
    guardrailSummary: 'Zero-Fabrication Rule: never invents quotes or fake data; stamps [VERIFY PRIMARY SOURCE] and reenactment labels clearly.',
  },
  cartoon: {
    label: 'Cartoon Script Kitchen',
    simpleHelper: 'Fun animated adventures with locked characters and kid-safe rules.',
    icon: Tv,
    defaultTitle: 'Kofi & The Clockwork Talking Drum',
    defaultGenre: '2D African Folklore / Adventure',
    defaultFormat: 'Animated Series Episode',
    defaultTone: 'Playful Musical Adventure',
    genres: [
      '2D African Folklore / Adventure',
      '3D Family Comedy',
      "Children's Educational",
      'Superhero',
      'Musical Series',
      'Bedtime Cozy Tale',
    ],
    formats: ['Animated Short (60s–3m)', 'Animated Episode (11m)', 'Half-Hour Special', 'Animated Movie'],
    tones: [
      'Playful Musical Adventure',
      'Silly Visual Slapstick',
      'Gentle Curious Storytelling',
    ],
    teamLead: 'Screenwriter Agent + Character Director Agent',
    sparks: [
      {
        label: 'Bouncing Talking Drum',
        title: 'Kofi & The Clockwork Talking Drum',
        spark: 'A tiny wooden drum sprouts springs and bounces through the village market, making baskets dance before the parade.',
      },
      {
        label: 'Cloud-Catching Kite',
        title: 'Zara’s Cloud-Catching Kite',
        spark: 'Two curious kids fly a bright patchwork kite to bring a lost fluffy raincloud back home to their garden.',
      },
    ],
    guardrailSummary: 'Locks canonical character look across episodes and enforces KN-002 strict child-safe ad exclusions.',
  },
  'real-estate': {
    label: 'Real Estate Doc Kitchen',
    simpleHelper: 'Property tours, neighborhood guides, and honest visual comparisons.',
    icon: Building2,
    defaultTitle: 'Eko Waterfront Corridor Report 2027',
    defaultGenre: 'Urban Infrastructure & Yields',
    defaultFormat: 'YouTube Corridor Doc',
    defaultTone: 'Crystal-Clear Ground Report',
    genres: [
      'Urban Infrastructure & Yields',
      'Residential Showcase',
      'Commercial Development',
      'Construction Progress',
      'Smart Cooling Architecture',
    ],
    formats: ['60s Property Walkthrough', 'YouTube Corridor Doc', 'Developer Dossier', 'Multi-Site Series'],
    tones: [
      'Crystal-Clear Ground Report',
      'Architectural Design Tour',
      'Buyer & Investor Reality Check',
    ],
    teamLead: 'Screenwriter Agent + Rights Review Agent',
    sparks: [
      {
        label: 'Train-to-Home Walk Test',
        title: 'Eko Waterfront Corridor Report 2027',
        spark: 'Time the real walk from new rail stations to three waterfront neighborhoods while separating real buildings from proposed 3D renders.',
      },
      {
        label: 'Cool Breezy Houses',
        title: 'Passive Cooling in Tropical Villas',
        spark: 'Show how clever high windows keep seaside homes cool naturally and compare audited electricity bills.',
      },
    ],
    guardrailSummary: 'Checks commercial map/drone licences, marks unbuilt 3D concepts [PROPOSED RENDER], and demands dated yield numbers.',
  },
  faceless: {
    label: 'Faceless Content Kitchen',
    simpleHelper: 'High-retention faceless explainers, YouTube Shorts, Reels & TikToks.',
    icon: Layers,
    defaultTitle: 'How Subsea Data Cables Shape West African FinTech',
    defaultGenre: 'Tech & FinTech Explainers',
    defaultFormat: 'Native Multi-Platform Bundle (16:9 + 9:16)',
    defaultTone: 'Crisp Curiosity-Driven Narrator',
    genres: [
      'Tech & FinTech Explainers',
      'African History & Origins',
      'Macro Economics & Trade',
      'Science & Space',
      'Real Estate & Urban Growth',
      'Creator Case Studies',
    ],
    formats: [
      'Native Multi-Platform Bundle (16:9 + 9:16)',
      'YouTube Long-Form Explainer (8–15m)',
      'YouTube Shorts / TikTok / Reels (45–60s)',
      'Weekly Channel Pillar Episode',
    ],
    tones: [
      'Crisp Curiosity-Driven Narrator',
      'Fast High-Retention Storyteller',
      'Investigative Documentary Voice',
    ],
    teamLead: 'Screenwriter Agent + Channel Operations Agent',
    sparks: [
      {
        label: 'Subsea FinTech Backbone',
        title: 'How Subsea Data Cables Shape West African FinTech',
        spark: 'Break down in crisp visual beats how undersea fiber corridors power instant mobile payments using verified telecom reports.',
      },
      {
        label: '60s Solar Micro-Grid Secret',
        title: 'Why Market Cold Hubs Run on Sunlight',
        spark: 'Turn verified market-loss data into a fast 60-second visual explainer showing how off-grid cooling saves daily harvests.',
      },
    ],
    guardrailSummary: 'Builds native 16:9 & 9:16 scripts (never blind-cropped), cites primary research, and prepares final-audio captions.',
  },
};

const CHAIN_OF_COMMAND = [
  {
    step: '01',
    who: 'You (Owner / Boss)',
    role: 'In Final Charge',
    detail: 'Pick story type, short/long length, flavours & approve viral edits or costing. Nothing spends budget without your click.',
  },
  {
    step: '02',
    who: 'Screenwriter & Research Agents',
    role: 'Cooks & Verifies',
    detail: 'Writes hooks, scenes, AI video prompts & voice cues while checking cultural accuracy, facts, and character sheets.',
  },
  {
    step: '03',
    who: 'Story Editor & Cost Agents',
    role: 'Tests & Saves Money',
    detail: 'Tests if the story will hold viewers, suggests improvements to fine-tune, and calculates exact cost + how to reduce spend.',
  },
  {
    step: '04',
    who: 'Creative Director Agent',
    role: 'Takes Over After Approval',
    detail: 'Once you approve script + budget, the Director takes over and launches Storyboard, Voiceover & Editing queues automatically.',
  },
];

function formatDurationHuman(seconds: number): string {
  if (seconds < 90) return `${seconds}s Short`;
  const mins = Math.round(seconds / 60);
  if (mins === 1) return '1 min';
  return `${mins} min`;
}

/** The workspace lists this screen reads; its loader fetches exactly these (GET /api/collections). */
export const SCRIPT_ENGINE_LISTS = ['aiProviders', 'projects', 'scriptPackages'] as const;

export function ScriptProductionEngine({
  workspace,
  initialVertical = 'movie',
  seedTopic = null,
  onOpenProject,
  onNavigate,
  onSuggestIdeas,
  onGenerateScript,
  onEvaluateScript,
  onFineTuneScript,
  onEstimateCost,
  onToggleCostSaving,
  onDirectorTakeover,
  onAddWrittenScript,
  onAppendScene,
}: {
  /** Only the lists named in SCRIPT_ENGINE_LISTS plus geminiServerConfigured. */
  workspace: Pick<WorkspaceSnapshot, (typeof SCRIPT_ENGINE_LISTS)[number] | 'geminiServerConfigured'>;
  initialVertical?: ProductionVertical;
  seedTopic?: FacelessTopicItem | null;
  onOpenProject: (projectId: string) => void;
  onNavigate: (screen: ScreenId) => void;
  onSuggestIdeas: (payload: {
    vertical: ProductionVertical;
    genreOrStyle: string;
    lengthCategory: ScriptLengthCategory;
    durationSeconds: number;
  }) => Promise<{ title: string; spark: string; hook: string; suggestedFlavours: string[] }[]>;
  onGenerateScript: (payload: {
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
    sparkPrompt: string;
    leadAgentTeam: string;
    providerId: AiScriptProviderId;
  }) => Promise<void>;
  onEvaluateScript: (scriptId: string) => Promise<void>;
  onFineTuneScript: (
    scriptId: string,
    payload: { acceptedSuggestionIds: string[]; customNote: string; approveAsIs: boolean }
  ) => Promise<void>;
  onEstimateCost: (scriptId: string) => Promise<void>;
  onToggleCostSaving: (scriptId: string, savingId: string) => Promise<void>;
  onDirectorTakeover: (scriptId: string) => Promise<void>;
  onAddWrittenScript: (projectId: string, text: string, scriptId?: string) => Promise<boolean>;
  onAppendScene: (payload: {
    projectId: string;
    sceneHeading: string;
    speakerOrCharacter: string;
    dialogueOrNarration: string;
    visualOrDirectionCue: string;
    videoGenerationPrompt: string;
    contextTag: 'dialogue' | 'narration' | 'evidence_quote';
  }) => Promise<void>;
}) {
  const [vertical, setVertical] = useState<ProductionVertical>(initialVertical);
  const cfg = VERTICAL_CONFIG[vertical];

  const prodProjects = workspace.projects.filter((p) => p.division === 'production');
  const matchingProjects = prodProjects.filter((p) => p.vertical === vertical);
  const targetOptions = matchingProjects.length > 0 ? matchingProjects : prodProjects;

  const [projectId, setProjectId] = useState<string>(targetOptions[0]?.id ?? prodProjects[0]?.id ?? '');
  const [lengthCategory, setLengthCategory] = useState<ScriptLengthCategory>('short');
  const [durationSeconds, setDurationSeconds] = useState<number>(60);
  const [selectedFlavours, setSelectedFlavours] = useState<string[]>([
    'Kid-Friendly Simple Words',
    'Big Cliffhanger Opening',
  ]);
  const [providerId, setProviderId] = useState<AiScriptProviderId>(
    workspace.geminiServerConfigured ? 'gemini' : 'demo'
  );

  const [title, setTitle] = useState(cfg.defaultTitle);
  const [genreOrStyle, setGenreOrStyle] = useState(cfg.defaultGenre);
  const [format, setFormat] = useState(cfg.defaultFormat);
  const [tone, setTone] = useState(cfg.defaultTone);
  const [leadAgentTeam, setLeadAgentTeam] = useState(cfg.teamLead);
  const [sparkPrompt, setSparkPrompt] = useState(cfg.sparks[0].spark);

  const [aiSuggestions, setAiSuggestions] = useState<
    { title: string; spark: string; hook: string; suggestedFlavours: string[] }[]
  >([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(false);

  const [generating, setGenerating] = useState(false);
  const [evaluatingViral, setEvaluatingViral] = useState(false);
  const [fineTuning, setFineTuning] = useState(false);
  const [estimatingCost, setEstimatingCost] = useState(false);
  const [handingOver, setHandingOver] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copyError, setCopyError] = useState('');

  const [outputTab, setOutputTab] = useState<OutputRoomTab>('script');
  const [selectedSuggestionIds, setSelectedSuggestionIds] = useState<string[]>([]);
  const [customFineTuneNote, setCustomFineTuneNote] = useState('');
  const [showFineOptions, setShowFineOptions] = useState(false);

  // Manual scene composer
  const [manualHeading, setManualHeading] = useState('SC 04 · INT. CONTROL ROOM - DAY');
  const [manualSpeaker, setManualSpeaker] = useState('Hero / Narrator');
  const [manualCue, setManualCue] = useState('Bright warm key light, crisp close-up reaction.');
  const [manualVideoPrompt, setManualVideoPrompt] = useState('');
  const [manualLine, setManualLine] = useState('');
  const [manualTag, setManualTag] = useState<'dialogue' | 'narration' | 'evidence_quote'>('dialogue');
  const [savingScene, setSavingScene] = useState(false);

  useEffect(() => {
    setVertical(initialVertical);
  }, [initialVertical]);

  useEffect(() => {
    const nextCfg = VERTICAL_CONFIG[vertical];
    if (seedTopic && vertical === 'faceless') {
      setTitle(seedTopic.title);
      setSparkPrompt(
        `Create a native faceless explainer package for "${seedTopic.title}" grounded in ${seedTopic.sourceEvidenceRef} (Target formats: ${seedTopic.nativeFormats.join(', ')}).`
      );
      setSelectedFlavours(['Big Cliffhanger Opening', 'Fast Viral Pacing', 'Real-Life Proof Slot']);
      setProjectId(seedTopic.projectId || 'proj-faceless-01');
      setOutputTab('script');
      setShowFineOptions(false);
    } else {
      setTitle(nextCfg.defaultTitle);
      setSparkPrompt(nextCfg.sparks[0].spark);
      const matches = prodProjects.filter((p) => p.vertical === vertical);
      if (matches.length > 0) {
        setProjectId(matches[0].id);
      }
    }
    setGenreOrStyle(nextCfg.defaultGenre);
    setFormat(nextCfg.defaultFormat);
    setTone(nextCfg.defaultTone);
    setLeadAgentTeam(nextCfg.teamLead);
    setAiSuggestions([]);
  }, [vertical, seedTopic]);

  const verticalPackages: ScriptPackage[] = workspace.scriptPackages.filter(
    (sp) => sp.vertical === vertical
  );
  const displayPackages =
    verticalPackages.length > 0 ? verticalPackages : workspace.scriptPackages;

  const [selectedPackageId, setSelectedPackageId] = useState<string>(
    displayPackages[0]?.id ?? ''
  );

  const activePackage =
    displayPackages.find((p) => p.id === selectedPackageId) ?? displayPackages[0];

  // Keep suggestion checkboxes seeded whenever active package changes
  useEffect(() => {
    if (activePackage?.viralCheck?.suggestions) {
      setSelectedSuggestionIds(
        activePackage.viralCheck.suggestions.map((s) => s.id)
      );
    }
  }, [activePackage?.id]);

  const activeTier = LENGTH_TIERS.find((t) => t.id === lengthCategory) ?? LENGTH_TIERS[0];
  const targetLengthLabel = `${formatDurationHuman(durationSeconds)} · ${activeTier.title}`;
  const estimatedWordCount = Math.max(45, Math.round((durationSeconds / 60) * 140));
  const estimatedScenesCount =
    lengthCategory === 'short' ? 2 : lengthCategory === 'medium' ? 4 : 6;

  const toggleFlavour = (id: string) => {
    setSelectedFlavours((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleLoadFreshIdeas = async () => {
    setLoadingSuggestions(true);
    try {
      const list = await onSuggestIdeas({
        vertical,
        genreOrStyle,
        lengthCategory,
        durationSeconds,
      });
      setAiSuggestions(list);
    } finally {
      setLoadingSuggestions(false);
    }
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setGenerating(true);
    try {
      await onGenerateScript({
        projectId,
        vertical,
        title,
        genreOrStyle,
        format,
        tone,
        targetLength: targetLengthLabel,
        lengthCategory,
        durationSeconds,
        flavoursApplied: selectedFlavours,
        sparkPrompt,
        leadAgentTeam,
        providerId,
      });
      // Automatically jump to newly cooked top package & Viral Check next!
      setSelectedPackageId('');
      setOutputTab('script');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Script generation failed.');
    } finally {
      setGenerating(false);
    }
  };

  const handleAddWritten = async (targetId: string, text: string, scriptId?: string) => {
    const added = await onAddWrittenScript(targetId, text, scriptId);
    if (added) {
      setSelectedPackageId(scriptId ?? ''); // the newest script comes first
      setOutputTab('script');
    }
    return added;
  };

  const handleRunViralTest = async () => {
    if (!activePackage) return;
    setEvaluatingViral(true);
    try {
      await onEvaluateScript(activePackage.id);
      setOutputTab('viral');
    } finally {
      setEvaluatingViral(false);
    }
  };

  const handleApproveAndFineTune = async (approveAsIs: boolean) => {
    if (!activePackage) return;
    setFineTuning(true);
    try {
      await onFineTuneScript(activePackage.id, {
        acceptedSuggestionIds: selectedSuggestionIds,
        customNote: customFineTuneNote,
        approveAsIs,
      });
      setCustomFineTuneNote('');
      setOutputTab('costing');
    } finally {
      setFineTuning(false);
    }
  };

  const handleRefreshCost = async () => {
    if (!activePackage) return;
    setEstimatingCost(true);
    try {
      await onEstimateCost(activePackage.id);
      setOutputTab('costing');
    } finally {
      setEstimatingCost(false);
    }
  };

  const handleTriggerTakeover = async () => {
    if (!activePackage) return;
    setHandingOver(true);
    try {
      await onDirectorTakeover(activePackage.id);
      setOutputTab('director');
    } finally {
      setHandingOver(false);
    }
  };

  const handleCopyPrompt = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      setCopyError('Could not copy. Select the prompt and copy it by hand.');
      return;
    }
    setCopyError('');
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
  };

  const handleAddScene = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualLine.trim() || !projectId) return;
    setSavingScene(true);
    try {
      await onAppendScene({
        projectId,
        sceneHeading: manualHeading,
        speakerOrCharacter: manualSpeaker,
        dialogueOrNarration: manualLine,
        visualOrDirectionCue: manualCue,
        videoGenerationPrompt: manualVideoPrompt,
        contextTag: manualTag,
      });
      setManualLine('');
      setManualVideoPrompt('');
    } finally {
      setSavingScene(false);
    }
  };

  const aiProviders = useMemo(
    () =>
      workspace.aiProviders?.length
        ? workspace.aiProviders
        : [
            {
              id: 'demo' as AiScriptProviderId,
              name: 'AIPOS Story Kitchen (Offline Demo)',
              model: 'demo-story-engine',
              configuredOnServer: true,
              envVarHint: 'Always Ready',
              strengthNote: 'Instant zero-cost story ideas, viral checks, and costing.',
            },
            {
              id: 'gemini' as AiScriptProviderId,
              name: 'Google Gemini',
              model: 'gemini-4-hydrogen',
              configuredOnServer: workspace.geminiServerConfigured,
              envVarHint: 'GEMINI_API_KEY',
              strengthNote: 'Structured multi-scene generation.',
            },
          ],
    [workspace.aiProviders, workspace.geminiServerConfigured]
  );

  return (
    <div className="space-y-6">
      <PageHeader
        title="Script Kitchen & Story Intelligence Engine"
        subtitle="Where every movie, documentary, cartoon & real estate story is invented, spiced, viral-tested, costed, and handed over to the Director."
        maturity="Implemented (Demo)"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <motion.button
              whileHover={{ y: -1 }}
              whileTap={{ scale: 0.97 }}
              type="button"
              onClick={() => onNavigate('provider-registry')}
              className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-200 dark:hover:bg-[#222222]"
            >
              <Cpu className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
              <span>AI Model Connections</span>
            </motion.button>
            {projectId && (
              <motion.button
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.97 }}
                type="button"
                onClick={() => onOpenProject(projectId)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <span>Open Project Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </motion.button>
            )}
          </div>
        }
      />

      {/* Who Is In Charge + What Happens Next */}
      <SectionCard
        delay={0.02}
        title="Who Is In Charge & What Happens After Scripting"
        meta="You stay the boss at every gate — the Director only takes over once you approve the fine-tuned script and cost estimate"
      >
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4 text-xs">
          {CHAIN_OF_COMMAND.map((item, idx) => (
            <motion.div
              key={item.step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: idx * 0.05, ease: STUDIO_EASE }}
              whileHover={{ y: -3 }}
              className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 transition-shadow hover:shadow-md dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50"
            >
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-bold text-amber-700 dark:text-amber-400">
                  STEP {item.step}
                </span>
                <span className="font-mono text-[11px] font-medium text-blue-700 dark:text-blue-400">
                  {item.role}
                </span>
              </div>
              <div className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                {item.who}
              </div>
              <p className="mt-1 text-[11px] leading-relaxed text-[#52525B] dark:text-[#A1A1AA]">
                {item.detail}
              </p>
            </motion.div>
          ))}
        </div>
      </SectionCard>

      {/* Step 1: Big Friendly Story Type Switcher */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        {(['movie', 'documentary', 'cartoon', 'real-estate', 'faceless'] as ProductionVertical[]).map(
          (v, idx) => {
            const meta = VERTICAL_CONFIG[v];
            const Icon = meta.icon;
            const active = vertical === v;
            return (
              <TiltCard3D
                key={v}
                delay={idx * 0.04}
                className={`p-0 transition-all ${
                  active ? 'ring-2 ring-blue-600 shadow-lg dark:ring-blue-500' : ''
                }`}
              >
                <motion.button
                  whileTap={{ scale: 0.98 }}
                  type="button"
                  onClick={() => setVertical(v)}
                  className="flex h-full w-full items-start gap-3 rounded-lg p-4 text-left"
                >
                  <motion.div
                    animate={active ? { rotate: [0, -6, 6, 0], scale: 1.06 } : { scale: 1 }}
                    transition={{ duration: 0.35 }}
                    className={`rounded-md p-2.5 ${
                      active
                        ? 'bg-blue-700 text-white dark:bg-blue-600'
                        : 'bg-[#F7F7F8] text-blue-700 dark:bg-[#1A1A1A] dark:text-blue-400'
                    }`}
                  >
                    <Icon className="h-5 w-5" />
                  </motion.div>
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {meta.label}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                      {meta.simpleHelper}
                    </p>
                  </div>
                </motion.button>
              </TiltCard3D>
            );
          }
        )}
      </div>

      {/* Main Split Studio: Left = 5-Year-Old-Easy Kitchen Builder | Right = Animated Output, Viral Fine-Tune, Costing & Director Handover */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* LEFT COLUMN: Easy Step-by-Step Story Kitchen */}
        <SectionCard
          delay={0.08}
          className="xl:col-span-5"
          title={`Easy Story Kitchen · ${cfg.label}`}
          meta={cfg.guardrailSummary}
        >
          <form onSubmit={handleGenerate} className="space-y-4 text-xs">
            {/* Step A: Pick Short / Medium / Long & Exact Duration */}
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  <Clock className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                  <span>1. Pick Length & Exact Duration</span>
                </span>
                <span className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                  {formatDurationHuman(durationSeconds)} · ~{estimatedWordCount} words · ~{estimatedScenesCount} scenes
                </span>
              </div>

              <div className="mt-2.5 grid grid-cols-3 gap-1.5 rounded-md bg-slate-200/70 p-1 dark:bg-[#0A0A0A]">
                {LENGTH_TIERS.map((tier) => {
                  const active = lengthCategory === tier.id;
                  return (
                    <button
                      key={tier.id}
                      type="button"
                      onClick={() => {
                        setLengthCategory(tier.id);
                        setDurationSeconds(tier.defaultSeconds);
                      }}
                      className={`relative rounded px-2 py-2 text-center transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[#52525B] hover:text-[#0A0A0A] dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="length-tier-bg"
                          transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                          className="absolute inset-0 rounded bg-blue-700 dark:bg-blue-600"
                        />
                      )}
                      <div className="relative z-10 font-semibold">{tier.title}</div>
                      <div className="relative z-10 font-mono text-[10px] opacity-85">{tier.rangeLabel}</div>
                    </button>
                  );
                })}
              </div>

              <p className="mt-2 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                Best for: <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{activeTier.bestFor}</span>
              </p>

              {/* Quick Duration Chips */}
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {activeTier.presets.map((preset) => {
                  const active = durationSeconds === preset.seconds;
                  return (
                    <motion.button
                      key={preset.label}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      onClick={() => setDurationSeconds(preset.seconds)}
                      className={`rounded border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        active
                          ? 'border-amber-600 bg-amber-600 text-white'
                          : 'border-[#E4E4E7] bg-white text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200'
                      }`}
                    >
                      {preset.label}
                    </motion.button>
                  );
                })}
              </div>

              {/* Smooth Duration Slider */}
              <div className="mt-3">
                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>Custom Duration Slider</span>
                  <span className="font-mono font-semibold text-[#0A0A0A] dark:text-slate-200">
                    {durationSeconds < 90 ? `${durationSeconds} sec` : `${Math.round(durationSeconds / 60)} min`}
                  </span>
                </div>
                <input
                  type="range"
                  aria-label="Script duration"
                  min={lengthCategory === 'short' ? 15 : lengthCategory === 'medium' ? 180 : 1800}
                  max={lengthCategory === 'short' ? 90 : lengthCategory === 'medium' ? 1500 : 7200}
                  step={lengthCategory === 'short' ? 5 : lengthCategory === 'medium' ? 60 : 300}
                  value={durationSeconds}
                  onChange={(e) => setDurationSeconds(Number(e.target.value))}
                  className="mt-1.5 w-full accent-blue-600"
                />
              </div>
            </div>

            {/* Step B: 1-Tap AI Story Idea Suggestions */}
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  <Lightbulb className="h-3.5 w-3.5 text-amber-500" />
                  <span>2. Need Ideas? Tap for Instant Suggestions</span>
                </span>
                <motion.button
                  whileHover={{ scale: 1.03 }}
                  whileTap={{ scale: 0.96 }}
                  type="button"
                  onClick={handleLoadFreshIdeas}
                  disabled={loadingSuggestions}
                  className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  <Wand2 className="h-3 w-3" />
                  <span>{loadingSuggestions ? 'Thinking…' : 'Give Me 4 Story Ideas'}</span>
                </motion.button>
              </div>

              <div className="mt-2 flex flex-wrap gap-1.5">
                {cfg.sparks.map((sp) => (
                  <motion.button
                    key={sp.label}
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={() => {
                      setTitle(sp.title);
                      setSparkPrompt(sp.spark);
                    }}
                    className="rounded border border-[#E4E4E7] bg-white px-2.5 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-blue-400"
                  >
                    Quick Idea: {sp.label}
                  </motion.button>
                ))}
              </div>

              <AnimatePresence>
                {aiSuggestions.length > 0 && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 grid grid-cols-1 gap-2 overflow-hidden"
                  >
                    {aiSuggestions.map((sug, idx) => (
                      <motion.button
                        key={sug.title}
                        initial={{ opacity: 0, x: -10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: idx * 0.05 }}
                        whileHover={{ x: 3 }}
                        type="button"
                        onClick={() => {
                          setTitle(sug.title);
                          setSparkPrompt(sug.spark);
                          if (sug.suggestedFlavours.length) {
                            setSelectedFlavours(sug.suggestedFlavours);
                          }
                        }}
                        className="rounded-md border border-amber-300/70 bg-white p-2.5 text-left transition-colors hover:border-blue-500 dark:border-amber-700/50 dark:bg-[#111111]"
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            {sug.title}
                          </span>
                          <span className="font-mono text-[10px] text-blue-700 dark:text-blue-400">
                            Click to Use
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-slate-300">
                          {sug.spark}
                        </p>
                        <p className="mt-1 font-mono text-[10px] text-amber-700 dark:text-amber-400">
                          {sug.hook}
                        </p>
                      </motion.button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* Step C: Story Flavours / Spices */}
            <div>
              <label className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-slate-200">
                <Flame className="h-3.5 w-3.5 text-amber-500" />
                <span>3. Spice Up Your Story (Tap Any Flavours)</span>
              </label>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {STORY_FLAVOURS.map((flv) => {
                  const active = selectedFlavours.includes(flv.id);
                  return (
                    <motion.button
                      key={flv.id}
                      whileHover={{ scale: 1.03 }}
                      whileTap={{ scale: 0.94 }}
                      type="button"
                      title={flv.hint}
                      onClick={() => toggleFlavour(flv.id)}
                      className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                        active
                          ? 'border-blue-700 bg-blue-700 text-white dark:border-blue-500 dark:bg-blue-600'
                          : 'border-[#E4E4E7] bg-white text-[#52525B] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-300'
                      }`}
                    >
                      {active && <Check className="h-3 w-3" />}
                      <span>{flv.id}</span>
                    </motion.button>
                  );
                })}
              </div>
            </div>

            {/* Step D: Core Story Title & Simple Idea (Always Visible) */}
            <div>
              <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                4. Story Title (In Simple Words)
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
              />
            </div>

            <div>
              <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                5. Tell Us Your Idea (Even 1 Simple Sentence Works!)
              </label>
              <textarea
                rows={3}
                value={sparkPrompt}
                onChange={(e) => setSparkPrompt(e.target.value)}
                required
                placeholder="Type what happens in your story, documentary, cartoon, or building tour..."
                className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
              />
            </div>

            {/* Step E: Progressive Disclosure for Format, Folder, Mood & AI Engine */}
            <div className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-3.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    Auto Settings & AI Engine
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                    {genreOrStyle} · {format} · AI:{' '}
                    {aiProviders.find((p) => p.id === providerId)?.name ?? 'Story Kitchen'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFineOptions((prev) => !prev)}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-[11px] font-medium text-blue-700 hover:bg-slate-50 whitespace-nowrap dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-blue-400"
                >
                  {showFineOptions ? (
                    <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{showFineOptions ? 'Hide Format & AI Options' : 'Customize Format & AI Engine'}</span>
                </button>
              </div>

              <AnimatePresence>
                {showFineOptions && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="mt-3 space-y-3 overflow-hidden border-t border-[#E4E4E7] pt-3 dark:border-[#2A2A2A]"
                  >
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Target Project Folder
                        </label>
                        <select
                          value={projectId}
                          onChange={(e) => setProjectId(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                        >
                          {targetOptions.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.code} — {p.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Story Genre / Theme
                        </label>
                        <select
                          value={genreOrStyle}
                          onChange={(e) => setGenreOrStyle(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                        >
                          {cfg.genres.map((g) => (
                            <option key={g} value={g}>
                              {g}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Format</label>
                        <select
                          value={format}
                          onChange={(e) => setFormat(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                        >
                          {cfg.formats.map((f) => (
                            <option key={f} value={f}>
                              {f}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Mood & Voice</label>
                        <select
                          value={tone}
                          onChange={(e) => setTone(e.target.value)}
                          className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-2.5 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                        >
                          {cfg.tones.map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                        Script Direction & Research Lead Team
                      </label>
                      <input
                        type="text"
                        value={leadAgentTeam}
                        onChange={(e) => setLeadAgentTeam(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                      />
                    </div>

                    <div className="space-y-2 pt-1">
                      <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-slate-200">
                        <Cpu className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                        <span>Choose AI Engine (OpenAI · Gemini · Claude · Custom)</span>
                      </div>
                      <div className="space-y-1.5">
                        {aiProviders.map((prov) => {
                          const selected = providerId === prov.id;
                          return (
                            <motion.button
                              key={prov.id}
                              whileTap={{ scale: 0.985 }}
                              type="button"
                              onClick={() => setProviderId(prov.id)}
                              className={`flex w-full items-center justify-between rounded-md border px-3 py-2 text-left transition-colors ${
                                selected
                                  ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                                  : 'border-[#E4E4E7] bg-white hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111]'
                              }`}
                            >
                              <div className="min-w-0 pr-2">
                                <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                                  {prov.name}
                                </div>
                                <div className="truncate text-[10px] text-[#52525B] dark:text-[#A1A1AA]">
                                  {prov.model} · {prov.strengthNote}
                                </div>
                              </div>
                              <StatusText
                                tone={prov.configuredOnServer ? 'green' : 'amber'}
                                label={prov.configuredOnServer ? 'Ready' : `Server Env: ${prov.envVarHint}`}
                              />
                            </motion.button>
                          );
                        })}
                      </div>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400">
                        External AI APIs connect strictly through server-side Secrets/environment variables (never exposed in browser).
                      </p>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {errorMsg && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                className="rounded border border-rose-200 bg-rose-50 px-3 py-2 text-rose-700 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-300"
              >
                {errorMsg}
              </motion.div>
            )}

            <motion.button
              whileHover={{ scale: 1.01, y: -1 }}
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={generating}
              className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-blue-700 px-4 py-3 text-xs font-semibold text-white shadow-md hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Sparkles className="h-4 w-4" />
              <span>
                {generating
                  ? 'Cooking Script, Viral Score & Costing…'
                  : 'Cook Full Script, Hooks, Viral Test & Costing!'}
              </span>
            </motion.button>
          </form>
        </SectionCard>

        {/* RIGHT COLUMN: Multi-Tab Animated Script Room (Script + Viral Fine-Tune + Costing Savings + Director Takeover) */}
        <SectionCard
          delay={0.12}
          className="xl:col-span-7"
          title="Script Room · Viral Fine-Tuner · Costing · Director Handover"
          meta="Cook -> Viral Stress-Test & Fine-Tune -> Check Cost & Reduce Spend -> Approve for Director Takeover"
          action={
            <select
              aria-label="Select cooked script package"
              value={activePackage?.id ?? ''}
              onChange={(e) => setSelectedPackageId(e.target.value)}
              className="max-w-xs rounded-md border border-[#E4E4E7] bg-white px-2.5 py-1.5 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            >
              {displayPackages.map((sp) => (
                <option key={sp.id} value={sp.id}>
                  [{sp.vertical.toUpperCase()}] {sp.title} ({sp.version})
                </option>
              ))}
            </select>
          }
        >
          {!activePackage ? (
            <div className="py-12 text-center text-xs text-slate-500">
              Cook your first script on the left to inspect scenes, run the viral test, see cost estimates, and hand off to the Director.
            </div>
          ) : (
            <div className="space-y-5 text-xs">
              {/* Top Package Summary Strip */}
              <motion.div
                key={activePackage.id + activePackage.version}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.2, ease: STUDIO_EASE }}
                className="rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="font-mono text-[11px] text-amber-700 dark:text-amber-400">
                      {activePackage.projectTitle} · {activePackage.genreOrStyle} · {activePackage.targetLength}
                    </div>
                    <h3 className="mt-1 text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                      {activePackage.title}
                    </h3>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusText
                      tone={activePackage.directorTakeover?.takenOver ? 'green' : 'blue'}
                      label={
                        activePackage.directorTakeover?.takenOver
                          ? 'Director In Charge'
                          : `${activePackage.version} · ${activePackage.providerLabel}`
                      }
                    />
                  </div>
                </div>

                {/* Live 4-KPI Pipeline Pulse Row */}
                <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <div className="rounded border border-[#E4E4E7] bg-white p-2.5 dark:border-[#2A2A2A] dark:bg-[#111111]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Viral Readiness</div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-[#0A0A0A] dark:text-white">
                      {activePackage.viralCheck?.overallReadinessScore ?? 0}/100
                    </div>
                  </div>
                  <div className="rounded border border-[#E4E4E7] bg-white p-2.5 dark:border-[#2A2A2A] dark:bg-[#111111]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Script Approval</div>
                    <div className="mt-0.5 font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                      {activePackage.viralCheck?.approvalStatus?.replace(/_/g, ' ') || 'pending'}
                    </div>
                  </div>
                  <div className="rounded border border-[#E4E4E7] bg-white p-2.5 dark:border-[#2A2A2A] dark:bg-[#111111]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Est. Shoot Cost</div>
                    <div className="mt-0.5 font-mono text-sm font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                      ${(activePackage.costEstimate?.finalEstimatedCostUsd ?? 0).toFixed(2)}
                    </div>
                  </div>
                  <div className="rounded border border-[#E4E4E7] bg-white p-2.5 dark:border-[#2A2A2A] dark:bg-[#111111]">
                    <div className="text-[10px] text-slate-500 dark:text-slate-400">Director Handover</div>
                    <div className="mt-0.5 font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                      {activePackage.directorTakeover?.takenOver ? 'ACTIVE' : 'Waiting Approval'}
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Animated Gliding Tabs */}
              <div className="flex flex-wrap gap-1 rounded-lg border border-[#E4E4E7] bg-[#F7F7F8] p-1 dark:border-[#2A2A2A] dark:bg-[#0A0A0A]">
                {(
                  [
                    { id: 'script', label: '01. Script & Research' },
                    { id: 'viral', label: '02. Viral Test & Fine-Tune' },
                    { id: 'costing', label: '03. Costing & Reduce Spend' },
                    { id: 'director', label: '04. Director Takes Over' },
                  ] as const
                ).map((tab) => {
                  const active = outputTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setOutputTab(tab.id)}
                      className={`relative flex-1 rounded-md px-3 py-2 text-center text-xs font-medium whitespace-nowrap transition-colors ${
                        active
                          ? 'text-white'
                          : 'text-[#52525B] hover:text-[#0A0A0A] dark:text-slate-400 dark:hover:text-white'
                      }`}
                    >
                      {active && (
                        <motion.div
                          layoutId="script-room-tab"
                          transition={{ type: 'spring', stiffness: 460, damping: 35 }}
                          className="absolute inset-0 rounded-md bg-blue-700 dark:bg-blue-600"
                        />
                      )}
                      <span className="relative z-10">{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Animated Tab Panels */}
              <AnimatePresence mode="wait">
                {outputTab === 'script' && (
                  <motion.div
                    key="tab-script"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: STUDIO_EASE }}
                    className="space-y-4"
                  >
                    <div className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A]">
                      <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                        Directed by: {activePackage.leadAgentTeam}
                      </div>
                      <p className="mt-2 text-sm font-medium text-[#0A0A0A] dark:text-slate-100">
                        “{activePackage.logline}”
                      </p>
                      <p className="mt-1.5 leading-relaxed text-[#52525B] dark:text-slate-300">
                        {activePackage.treatmentSummary}
                      </p>
                      {activePackage.flavoursApplied?.length > 0 && (
                        <div className="mt-2 font-mono text-[11px] text-amber-700 dark:text-amber-400">
                          Flavours Cooked In: {activePackage.flavoursApplied.join(' · ')}
                        </div>
                      )}
                      <div className="mt-2.5 flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                        <span>{activePackage.guardrailCompliance}</span>
                      </div>
                    </div>

                    {/* Hooks & Alternate Titles */}
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                      <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                          <span>High-Retention Opening Hooks</span>
                        </div>
                        <ul className="mt-2 space-y-1.5 text-[#52525B] dark:text-slate-300">
                          {activePackage.ideaHooks.map((hk, i) => (
                            <li key={i}>
                              <span className="font-mono text-amber-700 dark:text-amber-400">0{i + 1}.</span> {hk}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <Clapperboard className="h-3.5 w-3.5 text-blue-700 dark:text-blue-400" />
                          <span>Alternate Working Titles</span>
                        </div>
                        <ul className="mt-2 space-y-1.5 text-[#52525B] dark:text-slate-300">
                          {activePackage.alternateTitles.map((t, i) => (
                            <li key={i}>
                              <span className="font-mono text-[11px] text-slate-400">#{i + 1}</span> {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {/* Research Dossier */}
                    <div className="rounded-lg border border-blue-200/80 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/20">
                      <div className="flex items-center gap-1.5 font-semibold text-[#00268A] dark:text-blue-300">
                        <BookOpen className="h-4 w-4" />
                        <span>Smart Research Team Dossier & Brain Knowledge Applied</span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-4 md:grid-cols-2">
                        <ul className="space-y-1.5 text-[#3F3F46] dark:text-slate-300">
                          {activePackage.researchDossier.researchInsights.map((ins, i) => (
                            <li key={i}>• {ins}</li>
                          ))}
                        </ul>
                        <div className="space-y-2">
                          <ul className="space-y-1 font-mono text-[11px] text-blue-800 dark:text-blue-300">
                            {activePackage.researchDossier.brainKnowledgeApplied.map((kn, i) => (
                              <li key={i}>{kn}</li>
                            ))}
                          </ul>
                          <ul className="space-y-1 text-[11px] text-[#52525B] dark:text-slate-300">
                            {activePackage.researchDossier.verificationChecklist.map((chk, i) => (
                              <li key={i} className="flex items-start gap-1.5">
                                <CheckCircle2 className="mt-0.5 h-3 w-3 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>{chk}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>

                    {/* Beat Sheet */}
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      {activePackage.beatSheet.map((b, i) => (
                        <div
                          key={i}
                          className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                        >
                          <div className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            {b.act}
                          </div>
                          <p className="mt-1 text-[#0A0A0A] dark:text-slate-200">{b.beat}</p>
                          <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            Direction: {b.directorNote}
                          </p>
                        </div>
                      ))}
                    </div>

                    {/* Scenes + Storyboard & Voice Prompts */}
                    <div className="space-y-3">
                      {copyError && (
                        <p role="alert" className="text-xs text-rose-700 dark:text-rose-400">{copyError}</p>
                      )}
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          Formatted Script Scenes ({activePackage.scenes.length})
                        </span>
                        <motion.button
                          whileTap={{ scale: 0.96 }}
                          type="button"
                          onClick={handleRunViralTest}
                          className="inline-flex items-center gap-1.5 rounded-md bg-amber-600 px-3 py-1.5 font-semibold text-white hover:bg-amber-700"
                        >
                          <Flame className="h-3.5 w-3.5" />
                          <span>Next: Run Viral Test & Fine-Tune</span>
                        </motion.button>
                      </div>

                      {activePackage.scenes.map((sc, idx) => (
                        <motion.div
                          key={sc.id}
                          initial={{ opacity: 0, y: 8 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: idx * 0.04 }}
                          className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#0A0A0A]/60"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E4E4E7]/70 pb-2 dark:border-[#2A2A2A]">
                            <span className="font-mono font-semibold text-amber-700 dark:text-amber-400">
                              {sc.sceneHeading}
                            </span>
                            <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                              {sc.contextTag}
                            </span>
                          </div>
                          <p className="mt-2 italic text-[#52525B] dark:text-slate-300">
                            [Direction] {sc.visualOrDirectionCue}
                          </p>
                          <div className="mt-2.5 rounded border border-[#E4E4E7] bg-white p-3 dark:border-[#2A2A2A] dark:bg-[#111111]">
                            <div className="font-mono text-[11px] font-semibold text-blue-700 dark:text-blue-400">
                              {sc.speakerOrCharacter}
                            </div>
                            <p className="mt-1 text-sm text-[#0A0A0A] dark:text-[#F5F5F5]">
                              {sc.dialogueOrNarration}
                            </p>
                          </div>

                          <div className="mt-2.5 grid grid-cols-1 gap-2.5 md:grid-cols-2">
                            <div className="rounded border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60">
                              <div className="flex items-center justify-between">
                                <span className="font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                  AI Video / Storyboard Prompt
                                </span>
                                <button
                                  type="button"
                                  onClick={() => handleCopyPrompt(sc.id, sc.videoGenerationPrompt)}
                                  className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
                                >
                                  {copiedId === sc.id ? (
                                    <>
                                      <Check className="h-3 w-3" />
                                      <span>Copied</span>
                                    </>
                                  ) : (
                                    <>
                                      <Copy className="h-3 w-3" />
                                      <span>Copy Prompt</span>
                                    </>
                                  )}
                                </button>
                              </div>
                              <p className="mt-1 text-[11px] text-[#3F3F46] dark:text-slate-300">
                                {sc.videoGenerationPrompt}
                              </p>
                            </div>
                            <div className="rounded border border-[#E4E4E7] bg-[#FAFAFA] p-2.5 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/60">
                              <div className="flex items-center gap-1 font-mono text-[10px] font-semibold text-slate-500 dark:text-slate-400">
                                <Mic className="h-3 w-3" />
                                <span>Voice / TTS Direction Cue</span>
                              </div>
                              <p className="mt-1 text-[11px] text-[#3F3F46] dark:text-slate-300">
                                {sc.voiceoverDirection}
                              </p>
                            </div>
                          </div>
                          <div className="mt-2 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                            {sc.continuityOrFactNote}
                          </div>
                        </motion.div>
                      ))}
                    </div>
                  </motion.div>
                )}

                {outputTab === 'viral' && (
                  <motion.div
                    key="tab-viral"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: STUDIO_EASE }}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50/50 p-4 dark:border-amber-800/50 dark:bg-amber-950/20">
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <Flame className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                          <span>
                            Viral & Retention Engine Diagnostic:{' '}
                            <span className="font-mono text-base tabular-nums">
                              {activePackage.viralCheck.overallReadinessScore}/100
                            </span>
                          </span>
                        </div>
                        <p className="mt-1 text-[#52525B] dark:text-slate-300">
                          {activePackage.viralCheck.verdictSummary}
                        </p>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={handleRunViralTest}
                        disabled={evaluatingViral}
                        className="rounded-md bg-amber-600 px-3.5 py-2 font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
                      >
                        {evaluatingViral ? 'Running Viral Test…' : 'Re-Run Viral Check'}
                      </motion.button>
                    </div>

                    {/* 6 Animated Diagnostic Bars */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      {[
                        ['3-Second Hook Pull', activePackage.viralCheck.metrics.hookPull],
                        ['Retention & Pacing', activePackage.viralCheck.metrics.retentionPacing],
                        ['Emotional Payoff', activePackage.viralCheck.metrics.emotionalPayoff],
                        ['Share & Rewatch Factor', activePackage.viralCheck.metrics.shareability],
                        ['Duration Fit', activePackage.viralCheck.metrics.durationFit],
                        ['Vertical Guardrail Safety', activePackage.viralCheck.metrics.guardrailSafety],
                      ].map(([label, score]) => (
                        <div
                          key={String(label)}
                          className="rounded border border-[#E4E4E7] p-3 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/40"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-medium text-[#0A0A0A] dark:text-slate-200">{label}</span>
                            <span className="font-mono font-semibold tabular-nums">{score}/100</span>
                          </div>
                          <AnimatedProgressBar pct={Number(score)} className="mt-1.5" />
                        </div>
                      ))}
                    </div>

                    {/* Engine Suggestions Awaiting Approval -> Fine Tune */}
                    <div className="rounded-lg border border-blue-200 bg-blue-50/40 p-4 dark:border-blue-900/50 dark:bg-blue-950/20">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          Engine Improvement Suggestions — Your Approval Required to Fine-Tune
                        </div>
                        <StatusText
                          tone={
                            activePackage.viralCheck.approvalStatus === 'approved_finetuned' ||
                            activePackage.viralCheck.approvalStatus === 'approved_as_is'
                              ? 'green'
                              : 'amber'
                          }
                          label={activePackage.viralCheck.approvalStatus.replace(/_/g, ' ')}
                        />
                      </div>

                      <div className="mt-3 space-y-2">
                        {activePackage.viralCheck.suggestions.map((sug) => {
                          const checked = selectedSuggestionIds.includes(sug.id);
                          return (
                            <label
                              key={sug.id}
                              className="flex cursor-pointer items-start gap-2.5 rounded-md border border-[#E4E4E7] bg-white p-3 transition-colors hover:border-blue-400 dark:border-[#2A2A2A] dark:bg-[#111111]"
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() =>
                                  setSelectedSuggestionIds((prev) =>
                                    prev.includes(sug.id)
                                      ? prev.filter((id) => id !== sug.id)
                                      : [...prev, sug.id]
                                  )
                                }
                                className="mt-0.5"
                              />
                              <div className="min-w-0 flex-1">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                                    {sug.title}
                                  </span>
                                  <span className="font-mono text-[11px] text-emerald-700 dark:text-emerald-400">
                                    {sug.projectedLiftNote}
                                  </span>
                                </div>
                                <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                                  {sug.suggestion}
                                </p>
                              </div>
                            </label>
                          );
                        })}
                      </div>

                      <div className="mt-3">
                        <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">
                          Optional Fine-Tune Wish (Tell the Engine Anything Extra)
                        </label>
                        <div className="mt-1.5 flex flex-wrap gap-1.5">
                          {[
                            'Make it even simpler for kids',
                            'Punchier final twist',
                            'Faster 3-second opening',
                          ].map((wish) => (
                            <button
                              key={wish}
                              type="button"
                              onClick={() => setCustomFineTuneNote(wish)}
                              className="rounded border border-[#E4E4E7] bg-white px-2 py-1 text-[11px] text-blue-700 hover:bg-blue-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-blue-400"
                            >
                              + {wish}
                            </button>
                          ))}
                        </div>
                        <input
                          type="text"
                          value={customFineTuneNote}
                          onChange={(e) => setCustomFineTuneNote(e.target.value)}
                          placeholder="e.g., Make dialogue punchier and heighten mystery..."
                          className="mt-2 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
                        />
                      </div>

                      <div className="mt-4 flex flex-wrap gap-2">
                        <motion.button
                          whileHover={{ scale: 1.01 }}
                          whileTap={{ scale: 0.97 }}
                          type="button"
                          disabled={fineTuning}
                          onClick={() => handleApproveAndFineTune(false)}
                          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                        >
                          <Sliders className="h-3.5 w-3.5" />
                          <span>
                            {fineTuning
                              ? 'Fine-Tuning Script…'
                              : 'Approve Suggestions & Auto Fine-Tune Script'}
                          </span>
                        </motion.button>
                        <motion.button
                          whileTap={{ scale: 0.97 }}
                          type="button"
                          disabled={fineTuning}
                          onClick={() => handleApproveAndFineTune(true)}
                          className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200"
                        >
                          Approve As-Is & Skip to Costing
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {outputTab === 'costing' && (
                  <motion.div
                    key="tab-costing"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: STUDIO_EASE }}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#E4E4E7] bg-[#FAFAFA] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50">
                      <div>
                        <div className="flex items-center gap-1.5 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                          <DollarSign className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
                          <span>Costing Controller Estimate (DEMO Ledger)</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                          {activePackage.costEstimate.estimatorAgent} · Project Remaining Cap:{' '}
                          <span className="font-mono font-semibold tabular-nums">
                            ${activePackage.costEstimate.projectRemainingBudgetUsd.toFixed(2)}
                          </span>
                        </p>
                      </div>
                      <motion.button
                        whileTap={{ scale: 0.96 }}
                        type="button"
                        onClick={handleRefreshCost}
                        disabled={estimatingCost}
                        className="rounded-md border border-[#E4E4E7] bg-white px-3 py-1.5 font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200"
                      >
                        {estimatingCost ? 'Calculating…' : 'Recalculate Cost'}
                      </motion.button>
                    </div>

                    {/* Budget Summary Numbers */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                        <div className="text-[11px] text-slate-500">Original Estimate</div>
                        <div className="mt-1 font-mono text-xl font-bold tabular-nums">
                          ${activePackage.costEstimate.baseCostUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                        <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                          Cost Savings Applied
                        </div>
                        <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                          -${activePackage.costEstimate.appliedSavingsUsd.toFixed(2)}
                        </div>
                      </div>
                      <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                        <div className="text-[11px] text-slate-500">Net Est. Cost to Produce</div>
                        <div className="mt-1 font-mono text-xl font-bold tabular-nums text-blue-700 dark:text-blue-400">
                          ${activePackage.costEstimate.finalEstimatedCostUsd.toFixed(2)}
                        </div>
                        <div className="mt-1">
                          <StatusText
                            tone={activePackage.costEstimate.withinBudget ? 'green' : 'amber'}
                            label={
                              activePackage.costEstimate.withinBudget
                                ? 'Within Remaining Cap'
                                : 'Over Cap — Needs Owner Gate'
                            }
                          />
                        </div>
                      </div>
                    </div>

                    {/* Itemized Cost Breakdown */}
                    <div className="rounded-lg border border-[#E4E4E7] p-3.5 dark:border-[#2A2A2A]">
                      <div className="mb-2 font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        Itemized Pre-Shoot Production Cost Breakdown
                      </div>
                      <div className="divide-y divide-[#E4E4E7]/70 dark:divide-[#2A2A2A]">
                        {activePackage.costEstimate.lineItems.map((item) => (
                          <div key={item.category} className="flex items-center justify-between py-2">
                            <div>
                              <div className="font-medium text-[#0A0A0A] dark:text-slate-200">
                                {item.category}
                              </div>
                              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                                {item.detail}
                              </div>
                            </div>
                            <span className="font-mono font-semibold tabular-nums">
                              ${item.costUsd.toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Smart Ways to Reduce Cost */}
                    <div className="rounded-lg border border-emerald-300/70 bg-emerald-50/40 p-4 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                      <div className="flex items-center gap-1.5 font-semibold text-emerald-800 dark:text-emerald-300">
                        <TrendingDown className="h-4 w-4" />
                        <span>Smart Ways to Reduce Production Cost (Click to Apply Savings)</span>
                      </div>
                      <div className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                        {activePackage.costEstimate.savingSuggestions.map((sav) => (
                          <motion.button
                            key={sav.id}
                            whileTap={{ scale: 0.97 }}
                            type="button"
                            onClick={() => onToggleCostSaving(activePackage.id, sav.id)}
                            className={`rounded-md border p-3 text-left transition-colors ${
                              sav.applied
                                ? 'border-emerald-600 bg-white ring-1 ring-emerald-500 dark:bg-[#111111]'
                                : 'border-[#E4E4E7] bg-white hover:border-emerald-400 dark:border-[#2A2A2A] dark:bg-[#111111]'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                                {sav.title}
                              </span>
                              <span className="font-mono font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                                -${sav.estimatedSavingsUsd.toFixed(2)}
                              </span>
                            </div>
                            <p className="mt-1 text-[11px] text-[#52525B] dark:text-[#A1A1AA]">
                              {sav.description}
                            </p>
                            <div className="mt-1.5 flex items-center justify-between text-[10px]">
                              <span className="text-slate-500">{sav.tradeoffNote}</span>
                              <span className="font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                                {sav.applied ? 'APPLIED' : 'Click to Apply'}
                              </span>
                            </div>
                          </motion.button>
                        ))}
                      </div>

                      <div className="mt-4 flex justify-end">
                        <motion.button
                          whileHover={{ scale: 1.02 }}
                          whileTap={{ scale: 0.97 }}
                          type="button"
                          onClick={() => setOutputTab('director')}
                          className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                        >
                          <Rocket className="h-3.5 w-3.5" />
                          <span>Next: Final Approval & Hand Over to Director</span>
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                )}

                {outputTab === 'director' && (
                  <motion.div
                    key="tab-director"
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ duration: 0.18, ease: STUDIO_EASE }}
                    className="space-y-4"
                  >
                    <div
                      className={`rounded-lg border p-5 ${
                        activePackage.directorTakeover.takenOver
                          ? 'border-emerald-300 bg-emerald-50/60 dark:border-emerald-900/60 dark:bg-emerald-950/25'
                          : 'border-blue-200 bg-blue-50/50 dark:border-blue-900/60 dark:bg-blue-950/25'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="font-mono text-[11px] font-semibold text-amber-700 dark:text-amber-400">
                            {activePackage.directorTakeover.directorAgent}
                          </div>
                          <h3 className="mt-1 text-base font-bold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            {activePackage.directorTakeover.takenOver
                              ? 'Approved! Creative Director Agent Has Taken Over'
                              : 'Ready for Your Final Approval — Director Standing By'}
                          </h3>
                        </div>
                        <StatusText
                          tone={activePackage.directorTakeover.takenOver ? 'green' : 'amber'}
                          label={activePackage.directorTakeover.currentStage}
                        />
                      </div>

                      <p className="mt-2 text-xs text-[#3F3F46] dark:text-slate-300">
                        {activePackage.directorTakeover.assignedUnitSummary}
                      </p>

                      {!activePackage.directorTakeover.takenOver ? (
                        <div className="mt-4">
                          <motion.button
                            whileHover={{ scale: 1.02 }}
                            whileTap={{ scale: 0.97 }}
                            type="button"
                            disabled={handingOver}
                            onClick={handleTriggerTakeover}
                            className="inline-flex items-center gap-2 rounded-md bg-emerald-700 px-5 py-2.5 text-xs font-semibold text-white shadow hover:bg-emerald-800 disabled:opacity-50 dark:bg-emerald-600 dark:hover:bg-emerald-500"
                          >
                            <Play className="h-4 w-4" />
                            <span>
                              {handingOver
                                ? 'Handing Over to Director…'
                                : `Approve Script & $${activePackage.costEstimate.finalEstimatedCostUsd.toFixed(2)} Cost -> Director Takes Over!`}
                            </span>
                          </motion.button>
                        </div>
                      ) : (
                        <div className="mt-4 space-y-3 border-t border-emerald-200/70 pt-3 dark:border-emerald-900/50">
                          <div className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                            What Happens Next (Dispatched Live by Director):
                          </div>
                          <ul className="space-y-1.5 text-xs text-[#3F3F46] dark:text-slate-200">
                            {activePackage.directorTakeover.nextActions.map((act, i) => (
                              <li key={i} className="flex items-center gap-2">
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                                <span>{act}</span>
                              </li>
                            ))}
                          </ul>
                          <div className="flex flex-wrap gap-2 pt-2">
                            <button
                              type="button"
                              onClick={() => onOpenProject(activePackage.projectId)}
                              className="rounded-md bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-800 dark:bg-blue-600"
                            >
                              Inspect Project Storyboard & Characters
                            </button>
                            <button
                              type="button"
                              onClick={() => onNavigate('team-tasks')}
                              className="rounded-md border border-[#E4E4E7] bg-white px-3.5 py-2 text-xs font-medium text-[#0A0A0A] hover:bg-slate-50 dark:border-[#2A2A2A] dark:bg-[#111111] dark:text-slate-200"
                            >
                              Open Dispatched Tasks Queue
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}
        </SectionCard>
      </div>

      <OwnScriptCard projects={prodProjects} scripts={workspace.scriptPackages} onAdd={handleAddWritten} />

      {/* Quick scene composer */}
      <SectionCard
        delay={0.16}
        title="Add Your Own Scene or Line"
        meta="Write directly into your isolated project's Script & Storyboard list anytime"
      >
        <form onSubmit={handleAddScene} className="grid grid-cols-1 gap-3 text-xs md:grid-cols-12">
          <div className="md:col-span-4">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Scene Heading</label>
            <input
              type="text"
              value={manualHeading}
              onChange={(e) => setManualHeading(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Who Is Speaking</label>
            <input
              type="text"
              value={manualSpeaker}
              onChange={(e) => setManualSpeaker(e.target.value)}
              required
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Line Type</label>
            <select
              value={manualTag}
              onChange={(e) =>
                setManualTag(e.target.value as 'dialogue' | 'narration' | 'evidence_quote')
              }
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            >
              <option value="dialogue">Character Dialogue</option>
              <option value="narration">Narrator / Action Cue</option>
              <option value="evidence_quote">Verified Fact Quote</option>
            </select>
          </div>
          <div className="md:col-span-6">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">Camera & Visual Hint</label>
            <input
              type="text"
              value={manualCue}
              onChange={(e) => setManualCue(e.target.value)}
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            />
          </div>
          <div className="md:col-span-6">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">AI Video Prompt (Optional)</label>
            <input
              type="text"
              value={manualVideoPrompt}
              onChange={(e) => setManualVideoPrompt(e.target.value)}
              placeholder="Camera movement, mood, lighting prompt..."
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            />
          </div>
          <div className="md:col-span-9">
            <label className="block font-medium text-[#0A0A0A] dark:text-slate-200">What Happens or Gets Said</label>
            <input
              type="text"
              value={manualLine}
              onChange={(e) => setManualLine(e.target.value)}
              required
              placeholder="Write dialogue, action, or verified quote..."
              className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-xs dark:border-[#2A2A2A] dark:bg-[#1A1A1A]"
            />
          </div>
          <div className="flex items-end md:col-span-3">
            <motion.button
              whileTap={{ scale: 0.97 }}
              type="submit"
              disabled={savingScene}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-md bg-[#0A0A0A] px-3 py-2 font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{savingScene ? 'Saving…' : 'Add Scene to Script'}</span>
            </motion.button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}
