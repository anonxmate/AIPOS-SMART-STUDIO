/**
 * The first sample content described a studio run by people: invented staff names, crew and
 * filmed footage. Blueprint v3.0 says AIPOS is an AI studio whose roles are AI agents by default,
 * so the sample content was rewritten. Workspaces saved before that still hold the old wording.
 *
 * Saved records are corrected as they are read: only a text that is exactly one of the old sample
 * texts below is replaced, so nothing a person wrote is touched. The stored row changes the next
 * time the workspace is saved.
 */
const OWNER = 'Product Owner';
const PRODUCTION_MANAGER = 'Production Manager Agent (AI)';
const CLIPPING_MANAGER = 'Clipping Manager Agent (AI)';
const RESEARCHER = 'Research & Fact-Check Agent (AI)';
const NARRATOR = 'Narrator (AI voice, sourced claim)';

export const OLD_SAMPLE_TEXT: ReadonlyMap<string, string> = new Map([
  // Invented staff
  ['Adaeze Okonkwo (Owner)', OWNER],
  ['Tunde Balogun (Production Manager)', PRODUCTION_MANAGER],
  ['Chidi Eze (Production Manager)', PRODUCTION_MANAGER],
  ['Ngozi Nwosu (Clipping Manager)', CLIPPING_MANAGER],
  ['Kemi Adeosun (Researcher)', RESEARCHER],
  ['Researcher / Owner', 'Core Brain Curator Agent (AI)'],
  ['Editor Team', 'Subtitle & Caption Agent (AI)'],
  ['Editor / Creative Team', 'Trailer Director Agent (AI)'],
  ['Content Delivery Team', 'Channel Operations Agent (AI)'],
  ['Researcher / Knowledge Curator', 'Core Brain Curator Agent (AI)'],
  ['Autonomous Production Agent', 'Continuity & Quality Agent (AI)'],
  ['Autonomous Clipping Agent', CLIPPING_MANAGER],
  ['Voice & Localization Team', 'Voice Director Agent (AI)'],
  ['Autonomous Director (MOVIE)', 'Creative Director Agent (AI)'],
  ['Autonomous Director (DOCUMENTARY)', 'Creative Director Agent (AI)'],
  ['Autonomous Director (CARTOON)', 'Creative Director Agent (AI)'],
  ['Autonomous Director (REAL-ESTATE)', 'Creative Director Agent (AI)'],
  ['Autonomous Director (FACELESS)', 'Creative Director Agent (AI)'],
  ['Head Story & Script Director + Lagos Cultural Research Agent', 'Screenwriter Agent + Research & Fact-Check Agent'],
  ['Documentary Investigative Lead + Primary-Source Verification Agent', 'Screenwriter Agent + Research & Fact-Check Agent'],
  ['Cartoon Canonical Showrunner + Lip-Sync & Cultural Research Agent', 'Screenwriter Agent + Character Director Agent'],
  ['Autonomous Production Director (Movie Unit)', 'Creative Director Agent (Movie)'],
  ['Autonomous Documentary Director', 'Creative Director Agent (Documentary)'],
  ['Autonomous Cartoon & Animation Director', 'Creative Director Agent (Cartoon)'],
  ['Primary-Source Provenance Squad standing by.', 'Research & Fact-Check Agent is next.'],
  ['Canonical Sheet v3.1 & Voice Team ready.', 'Character sheet v3.1 and voice profile ready.'],
  ['Approved by Ngozi Nwosu for Shorts & LinkedIn 4:5 package.', 'Approved by the Owner for Shorts & LinkedIn 4:5 package.'],

  // Filming, crew and on-set wording
  ['Human approval', 'Owner approval'],
  ['Human Approval & Export', 'Owner Approval & Export'],
  ['3 candidates awaiting Clipping Manager sign-off.', '3 candidates awaiting Owner approval.'],
  [
    'Paused by Clipping Manager pending final verification of municipal drone footage licence term.',
    'Paused by the Rights Review Agent until the licence term of the imported aerial source is verified.',
  ],
  [
    '2D/3D hybrid folklore animation preserving canonical character models, signature wardrobe, voice locks, and child-safe ad exclusions.',
    'AI-generated 2D/3D folklore animation with locked character models, costumes and voice profiles, and child-safe ad exclusions.',
  ],
  [
    'High-stakes nocturnal railway thriller set across Mainland and Island Lagos. Testing 104-character continuity intelligence and multi-dialect audio localisation.',
    'AI-generated night railway thriller set across Mainland and Island Lagos. Every role is a virtual actor with a permanent character ID; used to test 104-character continuity and multi-dialect AI voices.',
  ],
  [
    'Investigative documentary tracing utility-scale solar microgrids across Kano, Niamey, and Dakar with full primary-source factual verification.',
    'Faceless AI-narrated documentary on solar microgrids across Kano, Niamey and Dakar. Generated visuals are labelled and every factual claim needs a source.',
  ],
  ['LME_ShootingScript_v4.2.pdf', 'LME_Screenplay_v4.2.pdf'],
  ['Approved Writers Room Script', 'Approved script version'],
  ['Original Studio Master', 'AI-generated sequence master'],
  [
    'Anchored around relentless real-time pressure, Sequence 4–6 intertwines street-level junction mechanics with high-altitude control-room betrayal while keeping 104 cast identity profiles weather- and wardrobe-continuous.',
    'Anchored around relentless real-time pressure, Sequence 4–6 intertwines street-level junction mechanics with high-altitude control-room betrayal while 104 virtual character identities keep the same face, costume and weather from shot to shot.',
  ],
  ['104 permanent cast IDs linked to wardrobe continuity sheets.', '104 permanent character IDs linked to costume reference sheets.'],
  ['Eng. Mariama Diallo (Primary Interview)', NARRATOR],
  [
    '"Storage cost parity in West African mini-grids crossed our threshold in Q2 2026—verified against 14 metered towns."',
    'Storage cost parity in West African mini-grids was crossed in Q2 2026, according to metered records from 14 towns.',
  ],
  ['Clear, unhurried witness dialogue; keep ambient room tone for subtitle clarity.', 'Clear, unhurried AI narration; keep ambience low for subtitle clarity.'],
  ['VERIFIED PRIMARY SOURCE: Signed witness release + dated Q2 2026 operational audit.', 'Sample claim: link the dated Q2 2026 operational audit in the source register before approval.'],
  [
    'Structured purely around audited town telemetry and on-record engineering interviews; zero reconstructed quotes permitted.',
    'Structured purely around audited town telemetry read by an AI narrator; no invented people, interviews or quotes.',
  ],
  ['02 · Human Operations', '02 · Keeping The Lights On'],
  ['Follow local grid operators balancing industrial cold-storage loads.', 'Show how cold-storage loads are balanced, using labelled generated scenes and data graphics.'],
  ['Observational gimbal framing; zero artificial tension cues.', 'Slow generated camera moves; no artificial tension cues.'],

  ['Use Stylized Previs Pass on Complex Stunts', 'Use Stylized Previs Pass on Complex Action'],

  // Campaign
  ['Stage 4: Supporting Promos (Genuine BTS)', 'Stage 4: Making-Of (AI Production Process)'],
  ['Genuine Sound Design & Practical Rain Rig Featurette', 'Making-Of: How AI Built the Rain Sequence'],
  ['Verified Session Audio Mixing Screen Capture', 'Prompt and take history capture (Seq 04)'],
  ['Authenticated Wardrobe Sketch Scans', 'Character reference sheets, first to approved version'],
  [
    'Missing 1 verified audio-session clip; never fabricate behind-the-scenes footage.',
    'Missing the take history capture. Never present generated images as footage from a real set.',
  ],
  [
    'Strict Policy: Uses ONLY authentic production logs and real crew/voice assets.',
    'Shows the real AI process only: prompts, references, takes and edit decisions.',
  ],
  ['Assembled strictly from approved Seq 01 footage — zero fabricated teasers.', 'Assembled only from approved Seq 01 takes; no scenes that are not in the film.'],
  ['Respects Mid-Act 2 Spoiler Ceiling; human Owner sign-off required before content team handoff.', 'Respects Mid-Act 2 Spoiler Ceiling; Owner approval required before the release package is made.'],
  ['Packaged for manual content-team publishing; external auto-posting requires separate auth.', 'Packaged for manual publishing by the Owner; automatic posting is not connected.'],
  ['Content Team Verified Posting Package', 'Verified Release Package'],
]);

/** A saved value with old sample texts replaced. Returns the same object when nothing changed. */
export function withCurrentSampleText<T>(value: T): T {
  if (typeof value === 'string') return (OLD_SAMPLE_TEXT.get(value) ?? value) as T;
  if (Array.isArray(value)) {
    const next = value.map(withCurrentSampleText);
    return next.some((item, i) => item !== value[i]) ? (next as T) : value;
  }
  if (value === null || typeof value !== 'object') return value;
  const entries = Object.entries(value);
  const next = entries.map(([key, item]) => [key, withCurrentSampleText(item)] as const);
  return next.some(([, item], i) => item !== entries[i][1]) ? (Object.fromEntries(next) as T) : value;
}
