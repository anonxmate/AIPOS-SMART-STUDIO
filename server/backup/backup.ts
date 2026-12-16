import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Readable } from 'node:stream';
import { buffer } from 'node:stream/consumers';
import { promisify } from 'node:util';
import zlib from 'node:zlib';
import type { AssetRecord } from '../../src/types/aipos.ts';
import { openDatabase, type AiposDatabase } from '../db/client.ts';
import { FILE_KEY, type FileStorage } from '../storage/fileStorage.ts';
import { assertCanLoad, dumpDatabase, loadDatabase, type DatabaseDump } from './databaseDump.ts';
import { decryptFile, deriveKey, encryptToFile } from './encryption.ts';

/**
 * A backup is a folder:
 *   backup.json     format, id, time and salt; nothing private
 *   database.enc    every table, the auth secret and the list of files
 *   files/<key>     each uploaded file
 * Everything but backup.json is encrypted with a key made from the passphrase.
 */
const FORMAT = 1;

interface FileEntry {
  key: string;
  sha256: string;
}

interface Contents extends DatabaseDump {
  /** Two-step sign-in secrets are encrypted with it, so without it nobody with two-step could sign in. */
  authSecret: string;
  files: FileEntry[];
  /** Files the database lists that could not be read when the backup was made. */
  missing: string[];
}

interface OpenBackup {
  key: Buffer;
  id: string;
  contents: Contents;
}

const sha256 = (data: Buffer) => crypto.createHash('sha256').update(data).digest('hex');
const gzip = promisify(zlib.gzip);
const gunzip = promisify(zlib.gunzip);

/** Keys become file names, so nothing else may pass as one. */
function assertFileKey(key: string): void {
  if (!FILE_KEY.test(key)) throw new Error('A file in the records has a name that is not a stored file key.');
}

/** The uploaded files a dump lists, from the dump itself so both are from the same moment. */
function filesIn(dump: DatabaseDump): AssetRecord[] {
  const records = dump.tables.find((t) => t.name === 'workspace_record')?.rows ?? [];
  return records
    .map((row) => JSON.parse(row) as { collection: string; data: AssetRecord })
    .filter((r) => r.collection === 'assets' && r.data.sha256)
    .map((r) => r.data);
}

/** Makes a backup, proves it by restoring it into a throwaway database, and only then gives it its name. */
export async function createBackup(options: {
  db: AiposDatabase;
  storage: FileStorage;
  authSecret: string;
  passphrase: string;
  /** Folder that holds all backups. */
  folder: string;
}): Promise<{ folder: string; files: number; missing: string[] }> {
  const id = crypto.randomUUID();
  const salt = crypto.randomBytes(16);
  const key = deriveKey(options.passphrase, salt);
  const createdAt = new Date().toISOString();
  const folder = path.join(options.folder, `aipos-${createdAt.slice(0, 19).replace(/:/g, '-')}-${id.slice(0, 8)}`);
  const unfinished = `${folder}.unfinished`;
  await fs.promises.mkdir(path.join(unfinished, 'files'), { recursive: true });
  try {
    const dump = await dumpDatabase(options.db);
    const files: FileEntry[] = [];
    const missing: string[] = [];
    for (const asset of filesIn(dump)) {
      assertFileKey(asset.storageKey);
      const data = await options.storage.read(asset.storageKey).then((s) => s && buffer(s));
      if (!data || sha256(data) !== asset.sha256) {
        missing.push(`${asset.name} (${asset.version})`);
        continue;
      }
      await encryptToFile(Readable.from([data]), path.join(unfinished, 'files', asset.storageKey), key, `${id}/${asset.storageKey}`);
      files.push({ key: asset.storageKey, sha256: asset.sha256 as string });
    }
    const contents: Contents = { ...dump, authSecret: options.authSecret, files, missing };
    const packed = await gzip(JSON.stringify(contents));
    await encryptToFile(Readable.from([packed]), path.join(unfinished, 'database.enc'), key, `${id}/database`);
    const about = { format: FORMAT, id, createdAt, salt: salt.toString('base64') };
    await fs.promises.writeFile(path.join(unfinished, 'backup.json'), `${JSON.stringify(about, null, 2)}\n`, { mode: 0o600 });

    await verifyBackup(unfinished, options.passphrase);
    await fs.promises.rename(unfinished, folder);
    return { folder, files: files.length, missing };
  } catch (err) {
    await fs.promises.rm(unfinished, { recursive: true, force: true });
    throw err;
  }
}

async function openBackup(folder: string, passphrase: string): Promise<OpenBackup> {
  const about = JSON.parse(await fs.promises.readFile(path.join(folder, 'backup.json'), 'utf8')) as {
    format: number;
    id: string;
    salt: string;
  };
  if (about.format !== FORMAT) throw new Error('This backup was made in a format this version does not know.');
  const key = deriveKey(passphrase, Buffer.from(about.salt, 'base64'));
  const packed = await decryptFile(path.join(folder, 'database.enc'), key, `${about.id}/database`)
    .then(buffer)
    .catch((err: unknown) => {
      throw new Error('The passphrase is wrong, or the backup is damaged.', { cause: err });
    });
  const contents = JSON.parse((await gunzip(packed)).toString('utf8')) as Contents;
  contents.files.forEach((f) => assertFileKey(f.key));
  return { key, id: about.id, contents };
}

async function readFileEntry(folder: string, { key, id }: OpenBackup, entry: FileEntry): Promise<Buffer> {
  const data = await decryptFile(path.join(folder, 'files', entry.key), key, `${id}/${entry.key}`).then(buffer);
  if (sha256(data) !== entry.sha256) throw new Error(`File ${entry.key} in the backup does not match its checksum.`);
  return data;
}

/** Restores the database into memory, compares every row, and checks every file. Changes nothing. */
export async function verifyBackup(folder: string, passphrase: string): Promise<{ files: number; missing: string[] }> {
  const backup = await openBackup(folder, passphrase);
  const scratch = await openDatabase('memory://');
  try {
    await loadDatabase(scratch.db, backup.contents);
    const again = await dumpDatabase(scratch.db);
    if (JSON.stringify(again.tables) !== JSON.stringify(backup.contents.tables)) {
      throw new Error('The restored database differs from the backup.');
    }
  } finally {
    await scratch.close();
  }
  for (const entry of backup.contents.files) await readFileEntry(folder, backup, entry);
  return { files: backup.contents.files.length, missing: backup.contents.missing };
}

/** Puts a backup into an empty database and its files into storage. Returns the auth secret the app must use. */
export async function restoreBackup(options: {
  from: string;
  passphrase: string;
  db: AiposDatabase;
  storage: FileStorage;
  /** Last chance to stop before anything is written. */
  beforeWriting?: (authSecret: string) => void;
}): Promise<{ authSecret: string; files: number; missing: string[] }> {
  const backup = await openBackup(options.from, options.passphrase);
  const { contents } = backup;
  await assertCanLoad(options.db, contents);
  options.beforeWriting?.(contents.authSecret);
  // Files first: if one fails, the database is still empty and the restore can simply be run again.
  for (const entry of contents.files) {
    const data = await readFileEntry(options.from, backup, entry);
    const present = await options.storage.read(entry.key).then((s) => s && buffer(s));
    if (!present) await options.storage.write(entry.key, data);
    else if (sha256(present) !== entry.sha256) throw new Error(`Storage already holds a different file named ${entry.key}.`);
  }
  await loadDatabase(options.db, contents);
  return { authSecret: contents.authSecret, files: contents.files.length, missing: contents.missing };
}
