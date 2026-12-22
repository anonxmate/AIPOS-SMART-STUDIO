import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_WORKSPACE_ID } from '../../server/access/directory.ts';
import { removeSampleData } from '../../server/persistence/removeSampleData.ts';
import { createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

let ctx: TestContext;

afterEach(async () => {
  await ctx.close();
});

describe('a new workspace without sample data', () => {
  beforeEach(async () => {
    vi.stubEnv('AIPOS_SAMPLE_DATA', '');
    ctx = await createTestApp();
  });

  it('starts empty, keeping only the list of tools', async () => {
    const owner = await setUpOwner(ctx);

    const { body } = await owner.get('/api/workspace');

    expect(body.projects).toEqual([]);
    expect(body.scriptPackages).toEqual([]);
    expect(body.approvals).toEqual([]);
    expect(body.costLedger).toEqual([]);
    expect(body.resourceTelemetry.storageUsedGb).toBe(0);
    expect(body.providers.length).toBeGreaterThan(0);
  });

  it('marks a project someone creates as real work', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner.post('/api/projects').send({ title: 'First episode', division: 'production', vertical: 'faceless' });

    expect(res.body.project.isDemo).toBe(false);
  });
});

describe('removing the sample data from a saved workspace', () => {
  beforeEach(async () => {
    ctx = await createTestApp();
  });

  it('counts first, then removes only the samples and keeps what people made', async () => {
    const owner = await setUpOwner(ctx);
    const own = (await owner.post('/api/projects').send({ title: 'Kept', division: 'production', vertical: 'faceless' })).body.project;
    await owner.post(`/api/production/scripts/scp-movie-01/shots`).send({});

    const counted = await removeSampleData(ctx.database.db, DEFAULT_WORKSPACE_ID, false);
    const unchanged = (await owner.get('/api/workspace')).body.projects.length;
    const removed = await removeSampleData(ctx.database.db, DEFAULT_WORKSPACE_ID, true);
    const after = (await owner.get('/api/workspace')).body;
    const audit = (await owner.get('/api/workspace')).body.auditEvents.map((e: { action: string }) => e.action);

    expect(unchanged).toBeGreaterThan(1);
    expect(removed).toEqual(counted);
    expect(after.projects.map((p: { id: string }) => p.id)).toEqual([own.id]);
    expect(after.planSteps.every((s: { projectId: string }) => s.projectId === own.id)).toBe(true);
    expect(after.shots).toEqual([]);
    expect(after.scriptPackages).toEqual([]);
    expect(after.providers.length).toBeGreaterThan(0);
    expect(audit).toContain('SAMPLE_DATA_REMOVED');
    expect(await removeSampleData(ctx.database.db, DEFAULT_WORKSPACE_ID, true)).toEqual({ removed: 0, kept: removed.kept });
  });
});

describe('reset on a real workspace', () => {
  it('is refused, so real work cannot be erased', async () => {
    vi.stubEnv('AIPOS_SAMPLE_DATA', '');
    ctx = await createTestApp();
    const owner = await setUpOwner(ctx);
    const own = (await owner.post('/api/projects').send({ title: 'Kept', division: 'production', vertical: 'faceless' })).body.project;

    const res = await owner.post('/api/workspace/reset').send({});

    expect(res.status).toBe(403);
    expect((await owner.get('/api/workspace')).body.projects.map((p: { id: string }) => p.id)).toEqual([own.id]);
    expect((await owner.get('/api/workspace')).body.environmentMode).toBe('REAL_WORK');
  });
});
