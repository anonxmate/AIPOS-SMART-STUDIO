import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { inspect } from 'node:util';
import { sql } from 'drizzle-orm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from '../../server/app.ts';
import { createBackup, restoreBackup, verifyBackup } from '../../server/backup/backup.ts';
import { dumpDatabase, loadDatabase } from '../../server/backup/databaseDump.ts';
import { findUnlistedFiles } from '../../server/backup/unlistedFiles.ts';
import { openDatabase, type DatabaseHandle } from '../../server/db/client.ts';
import { LocalFileStorage } from '../../server/storage/fileStorage.ts';
import { SupabaseFileStorage } from '../../server/storage/supabaseStorage.ts';
import { BUCKET, FAKE_SECRET_KEY, startFakeSupabase } from '../helpers/fakeSupabase.ts';
import { createMember, createTestApp, OWNER, setUpOwner, signIn, TEST_ORIGIN, type TestContext } from '../helpers/testApp.ts';

// Each test starts several databases.
vi.setConfig({ testTimeout: 90_000, hookTimeout: 90_000 });

const PASSPHRASE = 'a long test-only passphrase';
const AUTH_SECRET = 'test-secret-that-is-at-least-32-characters-long';
const PROJECT = 'proj-movie-01';
const FILE = Buffer.from('the only copy of scene four');

let ctx: TestContext;
let work: string;
let target: DatabaseHandle;

beforeEach(async () => {
  vi.stubEnv('GEMINI_API_KEY', '');
  ctx = await createTestApp();
  work = fs.mkdtempSync(path.join(os.tmpdir(), 'aipos-backup-'));
  target = await openDatabase('memory://');
});

afterEach(async () => {
  await target.close();
  await ctx.close();
  fs.rmSync(work, { recursive: true, force: true });
});

type Agent = Awaited<ReturnType<typeof setUpOwner>>;
const upload = async (agent: Agent, name = 'scene 4.txt') =>
  (
    await agent
      .post(`/api/projects/${PROJECT}/assets`)
      .set('Content-Type', 'application/octet-stream')
      .set('X-AIPOS-File-Name', encodeURIComponent(name))
      .send(FILE)
  ).body.asset as { id: string; storageKey: string };

const backup = (overrides = {}) =>
  createBackup({
    db: ctx.database.db,
    storage: new LocalFileStorage(ctx.filesDir),
    authSecret: AUTH_SECRET,
    passphrase: PASSPHRASE,
    folder: work,
    ...overrides,
  });
const restoredFiles = () => new LocalFileStorage(path.join(work, 'restored-files'));
const restore = (from: string, overrides = {}) =>
  restoreBackup({ from, passphrase: PASSPHRASE, db: target.db, storage: restoredFiles(), ...overrides });

describe('backup and restore', () => {
  it('brings everything back on an empty machine: accounts, two-step sign-in, access, content, files, audit', async () => {
    const owner = await setUpOwner(ctx);
    await createMember(ctx, 'editor@aipos.test', 'editor', [PROJECT]);
    const created = await owner.post('/api/projects').send({ title: 'Survives the Fire', division: 'production', vertical: 'movie' });
    const asset = await upload(owner);
    const before = (await owner.get('/api/workspace')).body;

    const made = await backup();
    const back = await restore(made.folder);
    const { app } = await createApp({
      db: target.db,
      storage: restoredFiles(),
      isProduction: false,
      authSecret: back.authSecret,
      baseURL: TEST_ORIGIN,
      trustedOrigins: [TEST_ORIGIN],
      rateLimit: false,
    });

    const ownerAgain = await signIn(app, OWNER.email, OWNER.password, ctx.ownerTotpUri);
    const after = (await ownerAgain.get('/api/workspace')).body;
    expect(after.projects).toEqual(before.projects);
    expect(after.assets).toEqual(before.assets);
    expect(after.projects[0].id).toBe(created.body.project.id);
    const file = await ownerAgain.get(`/api/projects/${PROJECT}/assets/${asset.id}/file`).buffer(true);
    expect(file.body.toString()).toBe(FILE.toString());

    const editor = await signIn(app, 'editor@aipos.test', 'member-password-123');
    expect((await editor.get('/api/workspace')).body.projects.map((p: { id: string }) => p.id)).toEqual([PROJECT]);

    const events = async (db: DatabaseHandle['db']) =>
      Number(((await db.execute(sql`select count(*) as n from audit_event where action = 'ASSET_UPLOADED'`)) as unknown as { rows: { n: string }[] }).rows[0].n);
    expect(await events(target.db)).toBe(1);
    await expect(target.db.execute(sql`delete from audit_event`)).rejects.toThrow();
  });

  it('leaves out signed-in sessions, so nobody is signed in after a restore', async () => {
    await setUpOwner(ctx);
    const made = await backup();
    await restore(made.folder);

    const rows = ((await target.db.execute(sql`select count(*) as n from session`)) as unknown as { rows: { n: string }[] }).rows;
    expect(Number(rows[0].n)).toBe(0);
  });

  it('shows nothing readable on disk', async () => {
    const owner = await setUpOwner(ctx);
    const { storageKey } = await upload(owner);
    const made = await backup();

    const everything = fs
      .readdirSync(made.folder, { recursive: true, withFileTypes: true })
      .filter((e) => e.isFile())
      .map((e) => fs.readFileSync(path.join(e.parentPath, e.name)).toString('latin1'))
      .join('\n');
    for (const secret of [OWNER.email, 'Lagos', AUTH_SECRET, PASSPHRASE, FILE.toString()]) expect(everything).not.toContain(secret);
    expect(fs.existsSync(path.join(made.folder, 'files', storageKey))).toBe(true);
  });

  it('never writes into a database that already has data', async () => {
    const owner = await setUpOwner(ctx);
    await upload(owner);
    const made = await backup();

    await expect(restore(made.folder, { db: ctx.database.db })).rejects.toThrow(/not empty/);
    expect((await owner.get('/api/me')).status).toBe(200);
  });

  it('refuses a wrong passphrase and any damaged or swapped part, and restores nothing', async () => {
    const owner = await setUpOwner(ctx);
    const one = await upload(owner, 'one.txt');
    const two = await upload(owner, 'two.txt');
    const made = await backup();
    const file = (key: string) => path.join(made.folder, 'files', key);

    await expect(restore(made.folder, { passphrase: 'another long passphrase' })).rejects.toThrow(/passphrase/);

    const good = fs.readFileSync(file(one.storageKey));
    fs.writeFileSync(file(one.storageKey), fs.readFileSync(file(two.storageKey)));
    await expect(verifyBackup(made.folder, PASSPHRASE)).rejects.toThrow();
    const bad = Buffer.from(good);
    bad[20] ^= 1;
    fs.writeFileSync(file(one.storageKey), bad);
    await expect(restore(made.folder)).rejects.toThrow();
    fs.rmSync(file(one.storageKey));
    await expect(restore(made.folder)).rejects.toThrow();

    const users = ((await target.db.execute(sql`select count(*) as n from "user"`)) as unknown as { rows: { n: string }[] }).rows;
    expect(Number(users[0].n)).toBe(0);

    fs.writeFileSync(file(one.storageKey), good);
    await expect(restore(made.folder)).resolves.toMatchObject({ files: 2 }); // and it can be run again after a failure
  });

  it('keeps private data out of the error when a row cannot be loaded', async () => {
    await setUpOwner(ctx);
    const dump = await dumpDatabase(ctx.database.db);
    const users = dump.tables.find((t) => t.name === 'user')!;
    users.rows.push(users.rows[0]); // the same account twice

    const error = await loadDatabase(target.db, dump).catch((err: unknown) => err);

    expect(String(error)).toContain('"user"');
    expect(inspect(error, { depth: 10 })).not.toContain(OWNER.email);
  });

  it('refuses a backup made by a different version of the database', async () => {
    await setUpOwner(ctx);
    const made = await backup();
    await target.db.execute(sql`insert into drizzle.__drizzle_migrations (hash, created_at) values ('later', 9999999999999)`);

    await expect(restore(made.folder)).rejects.toThrow(/version/);
  });

  it('says which files it could not include, and still backs up the rest', async () => {
    const owner = await setUpOwner(ctx);
    const lost = await upload(owner, 'lost.txt');
    await upload(owner, 'kept.txt');
    fs.rmSync(path.join(ctx.filesDir, lost.storageKey));

    const made = await backup();

    expect(made.files).toBe(1);
    expect(made.missing).toEqual(['lost.txt (v1)']);
    await expect(restore(made.folder)).resolves.toMatchObject({ files: 1, missing: ['lost.txt (v1)'] });
  });

  it('works with files in Supabase Storage, in both directions', async () => {
    const supabase = await startFakeSupabase();
    const storage = new SupabaseFileStorage(supabase.url, FAKE_SECRET_KEY, BUCKET);
    const owner = await setUpOwner(ctx);
    const { storageKey } = await upload(owner);

    const fromDisk = await backup();
    await restore(fromDisk.folder, { storage });
    expect(supabase.objects.get(storageKey)).toEqual(FILE);

    const fromSupabase = await backup({ storage });
    expect(fromSupabase).toMatchObject({ files: 1, missing: [] });
    await supabase.close();
  });
});

describe('files no record lists', () => {
  it('finds only old ones', async () => {
    const owner = await setUpOwner(ctx);
    await upload(owner);
    const storage = new LocalFileStorage(ctx.filesDir);
    const old = '00000000-0000-4000-8000-000000000001';
    const recent = '00000000-0000-4000-8000-000000000002';
    for (const key of [old, recent]) fs.writeFileSync(path.join(ctx.filesDir, key), 'left over');
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    for (const name of fs.readdirSync(ctx.filesDir)) if (name !== recent) fs.utimesSync(path.join(ctx.filesDir, name), twoDaysAgo, twoDaysAgo);

    expect((await findUnlistedFiles(ctx.database.db, storage)).map((f) => f.key)).toEqual([old]);
  });

});

describe('a local database folder', () => {
  it('can be opened by one process at a time', async () => {
    const location = path.join(work, 'pglite');
    const first = await openDatabase(location);
    await expect(openDatabase(location)).rejects.toThrow(/already open/);
    await first.close();

    const again = await openDatabase(location);
    await again.close();
    fs.writeFileSync(`${location}.lock`, ''); // another process is just taking it
    await expect(openDatabase(location)).rejects.toThrow(/already open/);
    fs.writeFileSync(`${location}.lock`, '999999999'); // left by a process that crashed
    await (await openDatabase(location)).close();
  });
});
