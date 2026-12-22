import { describe, expect, it } from 'vitest';
import { NAV_GROUPS } from '../../src/components/layout/navigation';
import { GUIDE, SECTION_GUIDE } from '../../src/data/guide';
import { isPlanScreen } from '../../src/data/planPages';

describe('the guide', () => {
  it('explains every menu section', () => {
    expect(NAV_GROUPS.map((g) => g.label).filter((label) => !SECTION_GUIDE[label])).toEqual([]);
  });

  it('explains every page in the menu, either here or on its plan page', () => {
    const missing = NAV_GROUPS.flatMap((g) => g.items)
      .map((item) => item.id)
      .filter((id) => id !== 'guide' && !isPlanScreen(id) && !GUIDE[id]);
    expect(missing).toEqual([]);
  });

  it('gives every page at least one step', () => {
    expect(Object.entries(GUIDE).filter(([, entry]) => !entry?.steps.length)).toEqual([]);
  });
});
