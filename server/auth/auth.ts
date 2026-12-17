import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { twoFactor } from 'better-auth/plugins';
import type { AiposDatabase } from '../db/client.ts';
import { authSchema } from '../db/schema.ts';
import { createAuthLimitStorage } from '../limits/requestCounter.ts';
import { createMfaAudit, createMfaGuard } from './mfaGuard.ts';

export interface AuthConfig {
  db: AiposDatabase;
  secret: string;
  baseURL: string;
  trustedOrigins: string[];
  secureCookies: boolean;
  rateLimit: boolean;
  signInCodes: boolean;
}

export const MIN_PASSWORD_LENGTH = 12;
/**
 * Client IP header set by server/app.ts from Express's `req.ip` (which honours the
 * configured `trust proxy` hops) after discarding any value the client sent.
 */
export const CLIENT_IP_HEADER = 'x-aipos-client-ip';
const SESSION_DAYS = 7;

/**
 * Better Auth on the AIPOS database (ADR 0002). Public sign-up is disabled:
 * accounts are created only by first-run owner setup or by the Owner.
 */
export function createAuth(config: AuthConfig) {
  return betterAuth({
    appName: 'AIPOS Studios',
    basePath: '/api/auth',
    baseURL: config.baseURL,
    secret: config.secret,
    trustedOrigins: config.trustedOrigins,
    database: drizzleAdapter(config.db, { provider: 'pg', schema: authSchema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: MIN_PASSWORD_LENGTH,
      maxPasswordLength: 256,
    },
    session: {
      expiresIn: 60 * 60 * 24 * SESSION_DAYS,
      updateAge: 60 * 60 * 24,
    },
    rateLimit: { enabled: config.rateLimit, window: 60, max: 100, customStorage: createAuthLimitStorage(config.db) },
    advanced: {
      // Its own cookie, so a browser signed in without a code must sign in again once codes are back on.
      cookiePrefix: config.signInCodes ? undefined : 'aipos-no-codes',
      ipAddress: { ipAddressHeaders: [CLIENT_IP_HEADER] },
      useSecureCookies: config.secureCookies,
      defaultCookieAttributes: { httpOnly: true, sameSite: 'lax', secure: config.secureCookies },
    },
    telemetry: { enabled: false },
    hooks: { before: createMfaGuard(config.db), after: createMfaAudit(config.db) },
    plugins: [
      // Authenticator-app codes plus one-time backup codes. Required for the Owner (server/access/session.ts).
      twoFactor({ issuer: 'AIPOS Studios' }),
    ].filter(() => config.signInCodes),
  });
}

export type AiposAuth = ReturnType<typeof createAuth>;
