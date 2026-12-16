import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { Transform, type Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

export interface StoredFile {
  key: string;
  sizeBytes: number;
  sha256: string;
}

interface StoredFiles {
  /** Null when there is no such file. */
  read(key: string): Promise<Readable | null>;
  /** Stores bytes under a known key, for a restore. Never replaces a file. */
  write(key: string, data: Buffer): Promise<void>;
  list(): Promise<{ key: string; storedAt: Date }[]>;
  remove(key: string): Promise<void>;
}

/** Storage whose bytes pass through this server. */
export interface ServerFileStorage extends StoredFiles {
  readonly kind: 'local';
  /** Stores a stream under a new key; rejects with FileTooLargeError past maxBytes. Keeps nothing on failure. */
  receive(source: Readable, maxBytes: number): Promise<StoredFile>;
}

/** Storage that browsers reach through short-lived links. */
export interface DirectFileStorage extends StoredFiles {
  readonly kind: 'direct';
  /** Where browsers connect to, for the content security policy. */
  readonly browserOrigin: string;
  /** A link that can store one file under `key`, once. */
  createUploadUrl(key: string): Promise<string>;
  /** Reads the stored file to measure it. Null when it is not there; FileTooLargeError past maxBytes. */
  inspect(key: string, maxBytes: number): Promise<StoredFile | null>;
  createDownloadUrl(key: string, fileName: string): Promise<string>;
}

export type FileStorage = ServerFileStorage | DirectFileStorage;

export class FileTooLargeError extends Error {}

export const FILE_KEY = /^[0-9a-f-]{36}$/;

/** Files on local disk. Names are random, so a file is never overwritten and user input never forms a path. */
export class LocalFileStorage implements ServerFileStorage {
  readonly kind = 'local';

  constructor(private readonly dir: string) {}

  private pathOf(key: string): string {
    if (!FILE_KEY.test(key)) throw new Error('Not a stored file key.');
    return path.join(this.dir, key);
  }

  async receive(source: Readable, maxBytes: number): Promise<StoredFile> {
    await fs.promises.mkdir(this.dir, { recursive: true });
    const key = crypto.randomUUID();
    const target = this.pathOf(key);
    const hash = crypto.createHash('sha256');
    let sizeBytes = 0;
    const measure = new Transform({
      transform(chunk: Buffer, _encoding, done) {
        sizeBytes += chunk.length;
        if (sizeBytes > maxBytes) {
          done(new FileTooLargeError('File is over the size limit.'));
          return;
        }
        hash.update(chunk);
        done(null, chunk);
      },
    });
    try {
      await pipeline(source, measure, fs.createWriteStream(target, { flags: 'wx', mode: 0o600, flush: true }));
    } catch (err) {
      await this.remove(key);
      throw err;
    }
    return { key, sizeBytes, sha256: hash.digest('hex') };
  }

  async read(key: string): Promise<Readable | null> {
    const file = await fs.promises.open(this.pathOf(key)).catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') return null;
      throw err;
    });
    return file && file.createReadStream();
  }

  async write(key: string, data: Buffer): Promise<void> {
    await fs.promises.mkdir(this.dir, { recursive: true });
    // Under another name until complete, so a stopped restore cannot leave half a file that looks whole.
    const partial = `${this.pathOf(key)}.partial`;
    if (fs.existsSync(this.pathOf(key))) throw new Error(`File ${key} already exists.`);
    await fs.promises.writeFile(partial, data, { mode: 0o600, flush: true });
    await fs.promises.rename(partial, this.pathOf(key));
  }

  async list(): Promise<{ key: string; storedAt: Date }[]> {
    const names = await fs.promises.readdir(this.dir).catch((err: NodeJS.ErrnoException) => {
      if (err.code === 'ENOENT') return [];
      throw err;
    });
    return Promise.all(
      names
        .filter((name) => FILE_KEY.test(name))
        .map(async (key) => ({ key, storedAt: (await fs.promises.stat(this.pathOf(key))).mtime }))
    );
  }

  async remove(key: string): Promise<void> {
    await fs.promises.rm(this.pathOf(key), { force: true });
  }
}
