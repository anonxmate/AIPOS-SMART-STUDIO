import type { ComponentType } from 'react';
import {
  Activity,
  BookOpen,
  Brain,
  Building2,
  CalendarDays,
  Captions,
  CheckSquare,
  Clapperboard,
  Cpu,
  Database,
  DollarSign,
  Film,
  FlaskConical,
  FolderKanban,
  Gauge,
  GraduationCap,
  Handshake,
  Heart,
  Image,
  Inbox,
  LayoutGrid,
  Layers,
  Lightbulb,
  Megaphone,
  MessagesSquare,
  Mic,
  Music,
  PenTool,
  Radio,
  Rocket,
  Scissors,
  Settings,
  Share2,
  Sparkles,
  Store,
  Target,
  TrendingUp,
  Tv,
  UserCog,
  Users,
  Video,
  Wand2,
  Wrench,
} from 'lucide-react';
import { PLAN_PAGES } from '../../data/planPages';
import type { PlanScreenId, ScreenId } from '../../types/aipos';

export interface NavItem {
  id: ScreenId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  /** Shown only to people who can manage members. */
  ownerOnly?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

const plan = (id: PlanScreenId, icon: NavItem['icon']): NavItem => ({ id, label: PLAN_PAGES[id].name, icon });

/** Group names carry no numbers, so they cannot be mistaken for the blueprint's division numbers. */
export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Command',
    items: [
      { id: 'command-centre', label: 'Studio Command Centre', icon: Gauge },
      { id: 'guide', label: 'How to use AIPOS', icon: BookOpen },
      { id: 'studio-divisions', label: 'All 31 Divisions', icon: LayoutGrid },
      plan('asset-marketplace', Store),
      { id: 'team-tasks', label: 'AI Departments & Agents', icon: Cpu },
    ],
  },
  {
    label: 'Productions',
    items: [
      { id: 'production-home', label: 'Production Studio Home', icon: Clapperboard },
      { id: 'production-movies', label: 'Movies', icon: Film },
      { id: 'production-documentaries', label: 'Documentaries', icon: Video },
      { id: 'production-cartoons', label: 'Cartoons', icon: Tv },
      { id: 'production-faceless', label: 'Faceless Content Factory', icon: Layers },
      { id: 'production-real-estate', label: 'Real Estate Documentary', icon: Building2 },
      { id: 'music-entertainment', label: 'Music Entertainment', icon: Music },
    ],
  },
  {
    label: 'Studio Tools',
    items: [
      plan('ideation', Lightbulb),
      { id: 'production-script-engine', label: 'Script Production Engine', icon: PenTool },
      { id: 'character-universe', label: 'Characters & Worlds', icon: Users },
      plan('storyboard', Image),
      { id: 'video-generation', label: 'Video Generation', icon: Wand2 },
      plan('sound-library', Mic),
      plan('subtitle-studio', Captions),
      plan('design-edit', Wrench),
      plan('ad-insertion', Target),
      { id: 'production-trailer', label: 'Trailer Engine (SITE)', icon: Sparkles },
      { id: 'production-campaign', label: 'Anticipation Campaign', icon: CalendarDays },
    ],
  },
  {
    label: 'Business',
    items: [
      plan('monetisation', TrendingUp),
      plan('marketing', Megaphone),
      plan('ad-network', Share2),
      plan('affiliate', Handshake),
      plan('customers', UserCog),
    ],
  },
  {
    label: 'Audience & Community',
    items: [
      plan('audience-psychology', Heart),
      plan('community', MessagesSquare),
      plan('ai-academy', GraduationCap),
      plan('future-studios', Rocket),
    ],
  },
  {
    label: 'Clipping Studio',
    items: [
      { id: 'clipping-home', label: 'Clipping Studio Home', icon: Scissors },
      { id: 'clipping-analysis', label: 'Universal Content Analysis', icon: Activity },
      { id: 'clipping-discovery', label: 'Viral Moment Discovery', icon: Sparkles },
      { id: 'clipping-hooks', label: 'Hook Engineering', icon: Radio },
      { id: 'clipping-reactions', label: 'Reaction Intelligence', icon: Users },
      { id: 'clipping-queue', label: 'Clip Review Queue', icon: CheckSquare },
    ],
  },
  {
    label: 'AIPOS Brain Centre',
    items: [
      { id: 'brain-home', label: 'Brain Centre Overview', icon: Brain },
      { id: 'brain-feeding', label: 'Brain Feeding Centre', icon: Inbox },
      { id: 'brain-discovery', label: 'Discovery Intelligence', icon: Radio },
      { id: 'brain-teach', label: 'Teach AIPOS a New Skill', icon: GraduationCap },
      { id: 'brain-library', label: 'Knowledge Library', icon: BookOpen },
      { id: 'brain-lab', label: 'Brain Training Laboratory', icon: FlaskConical },
      { id: 'brain-distribution', label: 'Knowledge Distribution', icon: Share2 },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'provider-registry', label: 'Provider Registry', icon: Cpu },
      { id: 'library', label: 'Project & Asset Library', icon: FolderKanban },
      { id: 'people-access', label: 'People & Access', icon: UserCog, ownerOnly: true },
      { id: 'quality-rights', label: 'Quality & Rights Centre', icon: CheckSquare },
      { id: 'cost-usage', label: 'Cost & Usage Centre', icon: DollarSign },
      plan('data-reliability', Database),
      plan('system-monitoring', Activity),
      { id: 'settings', label: 'Settings, Roles & Audit', icon: Settings },
    ],
  },
];

/** Headings longer than, or different from, the menu label. */
const LONG_TITLES: Partial<Record<ScreenId, string>> = {
  'production-real-estate': 'Real Estate Documentary Studio',
  'production-faceless': 'Faceless Social Content Factory',
  'production-trailer': 'Smart Intelligence Trailer Engine (SITE)',
  'production-campaign': 'Movie Anticipation Campaign Manager',
  'brain-home': 'Brain Centre',
  settings: 'Settings, Roles & Audit Log',
  'project-workspace': 'Isolated Project Workspace',
};

export function screenTitle(id: ScreenId): string {
  return LONG_TITLES[id] ?? NAV_GROUPS.flatMap((g) => g.items).find((item) => item.id === id)?.label ?? id;
}
