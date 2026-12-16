import crypto from 'node:crypto';
import { Readable } from 'node:stream';
import type { ReadableStream } from 'node:stream/web';
import { StorageClient } from '@supabase/storage-js';
import { FILE_KEY, FileTooLargeError, type DirectFileStorage, type StoredFile } from './fileStorage.ts';

const DOWNLOAD_LINK_SECONDS = 60;
/** Covers the whole transfer, so it must allow a big file on a slow line. */
const REQUEST_TIMEOUT_MS = 10 * 60_000;
const LIST_PAGE = 1000;

const isNotFound = (error: { status?: number; statusCode?: string }) => error.status === 404 || error.statusCode === '404';

/** Only the message: the original error can hold a signed link, which must not reach the logs. */
const failure = (error: { message: string }) => new Error(`Supabase Storage: ${error.message}`);

/**
 * Files in a private Supabase Storage bucket. Browsers send and fetch files through short-lived
 * signed links, so file bytes do not pass through our server (Vercel limits requests to 4.5 MB).
 * The secret key skips every Supabase access rule: it stays on the server, and AIPOS decides access.
 */
export class SupabaseFileStorage implements DirectFileStorage {
  readonly kind = 'direct';
  readonly browserOrigin: string;
  private readonly files: ReturnType<StorageClient['from']>;

  constructor(projectUrl: string, secretKey: string, bucket: string) {
    const url = new URL(projectUrl);
    if (url.protocol !== 'https:' && url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      throw new Error('SUPABASE_URL must start with https://.');
    }
    if (secretKey.startsWith('sb_publishable_')) {
      throw new Error('SUPABASE_SECRET_KEY must be the secret key, not the publishable key.');
    }
    this.browserOrigin = url.origin;
    // New keys go only in `apikey`; the older service_role key is a token and also needs `Authorization`.
    const headers: Record<string, string> = { apikey: secretKey };
    if (!secretKey.startsWith('sb_')) headers.Authorization = `Bearer ${secretKey}`;
    this.files = new StorageClient(`${url.origin}/storage/v1`, headers, (input, init) =>
      fetch(input, { ...init, signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) })
    ).from(bucket);
  }

  async createUploadUrl(key: string): Promise<string> {
    const { data, error } = await this.files.createSignedUploadUrl(key);
    if (error) throw failure(error);
    return data.signedUrl;
  }

  async inspect(key: string, maxBytes: number): Promise<StoredFile | null> {
    const stream = await this.read(key);
    if (!stream) return null;
    const hash = crypto.createHash('sha256');
    let sizeBytes = 0;
    // Leaving the loop by throwing also cancels the rest of the download.
    for await (const chunk of stream as AsyncIterable<Uint8Array>) {
      sizeBytes += chunk.length;
      if (sizeBytes > maxBytes) throw new FileTooLargeError('File is over the size limit.');
      hash.update(chunk);
    }
    return { key, sizeBytes, sha256: hash.digest('hex') };
  }

  async read(key: string): Promise<Readable | null> {
    const { data, error } = await this.files.download(key).asStream();
    if (!error) return Readable.fromWeb(data as ReadableStream);
    if (isNotFound(error as { status?: number; statusCode?: string })) return null;
    throw failure(error);
  }

  async write(key: string, data: Buffer): Promise<void> {
    const { error } = await this.files.upload(key, data, { contentType: 'application/octet-stream', upsert: false });
    if (error) throw failure(error);
  }

  async list(): Promise<{ key: string; storedAt: Date }[]> {
    const found: { key: string; storedAt: Date }[] = [];
    for (let offset = 0; ; offset += LIST_PAGE) {
      const { data, error } = await this.files.list('', { limit: LIST_PAGE, offset, sortBy: { column: 'name', order: 'asc' } });
      if (error) throw failure(error);
      for (const file of data) {
        if (FILE_KEY.test(file.name) && file.created_at) found.push({ key: file.name, storedAt: new Date(file.created_at) });
      }
      if (data.length < LIST_PAGE) return found;
    }
  }

  async createDownloadUrl(key: string, fileName: string): Promise<string> {
    const { data, error } = await this.files.createSignedUrl(key, DOWNLOAD_LINK_SECONDS);
    if (error) throw failure(error);
    const url = new URL(data.signedUrl);
    url.searchParams.set('download', fileName); // makes Supabase answer as an attachment
    return url.toString();
  }

  async remove(key: string): Promise<void> {
    const { error } = await this.files.remove([key]);
    if (error) throw failure(error);
  }
}
