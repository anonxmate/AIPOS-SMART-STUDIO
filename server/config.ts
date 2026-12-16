import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { resolveDatabaseLocation } from './db/client.ts';

export interface ServerConfig {
  isProduction: boolean;
  port: number;
  databaseLocation: string;
  /** Folder for uploaded project files. */
  filesDir: string;
  authSecret: string;
  baseURL: string;
  trustedOrigins: string[];
  setupToken?: string;
  /** Number of reverse proxies in front of the app (Express `trust proxy`); 0 = none. */
  trustProxyHops: number;
}

const MIN_SECRET_LENGTH = 32;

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
  const file = path.resolve(process.cwd(), '.data', 'dev-auth-secret');
  if (fs.existsSync(file)) return fs.readFileSync(file, 'utf8').trim();
  const secret = crypto.randomBytes(48).toString('base64url');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, secret, { encoding: 'utf8', mode: 0o600 });
  return secret;
}

function resolveFilesDir(env: NodeJS.ProcessEnv, isProduction: boolean): string {
  const fromEnv = env.AIPOS_FILES_DIR?.trim();
  if (!fromEnv && isProduction) {
    throw new Error('AIPOS_FILES_DIR must be set in production, to a disk that survives restarts.');
  }
  return path.resolve(fromEnv || path.join('.data', 'files'));
}

export function loadServerConfig(env: NodeJS.ProcessEnv = process.env): ServerConfig {
  const isProduction = env.NODE_ENV === 'production';
  const port = Number(env.PORT) || 3000;
  const baseURL = (env.BETTER_AUTH_URL || env.APP_URL || `http://localhost:${port}`).replace(/\/$/, '');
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

  return {
    isProduction,
    trustProxyHops,
    port,
    databaseLocation: resolveDatabaseLocation(env),
    filesDir: resolveFilesDir(env, isProduction),
    authSecret: resolveAuthSecret(env, isProduction),
    baseURL,
    trustedOrigins: [...new Set([new URL(baseURL).origin, ...devOrigins, ...extraOrigins])],
    setupToken,
  };
}
