import crypto from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SupabaseFileStorage } from '../../server/storage/supabaseStorage.ts';
import { aiposStore } from '../../server/store.ts';
import { BUCKET, FAKE_SECRET_KEY, startFakeSupabase } from '../helpers/fakeSupabase.ts';
import { createMember, createTestApp, setUpOwner, type TestContext } from '../helpers/testApp.ts';

type Agent = Awaited<ReturnType<typeof setUpOwner>>;

const PROJECT = 'proj-movie-01';
const OTHER_PROJECT = 'proj-doc-01';
const BYTES = Buffer.from('a short scene');

let ctx: TestContext;
let supabase: Awaited<ReturnType<typeof startFakeSupabase>>;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  supabase = await startFakeSupabase();
  ctx = await createTestApp({ storage: new SupabaseFileStorage(supabase.url, FAKE_SECRET_KEY, BUCKET), maxUploadBytes: 1024 });
});

afterEach(async () => {
  await ctx.close();
  await supabase.close();
});

const start = (agent: Agent, name = 'scene 1.txt', sizeBytes = BYTES.length, project = PROJECT) =>
  agent.post(`/api/projects/${project}/assets/uploads`).send({ name, sizeBytes });
/** What the browser does: no cookies, no keys, only the link. */
const put = (url: string, body: Buffer = BYTES) =>
  fetch(url, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream' }, body: new Uint8Array(body) });
const complete = (agent: Agent, ticket: string, project = PROJECT) =>
  agent.post(`/api/projects/${project}/assets/complete`).send({ ticket });

describe('files sent straight to Supabase Storage', () => {
  it('records the file after reading it back, and downloads it through a short-lived link', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);

    const begun = await start(editor, 'Épisode 1 & 2.txt');
    expect((await put(begun.body.uploadUrl)).status).toBe(200);
    const done = await complete(editor, begun.body.ticket);
    const link = await editor.get(`/api/projects/${PROJECT}/assets/${done.body.asset.id}/file`);
    const file = await fetch(link.headers.location);

    expect(JSON.stringify([begun.body, done.body, link.headers])).not.toContain(FAKE_SECRET_KEY);
    expect(done.status).toBe(201);
    expect(done.body.asset).toMatchObject({
      name: 'Épisode 1 & 2.txt',
      version: 'v1',
      sizeBytes: BYTES.length,
      sha256: crypto.createHash('sha256').update(BYTES).digest('hex'),
    });
    expect(done.body.changes.assets[0].id).toBe(done.body.asset.id);
    expect(link.status).toBe(302);
    expect(link.headers['cache-control']).toContain('no-store');
    expect(decodeURIComponent(file.headers.get('content-disposition') ?? '')).toContain('attachment; filename*=UTF-8\'\'Épisode 1 & 2.txt');
    expect(Buffer.from(await file.arrayBuffer())).toEqual(BYTES);
  });

  it('gives out no upload link without write access to the project', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);

    expect((await start(editor, 'x.txt', 5, OTHER_PROJECT)).status).toBe(404);
    expect((await start(viewer)).status).toBe(403);
  });

  it('checks the name and size before giving out a link', async () => {
    const owner = await setUpOwner(ctx);

    expect((await start(owner, 'page.html')).status).toBe(400);
    expect((await start(owner, 'x.txt', 0)).status).toBe(400);
    expect((await start(owner, 'x.txt', 1025)).status).toBe(413);
  });

  it('accepts a ticket only from the same person, for the same project, unaltered', async () => {
    const owner = await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);
    const { ticket, uploadUrl } = (await start(owner)).body;
    await put(uploadUrl);
    const [payload, signature] = ticket.split('.');
    const changed = Buffer.from(Buffer.from(payload, 'base64url').toString().replace('scene 1.txt', 'other.txt')).toString('base64url');

    expect((await complete(editor, ticket)).status).toBe(400);
    expect((await complete(owner, ticket, OTHER_PROJECT)).status).toBe(400);
    expect((await complete(owner, `${changed}.${signature}`)).status).toBe(400);
    expect((await complete(owner, 'nonsense')).status).toBe(400);
    expect((await complete(owner, ticket)).status).toBe(201);
  });

  it('refuses an expired ticket', async () => {
    const owner = await setUpOwner(ctx);
    const { ticket, uploadUrl } = (await start(owner)).body;
    await put(uploadUrl);
    const later = Date.now() + 3 * 60 * 60 * 1000;
    const clock = vi.spyOn(Date, 'now').mockReturnValue(later);

    const res = await complete(owner, ticket);
    clock.mockRestore();

    expect(res.status).toBe(400);
  });

  it('measures the file itself: a bigger, empty or missing one is refused and removed', async () => {
    const owner = await setUpOwner(ctx);

    const big = (await start(owner, 'big.txt', 10)).body;
    await put(big.uploadUrl, Buffer.alloc(2000, 'x'));
    expect((await complete(owner, big.ticket)).status).toBe(413);

    const empty = (await start(owner, 'empty.txt', 10)).body;
    await put(empty.uploadUrl, Buffer.alloc(0));
    expect((await complete(owner, empty.ticket)).status).toBe(400);

    const missing = (await start(owner, 'missing.txt', 10)).body;
    expect((await complete(owner, missing.ticket)).status).toBe(400);

    await vi.waitFor(() => expect(supabase.objects.size).toBe(0));
  });

  it('counts the real size against the project space when the file is recorded', async () => {
    const owner = await setUpOwner(ctx);
    const { ticket, uploadUrl } = (await start(owner)).body;
    await put(uploadUrl);
    // Others fill the project while this file is on its way.
    const { assets } = aiposStore.rawState();
    assets.push({ ...assets[0], id: 'ast-huge', projectId: PROJECT, sizeBytes: 20 * 1024 ** 3 });

    expect((await complete(owner, ticket)).status).toBe(413);
    expect((await start(owner)).status).toBe(413);
    await vi.waitFor(() => expect(supabase.objects.size).toBe(0));
  });

  it('records a file once, however often it is completed, and never deletes it', async () => {
    const owner = await setUpOwner(ctx);
    const { ticket, uploadUrl } = (await start(owner)).body;
    await put(uploadUrl);

    const replies = await Promise.all([complete(owner, ticket), complete(owner, ticket)]);
    const again = await complete(owner, ticket);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(replies.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(again.status).toBe(409);
    expect((await put(uploadUrl, Buffer.from('replaced'))).ok).toBe(false);
    expect([...supabase.objects.values()]).toEqual([BYTES]);
  });

  it('removes the file when its record could not be saved', async () => {
    const owner = await setUpOwner(ctx);
    const { ticket, uploadUrl } = (await start(owner)).body;
    await put(uploadUrl);
    vi.spyOn(ctx.database.db, 'transaction').mockRejectedValueOnce(new Error('database unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    expect((await complete(owner, ticket)).status).toBe(500);
    await vi.waitFor(() => expect(supabase.objects.size).toBe(0));
  });

  it('does not take file bytes through the server', async () => {
    const owner = await setUpOwner(ctx);

    const res = await owner
      .post(`/api/projects/${PROJECT}/assets`)
      .set('Content-Type', 'application/octet-stream')
      .set('X-AIPOS-File-Name', 'x.txt')
      .send(BYTES);

    expect(res.status).toBe(400);
  });
});

it('refuses a publishable key or a plain http address', () => {
  expect(() => new SupabaseFileStorage('https://x.supabase.co', 'sb_publishable_abc', BUCKET)).toThrow(/secret key/);
  expect(() => new SupabaseFileStorage('http://x.supabase.co', FAKE_SECRET_KEY, BUCKET)).toThrow(/https/);
});
