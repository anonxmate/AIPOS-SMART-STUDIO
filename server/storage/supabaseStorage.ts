import crypto from 'node:crypto';
import { StorageClient } from '@supabase/storage-js';
import { FileTooLargeError, type DirectFileStorage, type StoredFile } from './fileStorage.ts';

const DOWNLOAD_LINK_SECONDS = 60;
const REQUEST_TIMEOUT_MS = 120_000;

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
    const { data, error } = await this.files.download(key).asStream();
    if (error) {
      if (isNotFound(error as { status?: number; statusCode?: string })) return null;
      throw failure(error);
    }
    const hash = crypto.createHash('sha256');
    let sizeBytes = 0;
    // Leaving the loop by throwing also cancels the rest of the download.
    for await (const chunk of data as unknown as AsyncIterable<Uint8Array>) {
      sizeBytes += chunk.length;
      if (sizeBytes > maxBytes) throw new FileTooLargeError('File is over the size limit.');
      hash.update(chunk);
    }
    return { key, sizeBytes, sha256: hash.digest('hex') };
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
