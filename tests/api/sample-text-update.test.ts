import { and, eq } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { workspaceMember, workspaceRecord } from '../../server/db/schema.ts';
import { OLD_SAMPLE_TEXT, withCurrentSampleText } from '../../server/demoContentUpdate.ts';
import { WorkspacePersistence } from '../../server/persistence/workspaceState.ts';
import { createFreshSeed } from '../../server/store.ts';
import { ALL_AGENTS, STUDIO_DIVISIONS } from '../../src/data/aiStudio.ts';
import { createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

const texts = (value: unknown): string[] => {
  if (typeof value === 'string') return [value];
  if (value === null || typeof value !== 'object') return [];
  return Object.values(value).flatMap(texts);
};

describe('sample content describes an AI studio', () => {
  it('has no invented staff, crew or filming left in new workspaces', () => {
    const { roles: _roles, ...content } = createFreshSeed();
    const left = texts(content).filter(
      (t) =>
        OLD_SAMPLE_TEXT.has(t) ||
        /Okonkwo|Balogun|Eze \(|Nwosu|Adeosun|Mariama|Writers Room|Squad|\bBTS\b|\bcrew\b|wardrobe|stunt/i.test(t)
    );

    expect(left).toEqual([]);
  });

  it('never replaces a text with another text that would be replaced again', () => {
    expect([...OLD_SAMPLE_TEXT.values()].filter((t) => OLD_SAMPLE_TEXT.has(t))).toEqual([]);
  });

  it('assigns every sample task to an agent shown on the AI Departments screen, or to the Owner', () => {
    const unknown = createFreshSeed().tasks.filter(
      (t) => t.assignee !== 'Product Owner' && !ALL_AGENTS.some((a) => t.assignee.startsWith(a.name))
    );

    expect(unknown.map((t) => t.assignee)).toEqual([]);
  });

  it('lists the 31 blueprint divisions once each, in order', () => {
    expect(STUDIO_DIVISIONS.map((d) => d.no)).toEqual(Array.from({ length: 31 }, (_, i) => i + 1));
  });

  it('returns the same object when nothing is replaced', () => {
    const record = { title: 'My film', nested: { list: ['a', 1, null] } };

    expect(withCurrentSampleText(record)).toBe(record);
  });
});

describe('a workspace saved before the rewrite', () => {
  let ctx: TestContext;

  beforeEach(async () => {
    ctx = await createTestApp();
  });

  afterEach(() => ctx.close());

  it('shows the new sample texts and keeps what a person wrote', async () => {
    await setUpOwner(ctx);
    const { db } = ctx.database;
    const [member] = await db.select({ workspaceId: workspaceMember.workspaceId }).from(workspaceMember);
    const project = and(eq(workspaceRecord.collection, 'projects'), eq(workspaceRecord.id, 'proj-movie-01'));
    const [row] = await db.select({ data: workspaceRecord.data }).from(workspaceRecord).where(project);
    const written = 'Tunde Balogun (Production Manager) is a character in my story';
    const old = { ...(row.data as object), manager: 'Tunde Balogun (Production Manager)', summary: written };
    await db.update(workspaceRecord).set({ data: old }).where(project);

    const loaded = await new WorkspacePersistence(db, member.workspaceId, createFreshSeed).current();
    const shown = loaded.state.projects.find((p) => p.id === 'proj-movie-01');

    expect(shown?.manager).toBe('Production Manager Agent (AI)');
    expect(shown?.summary).toBe(written);
  });
});
