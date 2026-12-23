import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ShotRecord } from '../../src/types/aipos.ts';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

type Agent = Awaited<ReturnType<typeof setUpOwner>>;

/** Seeded: an approved script with Inspector Kolawole in it, and one still waiting for approval. */
const PROJECT = 'proj-movie-01';
const OTHER_PROJECT = 'proj-doc-01';
const APPROVED_SCRIPT = 'scp-movie-01';

let ctx: TestContext;
let owner: Agent;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
  owner = await setUpOwner(ctx);
});

afterEach(async () => {
  await ctx.close();
});

const listShots = async (agent: Agent = owner): Promise<ShotRecord[]> =>
  (await agent.get(`/api/collections/shots?projectId=${PROJECT}`)).body.items;

async function firstShot(): Promise<ShotRecord> {
  await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({});
  return (await listShots())[0];
}

async function uploadFile(name: string, project = PROJECT): Promise<string> {
  const res = await owner
    .post(`/api/projects/${project}/assets`)
    .set('Content-Type', 'application/octet-stream')
    .set('X-AIPOS-File-Name', name)
    .send(Buffer.from(`bytes of ${name}`));
  return res.body.asset.id;
}

const addTake = (shotId: string, assetId: string, agent: Agent = owner) =>
  agent.post(`/api/production/shots/${shotId}/takes`).send({ assetId, tool: 'Google Flow', creditsUsed: 20 });

const review = (shot: ShotRecord, takeIndex: number, decision: string, note?: string) =>
  owner.post(`/api/production/shots/${shot.id}/takes/${shot.takes[takeIndex].id}/review`).send({ decision, note });

describe('preparing shots', () => {
  it('makes one shot for each scene, and no second one when asked again', async () => {
    const scripts = (await owner.get(`/api/collections/scriptPackages?projectId=${PROJECT}`)).body.items;
    const scenes = scripts.find((s: { id: string }) => s.id === APPROVED_SCRIPT).scenes;

    const first = await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({});
    const again = await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({});
    const shots = await listShots();

    expect(first.body.added).toBe(scenes.length);
    expect(again.status).toBe(400);
    expect(shots.map((s) => s.sceneId)).toEqual(scenes.map((s: { id: string }) => s.id));
    expect(shots.map((s) => s.number)).toEqual(scenes.map((_: unknown, i: number) => i + 1));
  });

  it('prepares every shot in the chosen format', async () => {
    await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({ aspectRatio: '9:16' });

    expect((await listShots()).every((s) => s.aspectRatio === '9:16')).toBe(true);
    expect((await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({ aspectRatio: '1:1' })).status).toBe(400);
  });

  it('brings a changed script into its shots, and leaves prompts and takes alone', async () => {
    const shot = await firstShot();
    await addTake(shot.id, await uploadFile('one.mp4'));
    await owner
      .post(`/api/production/shots/${shot.id}/plan`)
      .send({ prompt: 'My own prompt for this shot', durationSec: 6, aspectRatio: '16:9' });
    await owner
      .post(`/api/production/scripts/${APPROVED_SCRIPT}/fine-tune`)
      .send({ acceptedSuggestionIds: [], customNote: 'Open on the rain', approveAsIs: false });

    const res = await owner.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({});
    const [updated] = await listShots();

    expect(res.body).toMatchObject({ added: 0 });
    expect(res.body.updated).toBeGreaterThan(0);
    expect(updated.direction).toContain('Open on the rain');
    expect(updated.scriptVersion).not.toBe(shot.scriptVersion);
    expect(updated).toMatchObject({ prompt: 'My own prompt for this shot', durationSec: 6 });
    expect(updated.takes).toHaveLength(1);
  });

  it('puts the fixed look of a character in the scene into the prompt', async () => {
    const shots = (await firstShot(), await listShots());

    const withInspector = shots.find((s) => `${s.dialogue} ${s.direction}`.toLowerCase().includes('kolawole'));

    expect(withInspector?.prompt).toContain('Inspector Kolawole Adeyemi: Navy transit coat');
  });

  it('refuses a script nobody has approved', async () => {
    const scripts = (await owner.get('/api/collections/scriptPackages')).body.items;
    const waiting = scripts.find(
      (s: { viralCheck: { approvalStatus: string } }) => s.viralCheck.approvalStatus === 'awaiting_user_approval'
    );

    const res = await owner.post(`/api/production/scripts/${waiting.id}/shots`).send({});

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Approve this script/);
  });
});

describe('takes', () => {
  it('keeps the prompt each take was made from when the shot changes later', async () => {
    const shot = await firstShot();
    await addTake(shot.id, await uploadFile('one.mp4'));
    await owner
      .post(`/api/production/shots/${shot.id}/plan`)
      .send({ prompt: 'A slower push-in on the signal box', durationSec: 6, aspectRatio: '9:16' });

    const res = await addTake(shot.id, await uploadFile('two.mp4'));

    expect(res.status).toBe(200);
    expect(res.body.shot.takes.map((t: { number: number; prompt: string; status: string }) => [t.number, t.prompt, t.status])).toEqual([
      [1, shot.prompt, 'candidate'],
      [2, 'A slower push-in on the signal box', 'candidate'],
    ]);
  });

  it('marks the file as AI-made, with its rights still to review', async () => {
    const shot = await firstShot();
    const assetId = await uploadFile('one.mp4');

    const res = await addTake(shot.id, assetId);
    const asset = res.body.changes.assets.find((a: { id: string }) => a.id === assetId);

    expect(asset.isSyntheticOrProposed).toBe(true);
    expect(asset.provenanceLabel).toMatch(/^AI video made with Google Flow .* rights not reviewed$/);
  });

  it('refuses a file that is not a video, is used already, has no bytes, or is from another project', async () => {
    const shot = await firstShot();
    const used = await uploadFile('one.mp4');
    await addTake(shot.id, used);
    const demoVideo = (await owner.get(`/api/collections/assets?projectId=${PROJECT}`)).body.items.find(
      (a: { sha256?: string }) => !a.sha256
    );

    const refused = [used, await uploadFile('notes.txt'), demoVideo.id, await uploadFile('x.mp4', OTHER_PROJECT), 'ast-missing'];

    for (const assetId of refused) expect((await addTake(shot.id, assetId)).status).toBe(400);
    expect((await listShots())[0].takes).toHaveLength(1);
  });

  it('allows one approved take, which locks the shot until the approval is withdrawn', async () => {
    const { id } = await firstShot();
    await addTake(id, await uploadFile('one.mp4'));
    const shot: ShotRecord = (await addTake(id, await uploadFile('two.mp4'))).body.shot;
    const plan = { prompt: 'Something else entirely', durationSec: 8, aspectRatio: '16:9' };

    expect((await review(shot, 0, 'approved')).body.shot.takes[0]).toMatchObject({ status: 'approved', reviewedBy: expect.any(String) });
    expect((await review(shot, 1, 'approved')).status).toBe(400);
    expect((await owner.post(`/api/production/shots/${id}/plan`).send(plan)).status).toBe(400);

    expect((await review(shot, 0, 'candidate')).status).toBe(200);
    expect((await review(shot, 1, 'approved')).status).toBe(200);
  });

  it('needs a reason to reject a take', async () => {
    const { id } = await firstShot();
    const shot: ShotRecord = (await addTake(id, await uploadFile('one.mp4'))).body.shot;

    expect((await review(shot, 0, 'rejected', '  ')).status).toBe(400);
    expect((await review(shot, 0, 'rejected', 'The coat is red')).body.shot.takes[0].reviewNote).toBe('The coat is red');
  });
});

describe('who may work on shots', () => {
  it('hides shots from other projects and refuses people without write access', async () => {
    const shot = await firstShot();
    const assetId = await uploadFile('one.mp4');
    const outsider = await createMember(ctx, 'outsider@aipos.test', 'editor', [OTHER_PROJECT]);
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);

    expect((await outsider.get('/api/workspace')).body.shots).toEqual([]);
    expect((await outsider.get('/api/collections/shots')).body.items).toEqual([]);
    expect((await addTake(shot.id, assetId, outsider)).status).toBe(404);
    expect((await outsider.post(`/api/production/scripts/${APPROVED_SCRIPT}/shots`).send({})).status).toBe(404);
    expect(await listShots(viewer)).toHaveLength((await listShots()).length);
    expect((await addTake(shot.id, assetId, viewer)).status).toBe(403);
  });
});
