import React, { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Activity,
  Bell,
  BookOpen,
  Brain,
  Building2,
  CalendarDays,
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Cpu,
  DollarSign,
  Film,
  FlaskConical,
  FolderKanban,
  Gauge,
  GraduationCap,
  Inbox,
  Layers,
  Menu,
  Moon,
  Music,
  PenTool,
  Plus,
  Radio,
  Scissors,
  Search,
  Settings,
  Share2,
  Sparkles,
  Sun,
  Tv,
  Users,
  UserCog,
  Video,
  LogOut,
  Wand2,
  X,
} from 'lucide-react';
import { useSession } from '../auth/AuthGate';
import type {
  ProductionVertical,
  ProjectDivision,
  ProjectSummary,
  ScreenId,
  WorkspaceSnapshot,
} from '../../types/aipos';
import { STUDIO_EASE, StatusText } from '../ui/Primitives';

interface NavGroup {
  label: string;
  items: {
    id: ScreenId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    /** Shown only to people who can manage members. */
    ownerOnly?: boolean;
  }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Command',
    items: [
      { id: 'command-centre', label: 'Studio Command Centre', icon: Gauge },
      { id: 'team-tasks', label: 'AI Departments & Agents', icon: Cpu },
      { id: 'studio-divisions', label: 'All Divisions', icon: Layers },
    ],
  },
  {
    label: '01. Production Studio',
    items: [
      { id: 'production-home', label: 'Production Studio Home', icon: Clapperboard },
      { id: 'production-script-engine', label: 'Script Production Engine', icon: PenTool },
      { id: 'character-universe', label: 'Characters & Worlds', icon: Users },
      { id: 'production-movies', label: 'Movies', icon: Film },
      { id: 'production-documentaries', label: 'Documentaries', icon: Video },
      { id: 'production-cartoons', label: 'Cartoons', icon: Tv },
      { id: 'production-real-estate', label: 'Real Estate Documentary', icon: Building2 },
      { id: 'production-faceless', label: 'Faceless Content Factory', icon: Layers },
      { id: 'production-trailer', label: 'Trailer Engine (SITE)', icon: Wand2 },
      { id: 'production-campaign', label: 'Anticipation Campaign', icon: CalendarDays },
    ],
  },
  {
    label: '02. Music Entertainment',
    items: [{ id: 'music-entertainment', label: 'Music Entertainment', icon: Music }],
  },
  {
    label: '03. Clipping Studio',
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
    label: '04. AIPOS Brain Centre',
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
    label: '05. Shared Operations',
    items: [
      { id: 'provider-registry', label: 'Provider Registry', icon: Cpu },
      { id: 'library', label: 'Project & Asset Library', icon: FolderKanban },
      { id: 'people-access', label: 'People & Access', icon: UserCog, ownerOnly: true },
      { id: 'quality-rights', label: 'Quality & Rights Centre', icon: CheckSquare },
      { id: 'cost-usage', label: 'Cost & Usage Centre', icon: DollarSign },
      { id: 'settings', label: 'Settings, Roles & Audit', icon: Settings },
    ],
  },
];

/** "01. Production Studio" → folio "01" and name "Production Studio". */
function splitFolio(label: string): { folio: string | null; name: string } {
  const match = /^(\d{2})\.\s+(.*)$/.exec(label);
  return match ? { folio: match[1], name: match[2] } : { folio: null, name: label };
}

const SCREEN_TITLES: Record<ScreenId, string> = {
  'command-centre': 'Studio Command Centre',
  'character-universe': 'Characters & Worlds',
  'music-entertainment': 'Music Entertainment',
  'studio-divisions': 'All Divisions',
  'production-home': 'Production Studio Home',
  'production-script-engine': 'Script Production Engine',
  'production-movies': 'Movies',
  'production-documentaries': 'Documentaries',
  'production-cartoons': 'Cartoons',
  'production-real-estate': 'Real Estate Documentary Studio',
  'production-faceless': 'Faceless Social Content Factory',
  'production-trailer': 'Smart Intelligence Trailer Engine (SITE)',
  'production-campaign': 'Movie Anticipation Campaign Manager',
  'clipping-home': 'Clipping Studio Home',
  'clipping-analysis': 'Universal Content Analysis',
  'clipping-discovery': 'Viral Moment Discovery',
  'clipping-hooks': 'Hook Engineering',
  'clipping-reactions': 'Reaction Intelligence',
  'clipping-queue': 'Clip Review Queue',
  'brain-home': 'Brain Centre',
  'brain-feeding': 'Brain Feeding Centre',
  'brain-discovery': 'Discovery Intelligence',
  'brain-teach': 'Teach AIPOS a New Skill',
  'brain-library': 'Knowledge Library',
  'brain-lab': 'Brain Training Laboratory',
  'brain-distribution': 'Knowledge Distribution',
  'provider-registry': 'Provider Registry',
  library: 'Project & Asset Library',
  'team-tasks': 'AI Departments & Agents',
  'quality-rights': 'Quality & Rights Centre',
  'cost-usage': 'Cost & Usage Centre',
  settings: 'Settings, Roles & Audit Log',
  'people-access': 'People & Access',
  'project-workspace': 'Isolated Project Workspace',
};

export function AppShell({
  workspace,
  activeScreen,
  selectedProjectId,
  darkMode,
  onToggleDark,
  onNavigate,
  onOpenProject,
  onApprovalDecision,
  onMarkNotificationRead,
  onCreateProject,
  children,
}: {
  workspace: WorkspaceSnapshot;
  activeScreen: ScreenId;
  selectedProjectId: string | null;
  darkMode: boolean;
  onToggleDark: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenProject: (projectId: string) => void;
  onApprovalDecision: (approvalId: string, decision: 'approved' | 'rejected' | 'pending') => void;
  onMarkNotificationRead: (id: string) => void;
  onCreateProject: (payload: {
    title: string;
    division: ProjectDivision;
    vertical: ProductionVertical | 'universal-clipping';
    genreOrCategory: string;
    format: string;
    budgetCapUsd: number;
    summary: string;
  }) => Promise<void>;
  children: React.ReactNode;
}) {
  const session = useSession();
  const navGroups = NAV_GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((item) => !item.ownerOnly || session.user.canManageMembers),
  }));
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<'approvals' | 'notifications' | null>(null);
  const [newProjectOpen, setNewProjectOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [commandQuery, setCommandQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({
    '03. Clipping Studio': true,
    '04. AIPOS Brain Centre': true,
    '05. Shared Operations': true,
  });

  const [formTitle, setFormTitle] = useState('');
  const [formDivision, setFormDivision] = useState<ProjectDivision>('production');
  const [formVertical, setFormVertical] = useState<ProductionVertical | 'universal-clipping'>('movie');
  const [formGenre, setFormGenre] = useState('Drama / Thriller');
  const [formFormat, setFormFormat] = useState('Feature Film');
  const [formBudget, setFormBudget] = useState('0');
  const [formSummary, setFormSummary] = useState('');
  const [submitting, setSubmitting] = useState(false);

  React.useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandPaletteOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  React.useEffect(() => {
    const ownerGroup = NAV_GROUPS.find((g) => g.items.some((item) => item.id === activeScreen));
    if (ownerGroup) {
      setCollapsedGroups((prev) => (prev[ownerGroup.label] ? { ...prev, [ownerGroup.label]: false } : prev));
    }
  }, [activeScreen]);

  const toggleGroupCollapse = (label: string) => {
    setCollapsedGroups((prev) => ({ ...prev, [label]: !prev[label] }));
  };

  const anyGroupCollapsed = NAV_GROUPS.some((g) => Boolean(collapsedGroups[g.label]));
  const toggleAllGroups = () => {
    if (anyGroupCollapsed) {
      setCollapsedGroups({});
    } else {
      setCollapsedGroups({
        '03. Clipping Studio': true,
        '04. AIPOS Brain Centre': true,
        '05. Shared Operations': true,
      });
    }
  };

  const currentGroup = NAV_GROUPS.find((g) => g.items.some((item) => item.id === activeScreen));
  const currentFolio = currentGroup ? splitFolio(currentGroup.label) : null;
  const pendingApprovals = workspace.approvals.filter((a) => a.status === 'pending');
  const unreadNotifications = workspace.notifications.filter((n) => !n.read);
  const redProjects = workspace.projects.filter((p) => p.rightsState === 'Red').length;
  const totalSpent = workspace.projects.reduce((sum, p) => sum + p.spentUsd, 0);
  const totalCap = workspace.projects.reduce((sum, p) => sum + p.budgetCapUsd, 0);
  const activeProject: ProjectSummary | undefined = selectedProjectId
    ? workspace.projects.find((p) => p.id === selectedProjectId)
    : undefined;

  const q = commandQuery.trim().toLowerCase();
  const paletteScreens = navGroups.flatMap((g) => g.items).filter(
    (item) => !q || item.label.toLowerCase().includes(q) || item.id.toLowerCase().includes(q)
  );
  const paletteProjects = workspace.projects.filter(
    (p) => !q || p.title.toLowerCase().includes(q) || p.code.toLowerCase().includes(q) || p.vertical.toLowerCase().includes(q)
  );
  const paletteTrailers = workspace.trailerCuts.filter(
    (t) => !q || t.title.toLowerCase().includes(q) || t.trailerType.toLowerCase().includes(q)
  );
  const paletteScripts = workspace.scriptPackages.filter(
    (s) => !q || s.title.toLowerCase().includes(q) || s.vertical.toLowerCase().includes(q)
  );

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) return;
    setSubmitting(true);
    try {
      await onCreateProject({
        title: formTitle.trim(),
        division: formDivision,
        vertical: formDivision === 'clipping' ? 'universal-clipping' : formVertical,
        genreOrCategory: formGenre.trim() || 'General',
        format: formFormat.trim() || 'Standard',
        budgetCapUsd: Number(formBudget) || 0,
        summary: formSummary.trim() || 'Isolated project workspace created in DEMO mode.',
      });
      setNewProjectOpen(false);
      setFormTitle('');
      setFormSummary('');
    } finally {
      setSubmitting(false);
    }
  };

  const renderNavContent = (isMobile = false) => (
    <div className="flex h-full flex-col">
      <div className="border-b border-[#E4E4E7] px-5 py-4 dark:border-[#2A2A2A]">
        <button
          type="button"
          onClick={() => {
            onNavigate('command-centre');
            setMobileNavOpen(false);
          }}
          className="text-left focus-visible:outline-2 focus-visible:outline-blue-600"
        >
          <span className="block font-display text-[17px] font-bold tracking-[-0.03em] text-[#0A0A0A] whitespace-nowrap dark:text-[#F5F5F5]">
            AIPOS Studios
          </span>
          <span className="mt-0.5 block text-xs text-[#52525B] dark:text-[#A1A1AA]">
            AI Cinematic Production Studio
          </span>
        </button>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4" aria-label="Primary studio navigation">
        <div className="flex items-center justify-end px-2.5">
          <button
            type="button"
            onClick={toggleAllGroups}
            className="text-[11px] font-medium text-blue-700 hover:underline dark:text-blue-400"
          >
            {anyGroupCollapsed ? 'Expand all' : 'Compact'}
          </button>
        </div>
        {navGroups.map((group) => {
          const isCollapsed = Boolean(collapsedGroups[group.label]);
          return (
            <div key={group.label}>
              <button
                type="button"
                onClick={() => toggleGroupCollapse(group.label)}
                aria-expanded={!isCollapsed}
                className="group mb-1 flex w-full items-end justify-between gap-2 border-t border-[#E4E4E7] px-2.5 pt-3 pb-1 text-left transition-colors dark:border-[#2A2A2A]"
              >
                <span className="flex min-w-0 items-baseline gap-2">
                  {splitFolio(group.label).folio && (
                    <span className="folio text-xl text-slate-300 transition-colors group-hover:text-blue-700 dark:text-slate-600 dark:group-hover:text-blue-400">
                      {splitFolio(group.label).folio}
                    </span>
                  )}
                  <span className="truncate text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 group-hover:text-[#0A0A0A] dark:text-slate-400 dark:group-hover:text-slate-100">
                    {splitFolio(group.label).name}
                  </span>
                </span>
                {isCollapsed ? (
                  <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                ) : (
                  <ChevronDown className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
              </button>
              {!isCollapsed && (
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeScreen === item.id;
                    return (
                      <li key={item.id} className="relative">
                        {active && (
                          <motion.div
                            layoutId={isMobile ? 'mobile-sidebar-active' : 'desktop-sidebar-active'}
                            transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                            className="absolute inset-y-0 left-0 w-[3px] bg-blue-700 dark:bg-blue-400"
                            aria-hidden="true"
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            onNavigate(item.id);
                            setMobileNavOpen(false);
                          }}
                          aria-current={active ? 'page' : undefined}
                          className={`relative z-10 flex w-full items-center gap-2.5 px-3 py-1.5 text-left text-[13px] transition-colors whitespace-nowrap ${
                            active
                              ? 'bg-slate-100 font-semibold text-[#0A0A0A] dark:bg-[#1A1A1A] dark:text-white'
                              : 'font-normal text-[#3F3F46] hover:bg-slate-50 hover:text-[#0A0A0A] dark:text-[#D4D4D8] dark:hover:bg-[#161616] dark:hover:text-white'
                          }`}
                        >
                          <Icon
                            className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'}`}
                            aria-hidden="true"
                          />
                          <span className="truncate">{item.label}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
      </nav>

      <div className="border-t border-[#E4E4E7] px-4 py-3 text-xs text-[#52525B] dark:border-[#2A2A2A] dark:text-[#A1A1AA]">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="truncate font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{session.user.name}</div>
            <div className="truncate">{session.user.roleLabel} · DEMO data</div>
          </div>
          <button
            type="button"
            onClick={() => void session.signOut()}
            title="Sign out"
            aria-label="Sign out"
            className="shrink-0 rounded-md p-1.5 text-[#52525B] transition-colors hover:bg-[#F7F7F8] hover:text-[#0A0A0A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#002FA7] dark:text-[#A1A1AA] dark:hover:bg-[#1A1A1A] dark:hover:text-[#F5F5F5]"
          >
            <LogOut className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F7F8] text-[#0A0A0A] transition-colors duration-200 dark:bg-[#0A0A0A] dark:text-[#F5F5F5]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-[264px] shrink-0 border-r border-[#E4E4E7] bg-white lg:block dark:border-[#2A2A2A] dark:bg-[#111111]">
        <div className="sticky top-0 h-screen">{renderNavContent(false)}</div>
      </aside>

      {/* Mobile Drawer Sidebar */}
      <AnimatePresence>
        {mobileNavOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              className="fixed inset-0 bg-slate-950/65 backdrop-blur-[2px]"
              onClick={() => setMobileNavOpen(false)}
              aria-hidden="true"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: STUDIO_EASE }}
              className="relative z-10 h-full w-72 border-r border-[#E4E4E7] bg-white shadow-2xl dark:border-[#2A2A2A] dark:bg-[#111111]"
            >
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="absolute top-3 right-3 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-[#1A1A1A]"
                aria-label="Close navigation menu"
              >
                <X className="h-4 w-4" />
              </button>
              {renderNavContent(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Global Top Bar */}
        <header className="sticky top-0 z-30 border-b border-[#E4E4E7] bg-white/95 backdrop-blur dark:border-[#2A2A2A] dark:bg-[#111111]/95">
          <div className="flex h-14 items-center justify-between gap-4 px-4 sm:px-6">
            {/* Zone 1: Menu + Breadcrumb + Project Switcher */}
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileNavOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-md border border-[#E4E4E7] text-slate-600 hover:bg-slate-100 lg:hidden dark:border-[#2A2A2A] dark:text-slate-300 dark:hover:bg-[#1A1A1A]"
                aria-label="Open navigation menu"
              >
                <Menu className="h-4 w-4" />
              </button>

              <div className="hidden min-w-0 items-center gap-2 text-xs text-slate-500 sm:flex dark:text-slate-400">
                {currentFolio?.folio && (
                  <span className="flex items-baseline gap-1.5 whitespace-nowrap">
                    <span className="folio text-lg text-blue-700 dark:text-blue-400">{currentFolio.folio}</span>
                    <span className="hidden text-[11px] font-semibold uppercase tracking-[0.08em] 2xl:inline">
                      {currentFolio.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">/</span>
                  </span>
                )}
                <span className="truncate font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                  {activeScreen === 'project-workspace' && activeProject
                    ? activeProject.title
                    : SCREEN_TITLES[activeScreen]}
                </span>
                <span aria-hidden="true">/</span>
              </div>

              {/* On phones the project list is reached through search (Ctrl/Cmd+K) to keep the bar usable. */}
              <div className="relative hidden min-w-0 shrink-[2] items-center sm:flex">
                <label htmlFor="project-switcher" className="sr-only">
                  Switch Isolated Project Workspace
                </label>
                <select
                  id="project-switcher"
                  value={activeScreen === 'project-workspace' && selectedProjectId ? selectedProjectId : ''}
                  onChange={(e) => {
                    if (e.target.value) {
                      onOpenProject(e.target.value);
                    }
                  }}
                  className="h-9 w-full max-w-[230px] min-w-0 appearance-none truncate rounded-md border border-[#E4E4E7] bg-[#FAFAFA] pr-8 pl-3 text-xs font-medium text-[#0A0A0A] transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                >
                  <option value="">Jump to isolated project…</option>
                  <optgroup label="Production Studio">
                    {workspace.projects
                      .filter((p) => p.division === 'production')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.title}
                        </option>
                      ))}
                  </optgroup>
                  <optgroup label="Clipping Studio">
                    {workspace.projects
                      .filter((p) => p.division === 'clipping')
                      .map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} · {p.title}
                        </option>
                      ))}
                  </optgroup>
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-slate-400"
                  aria-hidden="true"
                />
              </div>
            </div>

            {/* Zone 2 & 3: Global Search Palette, Usage Indicator, Inbox, Notifications, Theme, Primary CTA */}
            <div className="flex shrink-0 items-center gap-2 sm:gap-2.5">
              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setCommandPaletteOpen(true)}
                className="inline-flex items-center gap-2 rounded-md border border-[#E4E4E7] bg-[#FAFAFA] px-2.5 py-1.5 text-xs text-slate-600 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-slate-300 dark:hover:bg-[#222222]"
                aria-label="Open Global Command Palette"
                title="Search screens, projects, trailers, and scripts (Cmd/Ctrl+K)"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Search studio…</span>
                <span className="hidden font-mono text-[10px] text-slate-400 sm:inline">⌘K</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => onNavigate('cost-usage')}
                className="hidden items-center gap-1.5 rounded-md border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 md:inline-flex dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                title="View DEMO cost ledger and budget caps"
              >
                <span className="text-slate-500 dark:text-slate-400">DEMO Cost:</span>
                <span className="font-mono tabular-nums font-semibold">
                  ${totalSpent.toFixed(0)} / ${totalCap.toFixed(0)}
                </span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setDrawerMode(drawerMode === 'approvals' ? null : 'approvals')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
              >
                <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Approvals</span>
                <span className="font-mono tabular-nums font-semibold text-amber-700 dark:text-amber-400">
                  {pendingApprovals.length}
                </span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setDrawerMode(drawerMode === 'notifications' ? null : 'notifications')}
                className="inline-flex items-center gap-1.5 rounded-md border border-[#E4E4E7] px-2.5 py-1.5 text-xs font-medium text-[#0A0A0A] transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                aria-label={`Notifications (${unreadNotifications.length} unread)`}
              >
                <Bell className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="font-mono tabular-nums">{unreadNotifications.length}</span>
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.95 }}
                type="button"
                onClick={onToggleDark}
                className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-[#E4E4E7] text-slate-600 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:text-slate-300 dark:hover:bg-[#1A1A1A]"
                aria-label={darkMode ? 'Switch to Daylight Studio mode' : 'Switch to Obsidian Studio mode'}
                title={darkMode ? 'Switch to Daylight Studio' : 'Switch to Obsidian Studio'}
              >
                {darkMode ? <Sun className="h-3.5 w-3.5 text-amber-400" /> : <Moon className="h-3.5 w-3.5" />}
              </motion.button>

              <motion.button
                whileTap={{ scale: 0.98 }}
                type="button"
                onClick={() => setNewProjectOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-md bg-blue-700 px-3.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only">New Project</span>
              </motion.button>
            </div>
          </div>

          {/* Persistent Context Ribbon */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#E4E4E7] bg-[#FAFAFA]/90 px-4 py-1.5 text-[11px] text-[#52525B] sm:px-6 dark:border-[#2A2A2A] dark:bg-[#0E0E0E]/90 dark:text-[#A1A1AA]">
            <div className="flex flex-wrap items-center gap-2 min-w-0">
              <span className="font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">DEMO Workspace</span>
              <span aria-hidden="true">·</span>
              <span className="truncate font-mono">
                {activeProject ? `${activeProject.code} (${activeProject.isolationNamespace})` : 'global://studio-operations'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Type: {activeProject ? activeProject.vertical : 'Multi-Division Orchestration'}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Stage: {activeProject ? activeProject.currentStage : SCREEN_TITLES[activeScreen]}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <span>
                Status:{' '}
                <strong className="font-medium text-[#0A0A0A] dark:text-slate-200">
                  {activeProject ? activeProject.status : `${workspace.projects.filter((p) => p.status === 'running').length} Active Pipelines`}
                </strong>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                Rights Gate:{' '}
                <strong
                  className={
                    activeProject?.rightsState === 'Red' || (!activeProject && redProjects > 0)
                      ? 'text-rose-600 dark:text-rose-400'
                      : activeProject?.rightsState === 'Amber'
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-700 dark:text-emerald-400'
                  }
                >
                  {activeProject ? activeProject.rightsState : redProjects ? `${redProjects} on hold` : 'No holds'}
                </strong>
              </span>
            </div>
          </div>
        </header>

        {/* Viewport Container with Animated Screen Transitions */}
        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeScreen}-${selectedProjectId ?? ''}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: STUDIO_EASE }}
            >
              {children}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      {/* Animated Approval Inbox & Notifications Slide-over Drawer */}
      <AnimatePresence>
        {drawerMode && (
          <div className="fixed inset-0 z-50 flex justify-end">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
              onClick={() => setDrawerMode(null)}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ duration: 0.24, ease: STUDIO_EASE }}
              className="relative z-10 flex h-full w-full max-w-md flex-col border-l border-[#E4E4E7] bg-white shadow-2xl dark:border-[#2A2A2A] dark:bg-[#111111]"
              role="dialog"
              aria-modal="true"
            >
              <div className="flex items-center justify-between border-b border-[#E4E4E7] px-5 py-4 dark:border-[#2A2A2A]">
                <div>
                  <h2 className="text-base font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    {drawerMode === 'approvals' ? 'Owner Approval Inbox' : 'Studio Notifications'}
                  </h2>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    {drawerMode === 'approvals'
                      ? 'Explicit human gates required before spend, rights acceptance, or promotion.'
                      : 'Operational alerts across Production, Clipping, and Brain Centre.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerMode(null)}
                  className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-[#1A1A1A]"
                  aria-label="Close drawer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex-1 space-y-3 overflow-y-auto p-5">
                {drawerMode === 'approvals' &&
                  workspace.approvals.map((item, idx) => (
                    <motion.div
                      key={item.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: idx * 0.03 }}
                      className="rounded-lg border border-[#E4E4E7] p-4 dark:border-[#2A2A2A] dark:bg-[#1A1A1A]/50"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className="font-mono">{item.projectOrScope}</span>
                        <StatusText
                          tone={
                            item.status === 'approved'
                              ? 'green'
                              : item.status === 'rejected'
                                ? 'red'
                                : 'amber'
                          }
                          label={
                            item.status === 'approved'
                              ? 'Approved'
                              : item.status === 'rejected'
                                ? 'Rejected'
                                : 'Pending Gate'
                          }
                        />
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {item.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#52525B] dark:text-[#A1A1AA]">{item.riskSummary}</p>
                      <div className="mt-2 flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                        <span>Requested by {item.requestedBy}</span>
                        {item.estimatedFinancialImpactUsd > 0 && (
                          <span className="font-mono tabular-nums font-medium text-[#0A0A0A] dark:text-slate-200">
                            Impact: ${item.estimatedFinancialImpactUsd.toFixed(2)}
                          </span>
                        )}
                      </div>
                      <div className="mt-3 flex items-center gap-2">
                        {item.status === 'pending' ? (
                          <>
                            <button
                              type="button"
                              onClick={() => onApprovalDecision(item.id, 'approved')}
                              className="rounded-md bg-blue-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-800 dark:bg-blue-600 dark:hover:bg-blue-500"
                            >
                              Approve Gate
                            </button>
                            <button
                              type="button"
                              onClick={() => onApprovalDecision(item.id, 'rejected')}
                              className="rounded-md border border-[#E4E4E7] px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#222222]"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onApprovalDecision(item.id, 'pending')}
                            className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Undo Decision
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}

                {drawerMode === 'notifications' &&
                  workspace.notifications.map((ntf, idx) => (
                    <motion.div
                      key={ntf.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.18, delay: idx * 0.03 }}
                      className={`rounded-lg border p-4 ${
                        ntf.read
                          ? 'border-[#E4E4E7] opacity-75 dark:border-[#2A2A2A]'
                          : 'border-slate-300 bg-slate-50 dark:border-[#333333] dark:bg-[#1A1A1A]'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <StatusText
                          tone={ntf.severity === 'critical' ? 'red' : ntf.severity === 'warning' ? 'amber' : 'blue'}
                          label={ntf.severity.toUpperCase()}
                        />
                        <span className="font-mono text-xs text-slate-400">
                          {ntf.timestamp.slice(11, 16)} UTC
                        </span>
                      </div>
                      <h3 className="mt-1.5 text-sm font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                        {ntf.title}
                      </h3>
                      <p className="mt-1 text-xs text-[#52525B] dark:text-[#A1A1AA]">{ntf.detail}</p>
                      <div className="mt-3 flex items-center gap-3">
                        {ntf.targetScreen && (
                          <button
                            type="button"
                            onClick={() => {
                              onNavigate(ntf.targetScreen!);
                              onMarkNotificationRead(ntf.id);
                              setDrawerMode(null);
                            }}
                            className="text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
                          >
                            Open Workspace
                          </button>
                        )}
                        {!ntf.read && (
                          <button
                            type="button"
                            onClick={() => onMarkNotificationRead(ntf.id)}
                            className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400"
                          >
                            Mark read
                          </button>
                        )}
                      </div>
                    </motion.div>
                  ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Animated New Project Modal */}
      <AnimatePresence>
        {newProjectOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 p-4 backdrop-blur-[2px]"
            role="dialog"
            aria-modal="true"
            aria-labelledby="new-project-modal-title"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.2, ease: STUDIO_EASE }}
              className="w-full max-w-lg rounded-lg border border-[#E4E4E7] bg-white p-6 shadow-2xl dark:border-[#2A2A2A] dark:bg-[#111111]"
            >
              <div className="flex items-start justify-between border-b border-[#E4E4E7] pb-3 dark:border-[#2A2A2A]">
                <div>
                  <h2 id="new-project-modal-title" className="text-lg font-semibold text-[#0A0A0A] dark:text-[#F5F5F5]">
                    Create Isolated Project (DEMO)
                  </h2>
                  <p className="text-xs text-[#52525B] dark:text-[#A1A1AA]">
                    Each project receives an isolated namespace, cost cap, and rights register.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setNewProjectOpen(false)}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A1A1A]"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <form onSubmit={handleCreateSubmit} className="mt-4 space-y-4">
                <div>
                  <label htmlFor="np-title" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Project Title
                  </label>
                  <input
                    id="np-title"
                    type="text"
                    required
                    value={formTitle}
                    onChange={(e) => setFormTitle(e.target.value)}
                    placeholder="e.g., Echoes of Kano or Tech Policy Roundtable"
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="np-division" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Division
                    </label>
                    <select
                      id="np-division"
                      value={formDivision}
                      onChange={(e) => setFormDivision(e.target.value as ProjectDivision)}
                      className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    >
                      <option value="production">Full Media Production Studio</option>
                      <option value="clipping">Smart Intelligence Clipping Studio</option>
                    </select>
                  </div>

                  {formDivision === 'production' ? (
                    <div>
                      <label htmlFor="np-vertical" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Production Vertical
                      </label>
                      <select
                        id="np-vertical"
                        value={formVertical}
                        onChange={(e) => setFormVertical(e.target.value as ProductionVertical)}
                        className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                      >
                        <option value="movie">Movies</option>
                        <option value="documentary">Documentaries</option>
                        <option value="cartoon">Cartoons</option>
                        <option value="real-estate">Real Estate Documentary Studio</option>
                        <option value="faceless">Faceless Social Content Factory</option>
                      </select>
                    </div>
                  ) : (
                    <div>
                      <label htmlFor="np-budget" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                        Demo Budget Cap (USD)
                      </label>
                      <input
                        id="np-budget"
                        type="number"
                        min="0"
                        max="10000000"
                        value={formBudget}
                        onChange={(e) => setFormBudget(e.target.value)}
                        className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                      />
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="np-genre" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Genre / Content Category
                    </label>
                    <input
                      id="np-genre"
                      type="text"
                      value={formGenre}
                      onChange={(e) => setFormGenre(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    />
                  </div>
                  <div>
                    <label htmlFor="np-format" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Format
                    </label>
                    <input
                      id="np-format"
                      type="text"
                      value={formFormat}
                      onChange={(e) => setFormFormat(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    />
                  </div>
                </div>

                {formDivision === 'production' && (
                  <div>
                    <label htmlFor="np-budget-prod" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Demo Budget Cap (USD)
                    </label>
                    <input
                      id="np-budget-prod"
                      type="number"
                      min="0"
                      max="10000000"
                      value={formBudget}
                      onChange={(e) => setFormBudget(e.target.value)}
                      className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 font-mono text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                    />
                  </div>
                )}

                <div>
                  <label htmlFor="np-summary" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Brief & Scope
                  </label>
                  <textarea
                    id="np-summary"
                    rows={2}
                    value={formSummary}
                    onChange={(e) => setFormSummary(e.target.value)}
                    placeholder="Describe creative brief, source provenance, and isolation constraints..."
                    className="mt-1 w-full rounded-md border border-[#E4E4E7] bg-white px-3 py-2 text-sm text-[#0A0A0A] dark:border-[#2A2A2A] dark:bg-[#1A1A1A] dark:text-[#F5F5F5]"
                  />
                </div>

                <div className="flex items-center justify-end gap-2 border-t border-[#E4E4E7] pt-4 dark:border-[#2A2A2A]">
                  <button
                    type="button"
                    onClick={() => setNewProjectOpen(false)}
                    className="rounded-md border border-[#E4E4E7] px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-[#2A2A2A] dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:opacity-50 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    {submitting ? 'Creating…' : 'Create Isolated Project'}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
      {/* Global Command Palette (Cmd/Ctrl+K) */}
      <AnimatePresence>
        {commandPaletteOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.14 }}
            className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/65 p-4 pt-16 backdrop-blur-[2px]"
            onClick={() => setCommandPaletteOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Global Command Palette"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.97, y: -8 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.97, y: -6 }}
              transition={{ duration: 0.16, ease: STUDIO_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl overflow-hidden rounded-lg border border-[#E4E4E7] bg-white shadow-2xl dark:border-[#2A2A2A] dark:bg-[#111111]"
            >
              <div className="flex items-center gap-3 border-b border-[#E4E4E7] px-4 py-3 dark:border-[#2A2A2A]">
                <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
                <input
                  type="text"
                  autoFocus
                  value={commandQuery}
                  onChange={(e) => setCommandQuery(e.target.value)}
                  placeholder="Jump to screen, isolated project, script package, or SITE trailer…"
                  className="w-full bg-transparent text-sm text-[#0A0A0A] placeholder:text-slate-400 focus:outline-none dark:text-[#F5F5F5]"
                />
                <button
                  type="button"
                  onClick={() => setCommandPaletteOpen(false)}
                  className="rounded px-1.5 py-0.5 font-mono text-[10px] text-slate-400 hover:bg-slate-100 dark:hover:bg-[#1A1A1A]"
                >
                  ESC
                </button>
              </div>

              <div className="max-h-[420px] space-y-4 overflow-y-auto p-4 text-xs">
                <div>
                  <div className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">
                    Studio Screens ({paletteScreens.length})
                  </div>
                  <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                    {paletteScreens.slice(0, 8).map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          onNavigate(s.id);
                          setCommandPaletteOpen(false);
                          setCommandQuery('');
                        }}
                        className="flex items-center justify-between rounded-md px-2.5 py-2 text-left text-[#0A0A0A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                      >
                        <span className="truncate font-medium">{s.label}</span>
                        <span className="font-mono text-[10px] text-slate-400">{s.id}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">
                    Isolated Projects ({paletteProjects.length})
                  </div>
                  <div className="space-y-1">
                    {paletteProjects.slice(0, 6).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          onOpenProject(p.id);
                          setCommandPaletteOpen(false);
                          setCommandQuery('');
                        }}
                        className="flex w-full items-center justify-between rounded-md px-2.5 py-2 text-left hover:bg-slate-100 dark:hover:bg-[#1A1A1A]"
                      >
                        <span className="font-medium text-[#0A0A0A] dark:text-[#F5F5F5]">{p.title}</span>
                        <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
                          {p.code} · {p.vertical}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>

                {(paletteTrailers.length > 0 || paletteScripts.length > 0) && (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div>
                      <div className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">
                        SITE Trailer Cuts ({paletteTrailers.length})
                      </div>
                      <div className="space-y-1">
                        {paletteTrailers.slice(0, 4).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() => {
                              onNavigate('production-trailer');
                              setCommandPaletteOpen(false);
                              setCommandQuery('');
                            }}
                            className="block w-full truncate rounded-md px-2.5 py-1.5 text-left text-[#0A0A0A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                          >
                            {t.title} · {t.lifecycleState}
                          </button>
                        ))}
                      </div>
                    </div>
                    <div>
                      <div className="mb-1.5 font-semibold text-slate-500 dark:text-slate-400">
                        Script Packages ({paletteScripts.length})
                      </div>
                      <div className="space-y-1">
                        {paletteScripts.slice(0, 4).map((s) => (
                          <button
                            key={s.id}
                            type="button"
                            onClick={() => {
                              onNavigate('production-script-engine');
                              setCommandPaletteOpen(false);
                              setCommandQuery('');
                            }}
                            className="block w-full truncate rounded-md px-2.5 py-1.5 text-left text-[#0A0A0A] hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-[#1A1A1A]"
                          >
                            {s.title} · {s.version}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
