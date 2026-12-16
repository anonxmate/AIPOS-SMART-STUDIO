import crypto from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { ensureWorkspace } from '../../server/access/directory.ts';
import { openDatabase, type DatabaseHandle } from '../../server/db/client.ts';
import { WorkspaceConflictError, WorkspacePersistence, type WorkspaceView } from '../../server/persistence/workspaceState.ts';
import { createFreshSeed } from '../../server/store.ts';

/** CI also runs this file against a real PostgreSQL, where the two saves truly overlap. */
let database: DatabaseHandle;

beforeAll(async () => {
  database = await openDatabase(process.env.TEST_DATABASE_URL || 'memory://');
});

afterAll(() => database.close());

const rename = (view: WorkspaceView, title: string) => {
  const state = structuredClone(view.state);
  state.projects[0].title = title;
  return { ...view, state, audit: [] };
};

it('lets exactly one of two simultaneous saves through, every time', async () => {
  const id = `ws-${crypto.randomUUID()}`;
  await ensureWorkspace(database.db, id, 'Versions test');
  const a = new WorkspacePersistence(database.db, id, createFreshSeed);
  const b = new WorkspacePersistence(database.db, id, createFreshSeed);
  await Promise.all([a.current(), b.current()]); // both find it empty and seed it

  for (let round = 0; round < 8; round += 1) {
    const [viewA, viewB] = await Promise.all([a.current(), b.current()]);
    expect(viewA.contentVersion).toBe(viewB.contentVersion);

    const results = await Promise.allSettled([a.save(rename(viewA, `A${round}`), true), b.save(rename(viewB, `B${round}`), true)]);

    const winner = results.findIndex((r) => r.status === 'fulfilled');
    expect(results.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect((results[1 - winner] as PromiseRejectedResult).reason).toBeInstanceOf(WorkspaceConflictError);
    for (const server of [a, b]) expect((await server.current()).state.projects[0].title).toBe(`${'AB'[winner]}${round}`);
  }
});
