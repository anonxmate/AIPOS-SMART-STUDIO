import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveDatabaseLocation } from './db/client.ts';
import { LocalFileStorage, type FileStorage } from './storage/fileStorage.ts';
import { SupabaseFileStorage } from './storage/supabaseStorage.ts';

export interface ServerConfig {
  isProduction: boolean;
  port: number;
  databaseLocation: string;
  storage: FileStorage;
  maxUploadBytes: number;
  authSecret: string;
  baseURL: string;
  trustedOrigins: string[];
  setupToken?: string;
  /** Number of reverse proxies in front of the app (Express `trust proxy`); 0 = none. */
  trustProxyHops: number;
  /** False only for `npm run dev:no-codes`: sign-in asks for the password alone, on this computer only. */
  signInCodes: boolean;
}

const MIN_SECRET_LENGTH = 32;
const LOOPBACK_HOSTS = ['localhost', '127.0.0.1'];

const devAuthSecretFile = () => path.resolve(process.cwd(), '.data', 'dev-auth-secret');

/** The auth secret in use, or null when this machine has none yet. */
export function existingAuthSecret(env: NodeJS.ProcessEnv = process.env): string | null {
  const file = devAuthSecretFile();
  return env.BETTER_AUTH_SECRET?.trim() || (fs.existsSync(file) ? fs.readFileSync(file, 'utf8').trim() : null);
}

export function saveDevAuthSecret(secret: string): void {
  const file = devAuthSecretFile();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, secret, { encoding: 'utf8', mode: 0o600, flag: 'wx' });
}

/**
 * Development keeps a random auth secret in .data/ (git-ignored) so sessions
 * survive restarts. Production must provide BETTER_AUTH_SECRET.
 */
function resolveAuthSecret(env: NodeJS.ProcessEnv, isProduction: boolean): string {
  const fromEnv = env.BETTER_AUTH_SECRET?.trim();
  if (fromEnv) {
    if (fromEnv.length < MIN_SECRET_LENGTH) {
      throw new Error(`BETTER_AUTH_SECRET must be at least ${MIN_SECRET_LENGTH} characters.`);
    }
    return fromEnv;
  }
  if (isProduction) {
    throw new Error('BETTER_AUTH_SECRET must be set in production.');
  }
  const existing = existingAuthSecret(env);
  if (existing) return existing;
  const secret = crypto.randomBytes(48).toString('base64url');
  saveDevAuthSecret(secret);
  return secret;
}

/** Supabase Storage when SUPABASE_URL is set, otherwise a folder on this machine. */
export function resolveStorage(env: NodeJS.ProcessEnv, isProduction: boolean): FileStorage {
  const supabaseUrl = env.SUPABASE_URL?.trim();
  if (supabaseUrl) {
    const secretKey = env.SUPABASE_SECRET_KEY?.trim();
    if (!secretKey) throw new Error('SUPABASE_SECRET_KEY must be set when SUPABASE_URL is.');
    return new SupabaseFileStorage(supabaseUrl, secretKey, env.SUPABASE_FILES_BUCKET?.trim() || 'aipos-files');
  }
  const dir = env.AIPOS_FILES_DIR?.trim();
  if (!dir && isProduction) {
    throw new Error('Production needs SUPABASE_URL, or AIPOS_FILES_DIR on a disk that survives restarts.');
  }
  return new LocalFileStorage(path.resolve(dir || path.join('.data', 'files')));
}

export function resolveMaxUploadBytes(env: NodeJS.ProcessEnv, storage: FileStorage): number {
  // Supabase's free plan takes files up to 50 MB.
  const megabytes = Number(env.AIPOS_MAX_UPLOAD_MB || (storage.kind === 'direct' ? 50 : 200));
  if (!(megabytes > 0)) throw new Error('AIPOS_MAX_UPLOAD_MB must be a number above 0.');
  return megabytes * 1024 * 1024;
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env, args: readonly string[] = []): ServerConfig {
  const isProduction = env.NODE_ENV === 'production';
  const signInCodes = !args.includes('--no-sign-in-codes');
  const port = Number(env.PORT) || 3000;
  if (isProduction && !env.BETTER_AUTH_URL && !env.APP_URL) {
    throw new Error('BETTER_AUTH_URL must be set in production to the public address of the app.');
  }
  const baseURL = (env.BETTER_AUTH_URL || env.APP_URL || `http://localhost:${port}`).replace(/\/$/, '');
  if (!signInCodes && (isProduction || !LOOPBACK_HOSTS.includes(new URL(baseURL).hostname))) {
    throw new Error('--no-sign-in-codes works only on this computer, never in production or on a public address.');
  }
  const extraOrigins = (env.TRUSTED_ORIGINS ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  const devOrigins = isProduction ? [] : [`http://localhost:${port}`, `http://127.0.0.1:${port}`];
  const setupToken = env.AIPOS_SETUP_TOKEN?.trim() || undefined;
  if (isProduction && !setupToken) {
    // Without a token, first-run owner setup is simply unavailable in production.
    process.emitWarning('AIPOS_SETUP_TOKEN is not set; owner setup is disabled in production.');
  }

  const trustProxyHops = Number.parseInt(env.TRUST_PROXY_HOPS ?? '0', 10);
  if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0 || trustProxyHops > 5) {
    throw new Error('TRUST_PROXY_HOPS must be an integer from 0 to 5.');
  }

  const storage = resolveStorage(env, isProduction);
  return {
    isProduction,
    trustProxyHops,
    port,
    databaseLocation: resolveDatabaseLocation(env),
    storage,
    maxUploadBytes: resolveMaxUploadBytes(env, storage),
    authSecret: resolveAuthSecret(env, isProduction),
    baseURL,
    trustedOrigins: [...new Set([new URL(baseURL).origin, ...devOrigins, ...extraOrigins])],
    setupToken,
    signInCodes,
  };
}
