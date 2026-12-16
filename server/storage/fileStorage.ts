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

/** Storage whose bytes pass through this server. */
export interface ServerFileStorage {
  readonly kind: 'local';
  /** Stores a stream under a new key; rejects with FileTooLargeError past maxBytes. Keeps nothing on failure. */
  receive(source: Readable, maxBytes: number): Promise<StoredFile>;
  open(key: string): Readable;
  remove(key: string): Promise<void>;
}

/** Storage that browsers reach through short-lived links. */
export interface DirectFileStorage {
  readonly kind: 'direct';
  /** Where browsers connect to, for the content security policy. */
  readonly browserOrigin: string;
  /** A link that can store one file under `key`, once. */
  createUploadUrl(key: string): Promise<string>;
  /** Reads the stored file to measure it. Null when it is not there; FileTooLargeError past maxBytes. */
  inspect(key: string, maxBytes: number): Promise<StoredFile | null>;
  createDownloadUrl(key: string, fileName: string): Promise<string>;
  remove(key: string): Promise<void>;
}

export type FileStorage = ServerFileStorage | DirectFileStorage;

export class FileTooLargeError extends Error {}

const KEY = /^[0-9a-f-]{36}$/;

/** Files on local disk. Names are random, so a file is never overwritten and user input never forms a path. */
export class LocalFileStorage implements ServerFileStorage {
  readonly kind = 'local';

  constructor(private readonly dir: string) {}

  private pathOf(key: string): string {
    if (!KEY.test(key)) throw new Error('Not a stored file key.');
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

  open(key: string): Readable {
    return fs.createReadStream(this.pathOf(key));
  }

  async remove(key: string): Promise<void> {
    await fs.promises.rm(this.pathOf(key), { force: true });
  }
}
