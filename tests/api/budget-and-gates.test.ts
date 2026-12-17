import type TestAgent from 'supertest/lib/agent';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aiposStore } from '../../server/store.ts';
import type { ApprovalInboxItem, ProjectSummary, TaskJob, WorkspaceSnapshot } from '../../src/types/aipos.ts';
import { SCRIPT_FIXTURE_INPUTS } from '../fixtures/scripting/inputs.ts';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

let ctx: TestContext;
let owner: TestAgent;

beforeAll(async () => {
  ctx = await createTestApp();
  owner = await setUpOwner(ctx);
});

afterAll(() => ctx.close());

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  await owner.post('/api/workspace/reset');
});

const createProject = async (budget: { budgetCapUsd?: number | null }) =>
  (await owner.post('/api/projects').send({ title: 'Budget Test', division: 'production', vertical: 'movie', ...budget })).body
    .project as ProjectSummary;
const projectNow = async (id: string) => (await owner.get(`/api/projects/${id}`)).body.project as ProjectSummary;
const workspace = async () => (await owner.get('/api/workspace')).body as WorkspaceSnapshot;
const control = (taskId: string, action: string) => owner.post(`/api/tasks/${taskId}/control`).send({ action });

async function newScript(projectId: string): Promise<string> {
  const input = SCRIPT_FIXTURE_INPUTS.find((i) => i.vertical === 'movie')!;
  const res = await owner
    .post('/api/production/scripts/generate')
    .send({ ...input, projectId, providerId: 'demo', lengthCategory: 'medium', durationSeconds: 600 });
  return res.body.scriptPackage.id;
}
const takeover = (scriptId: string) => owner.post(`/api/production/scripts/${scriptId}/director-takeover`);

describe('project budget', () => {
  it.each([
    [{ budgetCapUsd: 0 }, 0],
    [{}, 0],
    [{ budgetCapUsd: null }, 0],
    [{ budgetCapUsd: 20 }, 20],
    [{ budgetCapUsd: 75_000 }, 75_000],
  ])('keeps %o as given, and allows nothing when none is given', async (budget, expected) => {
    expect((await createProject(budget)).budgetCapUsd).toBe(expected);
  });

  it('reserves money once, however often the Director is sent in', async () => {
    const project = await createProject({ budgetCapUsd: 10_000 });
    const script = await newScript(project.id);

    expect((await takeover(script)).status).toBe(200);
    const reserved = (await projectNow(project.id)).reservedUsd;
    const again = await takeover(script);

    expect(reserved).toBeGreaterThan(0);
    expect(again.status).toBe(409);
    expect((await projectNow(project.id)).reservedUsd).toBe(reserved);
  });

  it('checks the money left now, not when the cost was estimated', async () => {
    const sizing = await createProject({ budgetCapUsd: 10_000 });
    await takeover(await newScript(sizing.id));
    const cost = (await projectNow(sizing.id)).reservedUsd;

    const project = await createProject({ budgetCapUsd: cost * 1.5 });
    const scripts = [await newScript(project.id), await newScript(project.id)];
    for (const id of scripts) await owner.post(`/api/production/scripts/${id}/estimate-cost`);
    await takeover(scripts[0]);
    const second = await takeover(scripts[1]);

    expect(second.body.scriptPackage.costEstimate.withinBudget).toBe(false);
    const after = await projectNow(project.id);
    expect(after.reservedUsd).toBeLessThanOrEqual(after.budgetCapUsd);
  });
});

describe('a task waiting for a budget decision', () => {
  let project: ProjectSummary;
  let gate: ApprovalInboxItem;
  let task: TaskJob;

  const decide = (decision: string) => owner.post(`/api/approvals/${gate.id}/decision`).send({ decision });
  const taskNow = async () => (await workspace()).tasks.find((t) => t.id === task.id)!;

  beforeEach(async () => {
    project = await createProject({ budgetCapUsd: 0 });
    const started = await takeover(await newScript(project.id));
    const ws = await workspace();
    task = ws.tasks.find((t) => t.id === started.body.scriptPackage.directorTakeover.dispatchedTaskIds[0])!;
    gate = ws.approvals.find((a) => a.linkedTaskId === task.id)!;
  });

  it('cannot be started around the decision', async () => {
    expect(task.status).toBe('awaiting_approval');
    for (const action of ['resume', 'retry', 'pause', 'cancel', 'retry', 'resume']) {
      expect((await control(task.id, action)).status).toBe(action === 'cancel' ? 200 : 400);
      expect((await taskNow()).status).not.toBe('running');
    }
  });

  it('starts with exactly the extra money approved, and undo takes it back', async () => {
    await decide('approved');
    await decide('approved');
    const extra = gate.estimatedFinancialImpactUsd;
    expect(await projectNow(project.id)).toMatchObject({ budgetCapUsd: extra, reservedUsd: extra });
    expect((await taskNow()).status).toBe('running');

    await decide('pending');
    expect(await projectNow(project.id)).toMatchObject({ budgetCapUsd: 0, reservedUsd: 0 });
    expect((await taskNow()).status).toBe('awaiting_approval');
  });

  it('is stopped when the money is refused', async () => {
    await decide('rejected');
    expect(await projectNow(project.id)).toMatchObject({ budgetCapUsd: 0, reservedUsd: 0 });
    expect(await taskNow()).toMatchObject({ status: 'failed', blocker: 'The additional budget was refused.' });
    expect((await control(task.id, 'retry')).status).toBe(400);
  });

  it('stays cancelled when its budget is approved later', async () => {
    await control(task.id, 'cancel');
    await decide('approved');
    expect((await taskNow()).status).toBe('failed');
  });
});

it('holds work on a Red-rights project until a person clears the rights', async () => {
  for (const action of ['resume', 'retry', 'cancel', 'retry']) await control('tsk-103', action);
  expect((await workspace()).tasks.find((t) => t.id === 'tsk-103')!.status).toBe('failed');

  await owner.post('/api/workspace/reset');
  await owner.post('/api/rights/rt-01/decision').send({ riskState: 'Green', publicationHeld: false, notes: 'Licence on file.' });
  expect((await workspace()).tasks.find((t) => t.id === 'tsk-103')).toMatchObject({ status: 'queued' });
  expect((await control('tsk-103', 'resume')).status).toBe(200);
});

it('lets only those who govern the Brain control its tasks', async () => {
  const editor = await createMember(ctx, 'editor@aipos.test', 'editor', ['proj-movie-01']);

  expect((await editor.post('/api/tasks/tsk-106/control').send({ action: 'cancel' })).status).toBe(404);
  expect((await control('tsk-106', 'resume')).status).toBe(200);
});

it('raises the cap only by the part of an approved amount that does not fit', async () => {
  const before = await projectNow('proj-movie-01');
  await owner.post('/api/approvals/apr-03/decision').send({ decision: 'approved' });
  expect(await projectNow('proj-movie-01')).toMatchObject({
    budgetCapUsd: before.budgetCapUsd,
    reservedUsd: before.reservedUsd + 350,
  });

  await owner.post('/api/approvals/apr-03/decision').send({ decision: 'pending' });
  expect(await projectNow('proj-movie-01')).toMatchObject({ budgetCapUsd: before.budgetCapUsd, reservedUsd: before.reservedUsd });
});

describe('approving a clip for export', () => {
  const approveClip = (agent: TestAgent, id: string) =>
    agent.post(`/api/clipping/candidates/${id}/decision`).send({ status: 'approved' });

  it('is refused while its publication is held, also from the approval inbox', async () => {
    expect((await approveClip(owner, 'clip-cand-03')).status).toBe(409);

    await owner.post('/api/rights/rt-04/decision').send({ riskState: 'Red', publicationHeld: true, notes: '' });
    expect((await approveClip(owner, 'clip-cand-01')).status).toBe(409);
    expect((await owner.post('/api/approvals/apr-04/decision').send({ decision: 'approved' })).status).toBe(409);
    expect((await workspace()).approvals.find((a) => a.id === 'apr-04')!.status).toBe('pending');
  });

  it('needs the Owner when the clip has an Owner approval gate', async () => {
    const manager = await createMember(ctx, 'clips@aipos.test', 'clipping_manager', ['proj-clip-01']);

    expect((await approveClip(manager, 'clip-cand-01')).status).toBe(403);
    expect((await approveClip(owner, 'clip-cand-01')).status).toBe(200);

    const undo = await manager.post('/api/clipping/candidates/clip-cand-01/decision').send({ status: 'pending_review' });
    expect(undo.status).toBe(403);
    expect((await workspace()).approvals.find((a) => a.id === 'apr-04')!.status).toBe('approved');
  });

  it('is taken back when a rights hold is set afterwards', async () => {
    await approveClip(owner, 'clip-cand-01');
    await owner.post('/api/rights/rt-04/decision').send({ riskState: 'Amber', publicationHeld: true, notes: '' });

    const after = await workspace();
    expect(after.clipCandidates.find((c) => c.id === 'clip-cand-01')!.status).toBe('held_rights');
    expect(after.approvals.find((a) => a.id === 'apr-04')!.status).toBe('pending');
  });
});

it('refuses to approve or deliver a campaign item whose assets are missing', async () => {
  const item = (await workspace()).campaignItems.find((c) => c.missingAssetsAlert)!;
  const update = (body: object) => owner.post(`/api/production/campaigns/${item.id}/update`).send(body);

  expect((await update({ approvalStatus: 'approved', status: 'delivered_to_content_team' })).status).toBe(400);
  expect((await update({ approvalStatus: 'approved' })).status).toBe(400);
  expect((await workspace()).campaignItems.find((c) => c.id === item.id)).toEqual(item);
});

it('refuses to approve a trailer while its project is on a rights hold, and takes back an earlier approval', () => {
  // No demo trailer belongs to a project with a rights record, so one is moved there in memory only.
  const trailer = aiposStore.getSnapshot().trailerCuts.find((t) => t.projectId === 'proj-movie-01')!;
  trailer.projectId = 'proj-clip-01';
  const approve = () => aiposStore.advanceTrailerLifecycle(trailer.id, 'Approved');
  expect(approve().trailer?.lifecycleState).toBe('Approved');

  aiposStore.decideRightsRecord('rt-04', 'Green', true, '');

  expect(aiposStore.getSnapshot().trailerCuts.find((t) => t.id === trailer.id)!.lifecycleState).toBe('Rights Review');
  expect(approve().error).toContain('rights hold');
});
