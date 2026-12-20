import type { FeatureStatus, ScreenId } from '../types/aipos';

/**
 * What AIPOS is, as set by Blueprint v3.0: an AI studio run by departments of AI agents, with the
 * Owner approving. This file is the one place the screens take departments, agents, workflows and
 * divisions from. A status says what works in this app today, not what the blueprint plans.
 */

/** Blueprint v3.0 media lifecycle, from idea to learning from results. */
export const MEDIA_WORKFLOW = [
  'Idea',
  'Research',
  'Development',
  'Script',
  'Creative Direction',
  'Characters & Environments',
  'Visual Assets',
  'Video Generation',
  'Voice & Audio',
  'Editing',
  'Subtitles',
  'Quality Control',
  'Trailer',
  'Distribution Package',
  'Performance Learning',
] as const;

export interface AiAgent {
  id: string;
  /** Also the start of `TaskJob.assignee`, which is how a task is matched to its agent. */
  name: string;
  purpose: string;
  tools: string;
  status: FeatureStatus;
  screen?: ScreenId;
}

export interface AiDepartment {
  id: string;
  name: string;
  scope: string;
  agents: AiAgent[];
}

/** Terms every agent works under until its own contract is approved (Blueprint v3.0 section 24). */
export const AGENT_CONTRACT = [
  ['Data it may use', 'Only the project it is assigned to'],
  ['Authority', 'Prepares and suggests. Cannot approve its own work'],
  ['Paid spending', '$0 until the Owner approves a budget'],
  ['Stops when', 'Retries run out, budget is reached, or evidence is missing'],
  ['Passes to', 'Production Manager Agent, then the Owner'],
] as const;

export const AI_DEPARTMENTS: AiDepartment[] = [
  {
    id: 'production-management',
    name: 'Production Management',
    scope: 'Plans the work, watches cost and rights, and brings decisions to the Owner.',
    agents: [
      { id: 'AGT-PM', name: 'Production Manager Agent', purpose: 'Scope, schedule, dependencies, delivery readiness and escalation.', tools: 'Project plan, task queue', status: 'Partially Implemented', screen: 'library' },
      { id: 'AGT-COST', name: 'Cost Controller Agent', purpose: 'Estimates, reservations and hard spending limits.', tools: 'Cost ledger, budget gates', status: 'Implemented (Demo)', screen: 'cost-usage' },
      { id: 'AGT-RIGHTS', name: 'Rights Review Agent', purpose: 'Licences, consent and release holds.', tools: 'Rights register', status: 'Implemented (Demo)', screen: 'quality-rights' },
    ],
  },
  {
    id: 'story',
    name: 'Story & Research',
    scope: 'Turns an idea into a checked, approved script.',
    agents: [
      { id: 'AGT-RES', name: 'Research & Fact-Check Agent', purpose: 'Research dossiers, claim checking and contradictions.', tools: 'Source register', status: 'Partially Implemented', screen: 'production-documentaries' },
      { id: 'AGT-WRT', name: 'Screenwriter Agent', purpose: 'Concepts, scripts, dialogue, narration and revisions.', tools: 'Script engine (Gemini when a key is set)', status: 'Implemented (Demo)', screen: 'production-script-engine' },
      { id: 'AGT-EDT', name: 'Story Editor Agent', purpose: 'Structure, pacing, logic, originality and clarity.', tools: 'Script review and fine-tune', status: 'Implemented (Demo)', screen: 'production-script-engine' },
    ],
  },
  {
    id: 'visual',
    name: 'Creative & Visual Direction',
    scope: 'Decides how the production looks before anything is generated.',
    agents: [
      { id: 'AGT-DIR', name: 'Creative Director Agent', purpose: 'Story vision, genre, emotion and visual direction.', tools: 'Director handover', status: 'Implemented (Demo)', screen: 'production-script-engine' },
      { id: 'AGT-CHR', name: 'Character Director Agent', purpose: 'Virtual actor identities, role assignments and performance notes.', tools: 'Character records', status: 'Partially Implemented', screen: 'character-universe' },
      { id: 'AGT-ENV', name: 'Environment Artist Agent', purpose: 'Locations, props, costumes and their visual references.', tools: 'Environment records', status: 'Planned' },
      { id: 'AGT-SHT', name: 'Shot Planner Agent', purpose: 'Breaks scripts into sequences, scenes and numbered shots.', tools: 'Storyboard and shot list', status: 'Partially Implemented', screen: 'storyboard' },
      { id: 'AGT-CIN', name: 'Cinematographer Agent', purpose: 'Framing, lens, camera movement, lighting and visual continuity.', tools: 'Shot directions', status: 'Planned' },
    ],
  },
  {
    id: 'generation',
    name: 'Generation & Sound',
    scope: 'Creates video, voice and sound with approved tools. No generation tool is connected yet.',
    agents: [
      { id: 'AGT-VID', name: 'Video Generation Agent', purpose: 'Adapts prompts to each tool, records every take and watches failures.', tools: 'Google Flow first, then VidoGrid.ai, Kling, HunyuanVideo.org', status: 'Partially Implemented', screen: 'video-generation' },
      { id: 'AGT-VOC', name: 'Voice Director Agent', purpose: 'Narration, dialogue, delivery and voice continuity.', tools: 'Fish Audio first, then ElevenLabs', status: 'Unavailable', screen: 'sound-library' },
      { id: 'AGT-SND', name: 'Sound & Music Agent', purpose: 'Ambience, effects, music cues and licensed sources.', tools: 'Not chosen', status: 'Planned', screen: 'sound-library' },
    ],
  },
  {
    id: 'finishing',
    name: 'Editing & Quality',
    scope: 'Assembles approved takes and checks them before the Owner sees the final version.',
    agents: [
      { id: 'AGT-PST', name: 'Editor Agent', purpose: 'Prepares the edit package: order, sound, titles and exports.', tools: 'CapCut Pro handoff', status: 'Planned', screen: 'design-edit' },
      { id: 'AGT-SUB', name: 'Subtitle & Caption Agent', purpose: 'Timed subtitles, reading speed and translation.', tools: 'Subtitle preview', status: 'Partially Implemented', screen: 'subtitle-studio' },
      { id: 'AGT-QC', name: 'Continuity & Quality Agent', purpose: 'Character, environment, factual, audio and technical checks.', tools: 'Quality records', status: 'Partially Implemented', screen: 'quality-rights' },
    ],
  },
  {
    id: 'release',
    name: 'Promotion & Channels',
    scope: 'Prepares trailers, clips and release packages. Nothing is published automatically.',
    agents: [
      { id: 'AGT-TRL', name: 'Trailer Director Agent', purpose: 'Trailers and teasers from approved takes, without spoilers.', tools: 'Trailer engine', status: 'Implemented (Demo)', screen: 'production-trailer' },
      { id: 'AGT-CLP', name: 'Clipping Manager Agent', purpose: 'Finds complete moments in authorised long videos.', tools: 'Clipping studio', status: 'Implemented (Demo)', screen: 'clipping-home' },
      { id: 'AGT-GFX', name: 'Graphics & Thumbnail Agent', purpose: 'Posters, thumbnails, title cards and channel branding.', tools: 'Canva Pro handoff', status: 'Planned', screen: 'design-edit' },
      { id: 'AGT-CHN', name: 'Channel Operations Agent', purpose: 'Release calendar, titles, descriptions and results.', tools: 'Faceless channels, campaign calendar', status: 'Partially Implemented', screen: 'production-faceless' },
    ],
  },
  {
    id: 'brain',
    name: 'Core Brain',
    scope: 'Learns from approved sources. Cannot change rules, budgets or permissions.',
    agents: [
      { id: 'AGT-CUR', name: 'Core Brain Curator Agent', purpose: 'Turns submitted courses, documents and links into tested knowledge.', tools: 'Brain Feed Centre', status: 'Implemented (Demo)', screen: 'brain-feeding' },
    ],
  },
];

export const ALL_AGENTS: AiAgent[] = AI_DEPARTMENTS.flatMap((d) => d.agents);

/** Blueprint v3.0 section 16: the song is approved first, then its video is made. */
export const MUSIC_WORKFLOW: { stage: string; work: string }[] = [
  { stage: 'Artist Development', work: 'Virtual artist identity, stage name, sound, audience and visual brand.' },
  { stage: 'Song Concept', work: 'Theme, emotion, genre, tempo, language and creative brief.' },
  { stage: 'Songwriting', work: 'Original lyrics, hook, verses, bridge and originality review.' },
  { stage: 'Composition', work: 'Melody, harmony, instruments, arrangement and stems.' },
  { stage: 'Instrumental', work: 'Generated with an approved music tool, with settings and rights recorded.' },
  { stage: 'Vocals', work: 'Approved voice identity, delivery, emotion, timing and consent.' },
  { stage: 'Mix & Master', work: 'Editing, mixing, mastering and loudness checks.' },
  { stage: 'Audio Approval', work: 'Owner approves the exact master. No video before this.' },
  { stage: 'Music Video', work: 'Concept, storyboard, artist consistency, lip sync and video checks.' },
  { stage: 'Release & Revenue', work: 'Artwork, credits, distribution package, marketing and royalties.' },
];
export const MUSIC_APPROVAL_STAGE = 'Audio Approval';

export const MUSIC_AGENTS = [
  'Music Producer',
  'Artist Development',
  'Music Concept',
  'Songwriter',
  'Composer & Arranger',
  'Music Generation',
  'Vocal Producer',
  'Audio Engineer',
  'Mixing Engineer',
  'Mastering Engineer',
  'Music Quality & Rights',
  'Music Video Director',
  'Release & Distribution',
  'Music Marketing',
] as const;

export const MUSIC_PROVIDERS = [
  { name: 'Google Flow Music', role: 'First choice' },
  { name: 'Suno', role: 'Second choice' },
  { name: 'Udio, Mureka, AIVA', role: 'Specialist options' },
] as const;

export type DivisionStatus = FeatureStatus | 'Paused' | 'Deferred';

export interface StudioDivision {
  no: number;
  name: string;
  does: string;
  status: DivisionStatus;
  screen?: ScreenId;
}

/** The 31 divisions of Blueprint v3.0 section 4, with Divisions 03 and 26 as decided in ADR 0008. */
export const STUDIO_DIVISIONS: StudioDivision[] = [
  { no: 1, name: 'Full Media Production Studio', does: 'Movies, documentaries, cartoons and faceless channels from idea to release package.', status: 'Implemented (Demo)', screen: 'production-home' },
  { no: 2, name: 'AI Production Departments', does: 'AI agents that do the production work, and the tasks they are given.', status: 'Partially Implemented', screen: 'team-tasks' },
  { no: 3, name: 'Music Entertainment', does: 'Virtual artists, original songs, masters and music videos.', status: 'Planned', screen: 'music-entertainment' },
  { no: 4, name: 'Smart Clipping Studio', does: 'Finds complete moments in authorised long videos and makes clips.', status: 'Implemented (Demo)', screen: 'clipping-home' },
  { no: 5, name: 'Social Media & Growth', does: 'Channels, release calendars, titles and audience results.', status: 'Partially Implemented', screen: 'production-faceless' },
  { no: 6, name: 'Monetisation & Business', does: 'Channel profit, sponsorship, licensing and forecasts.', status: 'Planned', screen: 'monetisation' },
  { no: 7, name: 'Audience Psychology', does: 'Curiosity, retention, emotion and child safety.', status: 'Planned', screen: 'audience-psychology' },
  { no: 8, name: 'Research & Fact-Checking', does: 'Sources, claims, contradictions and evidence before a script is approved.', status: 'Partially Implemented', screen: 'production-documentaries' },
  { no: 9, name: 'Ideas, Trends & Opportunities', does: 'Trend watching, content gaps and series planning.', status: 'Partially Implemented', screen: 'ideation' },
  { no: 10, name: 'Production Orchestration', does: 'Plans, queues, retries, handoffs and approvals.', status: 'Partially Implemented', screen: 'library' },
  { no: 11, name: 'Characters, Voices & Assets', does: 'One permanent identity for every character, artist, voice and place.', status: 'Partially Implemented', screen: 'character-universe' },
  { no: 12, name: 'AI Tools & Providers', does: 'Which tools may be used, in what order, at what cost.', status: 'Implemented (Demo)', screen: 'provider-registry' },
  { no: 13, name: 'Governance & Permissions', does: 'Who and what may act, with an audit record.', status: 'Implemented', screen: 'settings' },
  { no: 14, name: 'Data, Storage & Reliability', does: 'Database, files, backups and recovery.', status: 'Partially Implemented', screen: 'data-reliability' },
  { no: 15, name: 'Dashboard & Interaction', does: 'Command centre, project workspaces and notifications.', status: 'Implemented (Demo)', screen: 'command-centre' },
  { no: 16, name: 'Distribution & Release', does: 'Release packages, destinations and delivery checks.', status: 'Partially Implemented', screen: 'production-campaign' },
  { no: 17, name: 'Legal & Rights', does: 'Licences, consent, clearance and release holds.', status: 'Implemented (Demo)', screen: 'quality-rights' },
  { no: 18, name: 'Customers & Subscriptions', does: 'Client accounts, plans and support.', status: 'Planned', screen: 'customers' },
  { no: 19, name: 'Marketing & Brand Growth', does: 'Campaigns, brands and virtual influencers.', status: 'Planned', screen: 'marketing' },
  { no: 20, name: 'Marketplace & Commerce', does: 'Buy, sell and license characters, voices, music and templates, with verified payments.', status: 'Planned', screen: 'asset-marketplace' },
  { no: 21, name: 'Advertising Network', does: 'Advertisers, publishers and ad serving.', status: 'Planned', screen: 'ad-network' },
  { no: 22, name: 'Affiliate & Influencer', does: 'Partnerships, tracking and commissions.', status: 'Planned', screen: 'affiliate' },
  { no: 23, name: 'Free AI Academy', does: 'Free courses, tutor and practical labs.', status: 'Planned', screen: 'ai-academy' },
  { no: 24, name: 'Reserved', does: 'Paused by the Owner.', status: 'Paused' },
  { no: 25, name: 'Reserved', does: 'Paused by the Owner.', status: 'Paused' },
  { no: 26, name: 'Global Intelligence', does: 'Market and world knowledge, as part of the Core Brain.', status: 'Partially Implemented', screen: 'brain-home' },
  { no: 27, name: 'Own AI Models', does: 'Deferred until the studio is established.', status: 'Deferred' },
  { no: 28, name: 'Community & Creators', does: 'Forums, profiles and creator opportunities.', status: 'Planned', screen: 'community' },
  { no: 29, name: 'System Self-Monitoring', does: 'Watches tasks, tools and costs, and recovers safely.', status: 'Planned', screen: 'system-monitoring' },
  { no: 30, name: 'Global Command', does: 'Oversight across every division for the Owner.', status: 'Partially Implemented', screen: 'command-centre' },
  { no: 31, name: 'Security & AI Safety', does: 'Protects accounts, data, agents and payments.', status: 'Partially Implemented', screen: 'settings' },
];
