import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import { Readable } from 'node:stream';
import { CookieAccessInfo } from 'cookiejar';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { createMember, createTestApp, setUpOwner, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

type Agent = Awaited<ReturnType<typeof setUpOwner>>;

const PROJECT = 'proj-movie-01';
const OTHER_PROJECT = 'proj-doc-01';
const BYTES = Buffer.from('1\n00:00:01,000 --> 00:00:02,000\nHello\n');

let ctx: TestContext;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp({ maxUploadBytes: 1024 });
});

afterEach(async () => {
  await ctx.close();
});

const stored = () => (fs.existsSync(ctx.filesDir) ? fs.readdirSync(ctx.filesDir) : []);

const upload = (agent: Agent, name: string, body: Buffer = BYTES, project = PROJECT) =>
  agent
    .post(`/api/projects/${project}/assets`)
    .set('Content-Type', 'application/octet-stream')
    .set('X-AIPOS-File-Name', encodeURIComponent(name))
    .send(body);

const download = (agent: Agent, assetId: string, project = PROJECT) =>
  agent
    .get(`/api/projects/${project}/assets/${assetId}/file`)
    .buffer(true)
    .parse((res, done) => {
      const chunks: Buffer[] = [];
      res.on('data', (c: Buffer) => chunks.push(c));
      res.on('end', () => done(null, Buffer.concat(chunks)));
    });

describe('project files', () => {
  it('stores an uploaded file with its size and checksum, and gives the same bytes back', async () => {
    await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);

    const res = await upload(editor, 'Épisode 1.srt');
    const back = await download(editor, res.body.asset.id);

    expect(res.status).toBe(201);
    expect(res.body.asset).toMatchObject({
      projectId: PROJECT,
      name: 'Épisode 1.srt',
      type: 'subtitle',
      version: 'v1',
      sizeBytes: BYTES.length,
      sha256: crypto.createHash('sha256').update(BYTES).digest('hex'),
    });
    expect(res.body.changes.assets.map((a: { id: string }) => a.id)).toContain(res.body.asset.id);
    expect(res.body.changes.auditEvents[0].action).toBe('ASSET_UPLOADED');
    expect(back.status).toBe(200);
    expect(back.body).toEqual(BYTES);
    expect(back.headers['content-disposition']).toMatch(/^attachment/);
    expect(back.headers['content-type']).toBe('application/octet-stream');
    expect(back.headers['x-content-type-options']).toBe('nosniff');
  });

  it('keeps every version when a file with the same name is uploaded again', async () => {
    const owner = await setUpOwner(ctx);

    const first = await upload(owner, 'cut.srt', Buffer.from('first'));
    const second = await upload(owner, 'CUT.srt', Buffer.from('second'));

    expect(second.body.asset.version).toBe('v2');
    expect((await download(owner, first.body.asset.id)).body.toString()).toBe('first');
    expect((await download(owner, second.body.asset.id)).body.toString()).toBe('second');
  });

  it('keeps files inside their project', async () => {
    const owner = await setUpOwner(ctx);
    const editor = await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);
    const secret = await upload(owner, 'secret.txt', BYTES, OTHER_PROJECT);
    const before = stored();

    expect((await upload(editor, 'x.txt', BYTES, OTHER_PROJECT)).status).toBe(404);
    expect((await download(editor, secret.body.asset.id, OTHER_PROJECT)).status).toBe(404);
    expect((await download(editor, secret.body.asset.id, PROJECT)).status).toBe(404);
    expect(stored()).toEqual(before);
  });

  it('lets a viewer download but not upload', async () => {
    const owner = await setUpOwner(ctx);
    const viewer = await createMember(ctx, 'viewer@aipos.test', 'viewer', [PROJECT]);
    const asset = (await upload(owner, 'notes.txt')).body.asset;

    expect((await download(viewer, asset.id)).status).toBe(200);
    expect((await upload(viewer, 'mine.txt')).status).toBe(403);
    expect(stored()).toHaveLength(1);
  });

  it('refuses bad names, types, empty files and files over the limit, and stores nothing', async () => {
    const owner = await setUpOwner(ctx);

    for (const name of ['page.html', 'run.exe', 'noextension', '../up.txt', 'a\\b.txt', 'line\nbreak.txt', 'photo\u202Etxt.txt', `${'x'.repeat(200)}.txt`]) {
      expect((await upload(owner, name)).status, name).toBe(400);
    }
    expect((await upload(owner, 'empty.txt', Buffer.alloc(0))).status).toBe(400);
    expect((await upload(owner, 'big.txt', Buffer.alloc(1025))).status).toBe(413);
    expect((await owner.post(`/api/projects/${PROJECT}/assets`).send({ name: 'x.txt' })).status).toBe(415);
    expect(stored()).toEqual([]);
  });

  it('removes the file when its record could not be saved', async () => {
    const owner = await setUpOwner(ctx);
    vi.spyOn(ctx.database.db, 'transaction').mockRejectedValueOnce(new Error('database unavailable'));
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await upload(owner, 'lost.txt');

    expect(res.status).toBe(500);
    await vi.waitFor(() => expect(stored()).toEqual([]));
  });

  it('keeps the file when the save went through but the database connection then failed', async () => {
    const owner = await setUpOwner(ctx);
    const { db } = ctx.database;
    const transaction = db.transaction.bind(db);
    vi.spyOn(db, 'transaction').mockImplementationOnce(async (...args) => {
      await transaction(...args);
      throw new Error('connection lost after commit');
    });
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    const res = await upload(owner, 'kept.txt');
    await new Promise((resolve) => setTimeout(resolve, 100));
    const asset = (await owner.get('/api/collections/assets')).body.items.find((a: { name: string }) => a.name === 'kept.txt');

    expect(res.status).toBe(500);
    expect((await download(owner, asset.id)).body).toEqual(BYTES);
  });

  it('limits how many uploads one person can run at once', async () => {
    const owner = await setUpOwner(ctx);
    let finish!: () => void;
    const gate = new Promise<void>((resolve) => (finish = resolve));
    const receive = LocalFileStorage.prototype.receive;
    const spy = vi.spyOn(LocalFileStorage.prototype, 'receive').mockImplementation(async function (this: LocalFileStorage, ...args) {
      await gate;
      return receive.apply(this, args);
    });

    const running = [1, 2, 3].map((n) => upload(owner, `part${n}.txt`).then((r) => r.status));
    await vi.waitFor(() => expect(spy).toHaveBeenCalledTimes(3));
    const fourth = await upload(owner, 'part4.txt');
    finish();

    expect(fourth.status).toBe(429);
    expect(await Promise.all(running)).toEqual([201, 201, 201]);
    expect((await upload(owner, 'part5.txt')).status).toBe(201);
  });

  it('says not found for DEMO assets, which have no stored file', async () => {
    const owner = await setUpOwner(ctx);

    expect((await download(owner, 'ast-1')).status).toBe(404);
  });

  it('a slow upload does not hold up other changes, and leaves nothing behind when it is dropped', async () => {
    const owner = await setUpOwner(ctx);
    const server = ctx.app.listen(0);
    try {
      const slow = http.request({
        port: (server.address() as AddressInfo).port,
        method: 'POST',
        path: `/api/projects/${PROJECT}/assets`,
        headers: {
          Cookie: owner.jar.getCookies(new CookieAccessInfo('127.0.0.1', '/', false, false)).toValueString(),
          Origin: TEST_ORIGIN,
          'Content-Type': 'application/octet-stream',
          'Content-Length': '1000',
          'X-AIPOS-File-Name': 'slow.txt',
        },
      });
      slow.on('error', () => undefined);
      slow.write('only the start');
      await vi.waitFor(() => expect(stored()).toHaveLength(1));

      const other = await owner.patch(`/api/projects/${PROJECT}/control`).send({ priority: 'high' });
      slow.destroy();

      expect(other.status).toBe(200);
      await vi.waitFor(() => expect(stored()).toEqual([]));
    } finally {
      server.close();
    }
  });
});

describe('LocalFileStorage', () => {
  it('stops at the limit even when the sender does not declare a size', async () => {
    const storage = new LocalFileStorage(ctx.filesDir);

    await expect(storage.receive(Readable.from([Buffer.alloc(600), Buffer.alloc(600)]), 1000)).rejects.toThrow();
    expect(stored()).toEqual([]);
  });

  it('refuses keys that are not its own', async () => {
    const storage = new LocalFileStorage(ctx.filesDir);

    await expect(storage.read('../dev-auth-secret')).rejects.toThrow();
  });
});
