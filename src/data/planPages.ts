import type { PlanScreenId, ScreenId } from '../types/aipos';
import type { DivisionStatus } from './aiStudio';

/**
 * Pages for divisions and studio tools of Blueprint v3.0 that are not working yet, or only partly.
 * They show what the blueprint asks for and what exists today, and have no buttons that pretend to work.
 */
export interface PlanPage {
  name: string;
  /** Division number in the blueprint, for pages that are a division. */
  division?: number;
  intro: string;
  status: DivisionStatus;
  sections: { title: string; items: string[] }[];
  /** Blueprint rules this part must keep. */
  rules: string[];
  /** What has to exist first, in plain words. */
  needs: string;
  /** What can be opened today instead. */
  today?: { text: string; label: string; screen: ScreenId };
}

export const PLAN_PAGES: Record<PlanScreenId, PlanPage> = {
  'asset-marketplace': {
    name: 'Marketplace & Commerce',
    division: 20,
    intro: 'Where creators and approved vendors will find, buy, sell, license and reuse production assets. Every listing will come from the studio’s own asset and rights records.',
    status: 'Planned',
    sections: [
      {
        title: 'What can be sold',
        items: ['Characters and personas', 'Environment packs', 'Props', 'Visual styles', 'Voices that may lawfully be licensed', 'Music and audio', 'Templates', 'Workflows', 'Prompt packs', 'Agent configurations', 'Production kits', 'Approved services'],
      },
      {
        title: 'What every listing shows',
        items: ['Creator and owner', 'Where the asset came from', 'Preview', 'Licence, territory and term', 'Exclusivity and restrictions', 'Price', 'Version and support', 'How disputes are settled'],
      },
      {
        title: 'Store and payments',
        items: ['Products and storefronts', 'Orders and digital delivery', 'Payment checks on the server', 'Subscriptions', 'Vendor accounts', 'Refunds and disputes', 'Commissions', 'Sales reports'],
      },
    ],
    rules: [
      'No listing without proof of rights, consent and origin.',
      'All sales go into one finance ledger, shared with every other division.',
      'No real money moves without approved financial controls.',
    ],
    needs: 'The rights records and the finance ledger. The countries you will sell in must also be confirmed.',
    today: { text: 'Your project assets and their rights are already kept in the library.', label: 'Open the asset library', screen: 'library' },
  },
  monetisation: {
    name: 'Monetisation & Business',
    division: 6,
    intro: 'Shows which channels and productions earn money, and where the next income can come from.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Profit per channel and production', 'Sponsorship', 'Affiliate income', 'Licensing', 'Revenue forecasts', 'Value of finished assets', 'Subscription use', 'Financial reports'] },
    ],
    rules: ['Estimated income is always kept apart from money received.', 'No promised views, growth or revenue.'],
    needs: 'Published productions with real results to measure.',
    today: { text: 'Estimated costs and budgets are already tracked.', label: 'Open Cost & Usage', screen: 'cost-usage' },
  },
  marketing: {
    name: 'Marketing & Brand Growth',
    division: 19,
    intro: 'Campaigns for AIPOS and for clients, with virtual influencers and brand ambassadors.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['AIPOS and client campaigns', 'Brand and creative production', 'Advertising', 'Leads', 'Partnerships', 'Virtual influencers', 'Brand ambassador marketplace'] },
    ],
    rules: ['Virtual influencers are original identities, never copies of real people.'],
    needs: 'The commercial base: customers, rights and payments.',
    today: { text: 'Release campaigns for a single film can already be planned.', label: 'Open Anticipation Campaign', screen: 'production-campaign' },
  },
  'ad-network': {
    name: 'Advertising Network',
    division: 21,
    intro: 'A network that brings advertisers and publishers together and serves the ads.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Advertiser portal', 'Publisher portal', 'Ad space inventory', 'Ad serving and matching', 'Pricing and yield', 'Invalid traffic checks', 'Payment reconciliation'] },
    ],
    rules: ['Kept separate from placing ads inside your own productions.'],
    needs: 'Rights, customer identity and the finance ledger. This is a later commercial stage.',
    today: { text: 'Ads inside your own films are a separate tool.', label: 'Open Ad Insertion', screen: 'ad-insertion' },
  },
  affiliate: {
    name: 'Affiliate & Influencer',
    division: 22,
    intro: 'Partnerships with creators and influencers, with fair tracking and commissions.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Affiliate programmes', 'Link and sale tracking', 'Creator partnerships', 'Virtual character campaigns', 'Commissions', 'Fraud checks', 'Payouts', 'Collaboration management'] },
    ],
    rules: ['Commissions and payouts use the shared finance ledger.'],
    needs: 'The marketplace and the finance ledger.',
  },
  customers: {
    name: 'Customers & Subscriptions',
    division: 18,
    intro: 'Everything about a client in one place: accounts, plans, support and sales.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Full customer record', 'Onboarding', 'Account managers', 'Subscriptions and memberships', 'Usage', 'Support tickets', 'Customer success', 'Agencies and large clients', 'Sales pipeline', 'Messages'] },
    ],
    rules: ['One identity per customer across every division.'],
    needs: 'Your decision on whether AIPOS serves one organisation or separate clients.',
  },
  'audience-psychology': {
    name: 'Audience Psychology',
    division: 7,
    intro: 'Helps every script and edit hold attention honestly, and protects children.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Audience needs', 'Curiosity and retention', 'Emotional storytelling', 'Shareability', 'Viewer journey', 'Local culture', 'Child safety', 'Content DNA', 'Viewer satisfaction'] },
    ],
    rules: ['Suggestions come from measured results, never guaranteed virality.'],
    needs: 'Results from published productions.',
    today: { text: 'Scripts already get a viral readiness check, using sample rules.', label: 'Open the script engine', screen: 'production-script-engine' },
  },
  community: {
    name: 'Community & Creators',
    division: 28,
    intro: 'A moderated place for viewers and creators to meet, work together and find opportunities.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Forums', 'Profiles', 'Collaboration', 'Events', 'Feedback', 'Community safety', 'Reputation', 'Opportunities', 'AI community assistant'] },
    ],
    rules: ['Customer support records stay private and separate.'],
    needs: 'Customer accounts.',
  },
  'ai-academy': {
    name: 'Free AI Academy',
    division: 23,
    intro: 'Free learning for everyone, from first lesson to practical work.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Free courses', 'AI tutor', 'Learning paths', 'Practical labs', 'Assessments', 'Student support', 'Free credentials where valid'] },
    ],
    rules: ['Always free: no paid courses, checkout or membership here.'],
    needs: 'A later expansion, after the studio is established.',
    today: { text: 'Teaching AIPOS itself a new skill is already possible with sample logic.', label: 'Open Teach AIPOS', screen: 'brain-teach' },
  },
  'data-reliability': {
    name: 'Data, Storage & Reliability',
    division: 14,
    intro: 'Keeps your projects and files safe, and makes sure they can be recovered.',
    status: 'Partially Implemented',
    sections: [
      { title: 'Working today', items: ['Database for all projects', 'File storage on this computer', 'File versions and checksums', 'Encrypted backup with a tested restore'] },
      { title: 'Still to come', items: ['Background workers', 'Scheduled backups', 'Cloud storage', 'Monitoring', 'Disaster recovery'] },
    ],
    rules: ['Approved originals are never overwritten.'],
    needs: 'Background workers come with the next stage. Nothing goes online until you approve it.',
  },
  'system-monitoring': {
    name: 'System Self-Monitoring',
    division: 29,
    intro: 'Will watch tasks, tools and costs all day, find problems and recover safely.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['24/7 monitoring', 'Finding the cause of problems', 'Safe self-repair', 'Agent and workflow tests', 'Better use of resources', 'Digital twin', 'Incidents', 'Approved improvements'] },
    ],
    rules: ['It can suggest changes to protected rules, never make them.'],
    needs: 'Background workers and real tasks to watch.',
    today: { text: 'Tasks and their sample states are listed with the agents.', label: 'Open AI Departments', screen: 'team-tasks' },
  },
  'future-studios': {
    name: 'Future Studios',
    intro: 'Larger ideas the blueprint keeps for after the main studio works.',
    status: 'Planned',
    sections: [
      { title: 'TV and digital channels', items: ['Several channels', 'Programme schedules', 'Channel identity', 'Episode catalogues', 'Performance'] },
      { title: 'AI radio and audio', items: ['Programmes', 'AI presenters', 'Schedules', 'Music rights', 'Station identity'] },
      { title: 'DIY and practical knowledge', items: ['Practical tutorials', 'Vetted sources', 'Risk warnings', 'Review where safety matters'] },
      { title: 'Farming and planting', items: ['Crop and season guidance', 'Advice by location', 'Teaching material'] },
    ],
    rules: ['Unverified advice is never presented as a guaranteed result.'],
    needs: 'Production, distribution and rights working end to end.',
  },
  ideation: {
    name: 'Ideas & Research',
    intro: 'Finds what is worth making, then checks the facts before a script is written.',
    status: 'Partially Implemented',
    sections: [
      { title: 'What it covers', items: ['Trends', 'Public competitor research', 'Content gaps', 'Scoring opportunities', 'Developing ideas', 'Series and franchise planning', 'Research dossiers', 'Checking claims'] },
    ],
    rules: ['A trend is a lead, not a fact, until it is checked.'],
    needs: 'Approved sources and a background worker for daily research.',
    today: { text: 'Idea prompts are already part of the script engine.', label: 'Open the script engine', screen: 'production-script-engine' },
  },
  storyboard: {
    name: 'Storyboard & Shots',
    intro: 'Turns an approved script into sequences, scenes and numbered shots, ready for generation.',
    status: 'Partially Implemented',
    sections: [
      { title: 'Order of work', items: ['Project', 'Episode', 'Sequence', 'Scene', 'Shot', 'Take'] },
      { title: 'What it covers', items: ['Storyboard frames', 'Framing and camera movement', 'Lighting', 'Character references', 'Place references', 'Prompt for each shot'] },
    ],
    rules: ['A generated take is only a candidate until it is reviewed and approved.'],
    needs: 'Reference images and shot records that can be edited.',
    today: { text: 'Each project has Storyboard and Shot List tabs.', label: 'Open the project library', screen: 'library' },
  },
  'video-generation': {
    name: 'Video Generation',
    intro: 'Where approved shots will be made into video. No video tool is connected yet.',
    status: 'Unavailable',
    sections: [
      { title: 'Tools in order', items: ['1. Google Flow', '2. VidoGrid.ai', '3. Kling AI', '4. HunyuanVideo.org'] },
      { title: 'What it covers', items: ['Text to video', 'Image to video', 'A prompt for each tool', 'Every take recorded', 'Failed takes and retries', 'Cost of each take'] },
    ],
    rules: ['No tool is called live until its account, terms, price and tests are approved.', 'A retry never pays twice.'],
    needs: 'Your Google Flow account, a spending limit and the first episode’s topic.',
    today: { text: 'The status of every tool is in the registry.', label: 'Open Provider Registry', screen: 'provider-registry' },
  },
  'sound-library': {
    name: 'Voice, Sound & Music',
    intro: 'One approved voice for every character, and sound that is cleared for use.',
    status: 'Planned',
    sections: [
      { title: 'Voice', items: ['Fish Audio first, then ElevenLabs', 'One voice profile per character', 'Accent, pace and emotion', 'Pronunciation notes', 'Recorded consent'] },
      { title: 'Sound', items: ['Ambience', 'Sound effects', 'Music cues', 'Sound notes for each shot', 'YouTube Audio Library', 'CapCut Pro audio where the licence allows'] },
    ],
    rules: ['“Royalty-free” uploads by others are not treated as cleared.', 'Canva Pro Music is not used as a film soundtrack without explicit permission.'],
    needs: 'A connected voice tool and licence records for each track.',
    today: { text: 'Voice descriptions are kept with each character.', label: 'Open Characters & Worlds', screen: 'character-universe' },
  },
  'subtitle-studio': {
    name: 'Subtitles & Captions',
    intro: 'Timed subtitles and translations, made as part of the production.',
    status: 'Partially Implemented',
    sections: [
      { title: 'What it covers', items: ['Timed subtitles', 'Speaker names', 'Subtitle files', 'Captions in the picture', 'Translation', 'Sound and music captions', 'Safe areas and styles', 'Spelling and timing checks'] },
    ],
    rules: ['Subtitles follow the final edited audio, not only the script.'],
    needs: 'Finished audio to time against.',
    today: { text: 'Projects already have a subtitle preview.', label: 'Open the project library', screen: 'library' },
  },
  'ad-insertion': {
    name: 'Ad Insertion',
    intro: 'Suggests if and where an ad could fit in your own productions without hurting the story.',
    status: 'Planned',
    sections: [
      { title: 'What it covers', items: ['Whether ads fit at all', 'Number and length of breaks', 'Best places for a break', 'Product placement', 'Disclosure', 'Results and revenue'] },
    ],
    rules: ['No ad is ever added automatically.', 'Children’s content keeps strict ad limits.', 'You can turn ads off for a project, episode or channel.'],
    needs: 'Finished productions and the finance ledger.',
  },
  'design-edit': {
    name: 'Design & Editing',
    intro: 'Prepares organised packages for the tools you already pay for: Canva Pro and CapCut Pro.',
    status: 'Planned',
    sections: [
      { title: 'Canva Pro', items: ['Posters', 'Thumbnails', 'Channel banners', 'Title treatments', 'Lower thirds and chapter cards', 'Maps and charts', 'Social posts'] },
      { title: 'CapCut Pro', items: ['Approved shots in order', 'Dialogue and narration', 'Licensed music and effects', 'Subtitle files', 'Titles and graphics', 'Export settings'] },
    ],
    rules: ['Original files and older edits are never overwritten.', 'The licence of every design element and track is checked.'],
    needs: 'Approved takes, voice files and an export step.',
  },
};

export function isPlanScreen(screen: ScreenId): screen is PlanScreenId {
  return screen in PLAN_PAGES;
}
