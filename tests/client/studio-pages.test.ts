import { describe, expect, it } from 'vitest';
import { NAV_GROUPS, screenTitle } from '../../src/components/layout/navigation.ts';
import { ALL_AGENTS, STUDIO_DIVISIONS } from '../../src/data/aiStudio.ts';
import { PLAN_PAGES } from '../../src/data/planPages.ts';
import { routeFromPath } from '../../src/lib/appRoute.ts';
import type { ScreenId } from '../../src/types/aipos.ts';

const menu = NAV_GROUPS.flatMap((g) => g.items.map((item) => item.id));

describe('every part of the blueprint can be found', () => {
  it('gives every active division a page; 24 and 25 are paused and 27 is deferred', () => {
    expect(STUDIO_DIVISIONS.filter((d) => !d.screen).map((d) => d.no)).toEqual([24, 25, 27]);
  });

  it('has every division, agent and planned page in the menu', () => {
    const linked = [
      ...STUDIO_DIVISIONS.flatMap((d) => d.screen ?? []),
      ...ALL_AGENTS.flatMap((a) => a.screen ?? []),
      ...(Object.keys(PLAN_PAGES) as ScreenId[]),
      ...Object.values(PLAN_PAGES).flatMap((p) => p.today?.screen ?? []),
    ];

    expect(linked.filter((id) => !menu.includes(id))).toEqual([]);
  });

  it('lists each page once, with a working address and a title', () => {
    expect(new Set(menu).size).toBe(menu.length);
    for (const id of menu) {
      expect(routeFromPath(id === 'command-centre' ? '/' : `/${id}`)?.screen).toBe(id);
      expect(screenTitle(id)).not.toBe(id);
    }
  });

  it('shows the same status and number on a division page as in the division list', () => {
    for (const division of STUDIO_DIVISIONS) {
      const page = Object.entries(PLAN_PAGES).find(([id]) => id === division.screen)?.[1];
      if (!page?.division) continue;
      expect([page.division, page.status, page.name]).toEqual([division.no, division.status, division.name]);
    }
  });
});
