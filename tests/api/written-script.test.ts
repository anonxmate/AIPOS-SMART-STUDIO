import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { readScriptText } from '../../server/production/scriptText.ts';
import type { ShotRecord } from '../../src/types/aipos.ts';
import { speechSeconds } from '../../src/lib/episodeFiles.ts';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

const PROJECT = 'proj-doc-01';
const KRAKATOA = readFileSync('docs/episodes/krakatoa-1883.txt', 'utf8');

describe('reading a written script', () => {
  it('keeps every scene of the first episode, with its facts and sources', () => {
    const script = readScriptText(KRAKATOA);
    if ('error' in script) throw new Error(script.error);

    expect(script.title).toBe('The Explosion Heard 3,000 Miles Away');
    expect(script.output.scenes).toHaveLength(10);
    expect(script.output.scenes.every((s) => s.dialogueOrNarration && s.videoGenerationPrompt && s.continuityOrFactNote)).toBe(true);
    expect(script.output.scenes.every((s) => speechSeconds(s.dialogueOrNarration) <= 8)).toBe(true); // each line fits its shot
    expect(script.output.researchDossier.researchInsights).toHaveLength(6);
  });

  it('joins wrapped lines, and names a speaker who is not the narrator', () => {
    const script = readScriptText('Title: Rain\nScene: One\nSpeaker: Ade\nSay: Run\nnow!\nShow: A street');
    if ('error' in script) throw new Error(script.error);
    expect(script.output.scenes[0]).toMatchObject({ speakerOrCharacter: 'Ade', dialogueOrNarration: 'Run now!', contextTag: 'dialogue' });
  });

  it.each([
    ['hello', /Line 1: start with a label/],
    ['Title: Rain\nSay: Hi', /Line 2: "Say:" belongs to a scene/],
    ['Title: Rain\nScene: One\nSay: a\nSay: b', /Line 4: "Say:" is there twice/],
    ['Title: Rain', /at least one "Scene:"/],
    ['Title: Rain\nScene: One\nSay: Hi', /Scene 1 \(One\) needs a "Show:"/],
    ['Scene: One\nShow: x', /Add a "Title:"/],
  ])('says what is wrong with %j', (text, message) => {
    expect(readScriptText(text)).toMatchObject({ error: expect.stringMatching(message) });
  });
});

describe('adding a written script', () => {
  let ctx: TestContext;
  let owner: Awaited<ReturnType<typeof setUpOwner>>;

  beforeEach(async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    ctx = await createTestApp();
    owner = await setUpOwner(ctx);
  });
  afterEach(() => ctx.close());

  it('adds it unapproved, and makes shots only after approval', async () => {
    const added = await owner.post('/api/production/scripts/written').send({ projectId: PROJECT, text: KRAKATOA });
    const { id, viralCheck, providerLabel } = added.body.scriptPackage;
    const prepare = () => owner.post(`/api/production/scripts/${id}/shots`).send({ aspectRatio: '9:16' });

    expect(added.status).toBe(200);
    expect(providerLabel).toBe('Written outside AIPOS');
    expect(viralCheck.approvalStatus).not.toMatch(/^approved/);
    expect((await prepare()).status).toBe(400);

    await owner.post(`/api/production/scripts/${id}/fine-tune`).send({ acceptedSuggestionIds: [], customNote: '', approveAsIs: true });
    expect((await prepare()).body.added).toBe(10);
  });

  it('corrects a script as a new version that needs approval, and keeps its shots', async () => {
    const added = await owner.post('/api/production/scripts/written').send({ projectId: PROJECT, text: KRAKATOA });
    const id = added.body.scriptPackage.id;
    const approve = () => owner.post(`/api/production/scripts/${id}/fine-tune`).send({ acceptedSuggestionIds: [], customNote: '', approveAsIs: true });
    const prepare = () => owner.post(`/api/production/scripts/${id}/shots`).send({ aspectRatio: '9:16' });
    const correct = (text: string) => owner.post(`/api/production/scripts/${id}/text`).send({ text });
    await approve();
    const shots = async (): Promise<ShotRecord[]> =>
      (await owner.get('/api/workspace')).body.shots.filter((s: ShotRecord) => s.scriptPackageId === id);
    await prepare();
    const before = await shots();

    const corrected = await correct(KRAKATOA.replace('But there is no battle.', 'There is no battle.'));
    expect(corrected.status).toBe(200);
    expect(corrected.body.scriptPackage.version).not.toBe(added.body.scriptPackage.version);
    expect(corrected.body.scriptPackage.viralCheck.approvalStatus).not.toMatch(/^approved/);
    expect((await prepare()).status).toBe(400);

    await approve();
    expect((await prepare()).body).toMatchObject({ added: 0, updated: 10 });
    const after = await shots();
    expect(after).toHaveLength(10);
    expect(after.map((s) => [s.id, s.prompt])).toEqual(before.map((s) => [s.id, s.prompt]));
    expect(after[0].dialogue).toContain('There is no battle.');

    expect((await correct('Title: Rain\nScene: One\nShow: x')).body.error).toMatch(/same scenes/);
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);
    const outsider = await createMember(ctx, 'outsider@aipos.test', 'editor', ['proj-movie-01']);
    expect((await viewer.post(`/api/production/scripts/${id}/text`).send({ text: KRAKATOA })).status).toBe(403);
    expect((await outsider.post(`/api/production/scripts/${id}/text`).send({ text: KRAKATOA })).status).toBe(404);
  });

  it('refuses people without write access to the project', async () => {
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);
    const outsider = await createMember(ctx, 'outsider@aipos.test', 'editor', ['proj-movie-01']);
    const body = { projectId: PROJECT, text: KRAKATOA };

    expect((await viewer.post('/api/production/scripts/written').send(body)).status).toBe(403);
    expect((await outsider.post('/api/production/scripts/written').send(body)).status).toBe(404);
  });
});
