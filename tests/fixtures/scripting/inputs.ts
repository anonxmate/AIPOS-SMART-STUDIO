import type { ProductionVertical } from '../../../src/types/aipos.ts';

/**
 * Fixed inputs for the scripting golden fixtures (ADR 0005).
 * Changing an input invalidates its fixture: re-run `npm run fixtures:scripting`
 * and review the diff before committing.
 */
export interface ScriptFixtureInput {
  vertical: ProductionVertical;
  title: string;
  genreOrStyle: string;
  format: string;
  tone: string;
  targetLength: string;
  sparkPrompt: string;
  leadAgentTeam: string;
}

export const SCRIPT_FIXTURE_INPUTS: readonly ScriptFixtureInput[] = [
  {
    vertical: 'movie',
    title: 'Lagos Midnight Express',
    genreOrStyle: 'Crime Thriller',
    format: 'Feature Film',
    tone: 'Cinematic Suspense',
    targetLength: '10–15 min Pilot',
    sparkPrompt: 'A night-shift train driver discovers the last carriage is carrying something the city wants buried.',
    leadAgentTeam: 'Head Story & Script Director + Deep Research Team',
  },
  {
    vertical: 'documentary',
    title: 'Sahel Solar Corridors',
    genreOrStyle: 'Technology',
    format: 'Feature Documentary',
    tone: 'Investigative',
    targetLength: '20 min Episode',
    sparkPrompt: 'How solar micro-grids are changing market towns across the Sahel, told through engineers and traders.',
    leadAgentTeam: 'Documentary Research & Verification Desk',
  },
  {
    vertical: 'cartoon',
    title: 'Tortoise and the Rain Drum',
    genreOrStyle: 'African Folklore',
    format: 'Episode',
    tone: 'Playful Adventure',
    targetLength: '7 min Episode',
    sparkPrompt: 'Clever Tortoise borrows the sky drum to make it rain, but forgets how to stop the storm.',
    leadAgentTeam: 'Animation Story Room',
  },
  {
    vertical: 'real-estate',
    title: 'Victoria Island Waterfront Horizon',
    genreOrStyle: 'Waterfront Development',
    format: 'Mini-Doc',
    tone: 'Analytical',
    targetLength: '8 min Feature',
    sparkPrompt: 'A proposed waterfront tower: the parcel, the access roads, the flood risk and what buyers should verify.',
    leadAgentTeam: 'Real Estate Intelligence Unit',
  },
  {
    vertical: 'faceless',
    title: 'Why Lagos Traffic Never Ends',
    genreOrStyle: 'Explainer',
    format: 'YouTube Long-Form',
    tone: 'Curious and Clear',
    targetLength: '6 min Video',
    sparkPrompt: 'Explain the road-network bottlenecks behind Lagos traffic using only public, dated sources.',
    leadAgentTeam: 'Faceless Channel Production Desk',
  },
];
