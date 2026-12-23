import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AssetRecord, EpisodeRecord, RightsRecord, ShotRecord } from '../../src/types/aipos.ts';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

type Agent = Awaited<ReturnType<typeof setUpOwner>>;

/** Seeded: an approved script, and one in another project. */
const PROJECT = 'proj-movie-01';
const OTHER_PROJECT = 'proj-doc-01';
const SCRIPT = 'scp-movie-01';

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

const list = async <T>(name: string, agent: Agent = owner): Promise<T[]> =>
  (await agent.get(`/api/collections/${name}?projectId=${PROJECT}`)).body.items;

async function upload(name: string, project = PROJECT): Promise<string> {
  const res = await owner
    .post(`/api/projects/${project}/assets`)
    .set('Content-Type', 'application/octet-stream')
    .set('X-AIPOS-File-Name', name)
    .send(Buffer.from(`bytes of ${name}`));
  return res.body.asset.id;
}

/** Prepares the script's shots and approves one take for each. Answers the shots. */
async function approveEveryShot(): Promise<ShotRecord[]> {
  await owner.post(`/api/production/scripts/${SCRIPT}/shots`).send({});
  for (const shot of await list<ShotRecord>('shots')) {
    const assetId = await upload(`shot-${shot.number}.mp4`);
    const added = await owner.post(`/api/production/shots/${shot.id}/takes`).send({ assetId, tool: 'Google Flow' });
    const take = added.body.shot.takes[0];
    await owner.post(`/api/production/shots/${shot.id}/takes/${take.id}/review`).send({ decision: 'approved' });
  }
  return list<ShotRecord>('shots');
}

const addCut = async (name = 'episode.mp4', agent: Agent = owner) =>
  agent.post(`/api/production/scripts/${SCRIPT}/episode/cuts`).send({ assetId: await upload(name), tool: 'CapCut' });

const reviewCut = (episode: EpisodeRecord, index: number, decision: string, note?: string) =>
  owner.post(`/api/production/episodes/${episode.id}/cuts/${episode.cuts[index].id}/review`).send({ decision, note });

describe('voice tracks', () => {
  it('records an uploaded audio file and labels where it came from', async () => {
    const assetId = await upload('narration.mp3');
    const res = await owner.post(`/api/production/scripts/${SCRIPT}/episode/voice`).send({ assetId, tool: 'ElevenLabs' });
    const asset = (await list<AssetRecord>('assets')).find((a) => a.id === assetId)!;

    expect(res.status).toBe(200);
    expect(res.body.episode.voiceTracks).toHaveLength(1);
    expect(asset.isSyntheticOrProposed).toBe(true);
    expect(asset.provenanceLabel).toContain('ElevenLabs');
  });

  it('refuses a video, a file from another project, and the same file twice', async () => {
    const send = (assetId: string) => owner.post(`/api/production/scripts/${SCRIPT}/episode/voice`).send({ assetId, tool: 'Own recording' });
    const audio = await upload('voice.wav');

    expect((await send(await upload('not-audio.mp4'))).status).toBe(400);
    expect((await send(await upload('elsewhere.mp3', OTHER_PROJECT))).status).toBe(400);
    expect((await send(audio)).status).toBe(200);
    expect((await send(audio)).status).toBe(400);
  });
});

describe('setting a voice track aside', () => {
  const addVoice = async (name: string, tool: string) =>
    (await owner.post(`/api/production/scripts/${SCRIPT}/episode/voice`).send({ assetId: await upload(name), tool })).body.episode as EpisodeRecord;
  const use = (episode: EpisodeRecord, trackId: string, inUse: unknown, agent: Agent = owner) =>
    agent.post(`/api/production/episodes/${episode.id}/voice/${trackId}/use`).send({ inUse });

  it('leaves it out of new cuts and their rights review, and keeps the track', async () => {
    await approveEveryShot();
    await addVoice('wrong.mp3', 'Fish Audio');
    const episode = await addVoice('right.mp3', 'ElevenLabs');
    const [wrong, right] = episode.voiceTracks;

    expect((await use(episode, wrong.id, false)).status).toBe(200);
    const cut = (await addCut()).body.episode as EpisodeRecord;
    await use(episode, wrong.id, true); // later changes do not touch the cut
    await reviewCut(cut, 0, 'approved');

    const rights = (await list<RightsRecord>('rightsRecords')).find((r) => r.assetId === cut.cuts[0].assetId)!;
    expect(cut.voiceTracks).toHaveLength(2);
    expect(cut.cuts[0].voiceTrackIds).toEqual([right.id]);
    expect(rights.sourceOwnership).toContain('voice: ElevenLabs;');
  });

  it('refuses an unknown track, a bad request, and anyone without write access', async () => {
    const episode = await addVoice('narration.mp3', 'ElevenLabs');
    const trackId = episode.voiceTracks[0].id;
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);
    const outsider = await createMember(ctx, 'outsider@aipos.test', 'editor', [OTHER_PROJECT]);

    expect((await use(episode, 'voc-none', false)).status).toBe(400);
    expect((await use(episode, trackId, 'no')).status).toBe(400);
    expect((await use(episode, trackId, false, viewer)).status).toBe(403);
    expect((await use(episode, trackId, false, outsider)).status).toBe(404);
  });
});

describe('episode cuts', () => {
  it('refuses a cut until every shot has an approved take', async () => {
    await owner.post(`/api/production/scripts/${SCRIPT}/shots`).send({});
    const res = await addCut();

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/Still missing: shot 1/);
  });

  it('records the approved takes a cut was made from, and approves it as the export', async () => {
    const shots = await approveEveryShot();
    const added = await addCut();
    const approved = await reviewCut(added.body.episode, 0, 'approved');

    expect(added.body.episode.cuts[0].shotTakeIds).toEqual(shots.map((s) => s.takes[0].id));
    expect(approved.status).toBe(200);
    expect(approved.body.episode.cuts[0].status).toBe('approved');
  });

  it('opens one rights review for an approved export, which only a person clears', async () => {
    await approveEveryShot();
    const added = await addCut();
    const episode = added.body.episode as EpisodeRecord;
    const before = (await list<RightsRecord>('rightsRecords')).length;

    await reviewCut(episode, 0, 'approved');
    await reviewCut(episode, 0, 'candidate');
    await reviewCut(episode, 0, 'approved');
    const opened = (await list<RightsRecord>('rightsRecords')).filter((r) => r.assetId === episode.cuts[0].assetId);

    expect((await list<RightsRecord>('rightsRecords')).length).toBe(before + 1);
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ riskState: 'Amber', humanReviewRequired: true, publicationHeld: false });
    expect(opened[0].reviewedAt).toBeUndefined();

    const cleared = await owner.post(`/api/rights/${opened[0].id}/decision`).send({ riskState: 'Green', publicationHeld: false });
    expect(cleared.body.rightsRecord).toMatchObject({ riskState: 'Green', reviewerName: 'Test Owner' });
  });

  it('keeps the takes of an approved cut approved', async () => {
    const shots = await approveEveryShot();
    const added = await addCut();
    await reviewCut(added.body.episode, 0, 'approved');

    const withdraw = await owner
      .post(`/api/production/shots/${shots[0].id}/takes/${shots[0].takes[0].id}/review`)
      .send({ decision: 'candidate' });

    expect(withdraw.status).toBe(400);
    expect(withdraw.body.error).toMatch(/Cut 1/);
  });

  it('allows one approved cut, and a rejection needs a reason', async () => {
    await approveEveryShot();
    await addCut('first.mp4');
    const second = await addCut('second.mp4');
    const episode = second.body.episode as EpisodeRecord;

    expect((await reviewCut(episode, 1, 'rejected')).status).toBe(400);
    expect((await reviewCut(episode, 0, 'approved')).status).toBe(200);
    expect((await reviewCut(episode, 1, 'approved')).body.error).toMatch(/Cut 1 is already approved/);
  });

  it('lets no one outside the project change its episode', async () => {
    await approveEveryShot();
    const outsider = await createMember(ctx, 'outsider@aipos.test', 'editor', [OTHER_PROJECT]);

    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);

    expect((await outsider.get('/api/workspace')).body.episodes).toEqual([]);
    expect((await addCut('outsider.mp4', outsider)).status).toBe(404);
    expect((await addCut('viewer.mp4', viewer)).status).toBe(403);
  });
});
