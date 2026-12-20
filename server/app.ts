import express, { type ErrorRequestHandler, type Express } from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { toNodeHandler } from 'better-auth/node';
import type { AiposDatabase } from './db/client.ts';
import { CLIENT_IP_HEADER, createAuth, type AiposAuth } from './auth/auth.ts';
import { createSetupRouter } from './auth/setupRoutes.ts';
import {
  addProjectMember,
  DEFAULT_WORKSPACE_ID,
  ensureWorkspace,
  recordAudit,
  registerProjects,
} from './access/directory.ts';
import { policyRouter, requireAuthorised } from './access/policy.ts';
import { requireSession, requireTrustedOrigin } from './access/session.ts';
import { aiposStore, createFreshSeed } from './store.ts';
import { apiRouter, healthHandler, type ApiServices } from './routes/api.ts';
import { createAdminRouter } from './routes/admin.ts';
import { rejectNonCanonicalPath } from './access/canonicalPath.ts';
import { createReenrolmentGuard } from './auth/mfaReenrolment.ts';
import { collectionsRouter } from './routes/collections.ts';
import { requireValidated, validationRouter } from './access/validation.ts';
import { createInvitationRouter } from './routes/invitations.ts';
import { WorkspacePersistence } from './persistence/workspaceState.ts';
import { bindWorkspace, saveBeforeReply } from './persistence/saveMiddleware.ts';
import { createFilesRouter, createUploadReceiver } from './routes/files.ts';
import type { FileStorage } from './storage/fileStorage.ts';
import { keepAwakeFor } from './afterReply.ts';
import { sharedLimit } from './limits/requestCounter.ts';
import { createAnswerWithChanges } from './access/answerWithChanges.ts';

export interface AppOptions {
  db: AiposDatabase;
  isProduction: boolean;
  authSecret: string;
  baseURL: string;
  trustedOrigins: string[];
  setupToken?: string;
  /** Reverse proxies in front of the app; decides which address `req.ip` trusts. */
  trustProxyHops?: number;
  /** Where uploaded project files live. */
  storage: FileStorage;
  maxUploadBytes?: number;
  /** Off in tests so repeated sign-ins are not throttled. */
  rateLimit?: boolean;
  /** Two-step sign-in; see server/config.ts for when it is off. */
  signInCodes?: boolean;
}

export interface AiposApp {
  app: Express;
  auth: AiposAuth;
}

const FIFTEEN_MINUTES_MS = 15 * 60_000;
/** Counted per server on purpose: it keeps a flood away from the database the shared limits use. */
const API_REQUESTS_PER_MINUTE = 300;
const OWNER_SETUP_ATTEMPTS_PER_15_MIN = 5;
const INVITATION_REQUESTS_PER_15_MIN = 30;
/** One upload takes two or three requests. */
const UPLOAD_REQUESTS_PER_15_MIN = 180;
const DEFAULT_MAX_UPLOAD_BYTES = 200 * 1024 * 1024;

/** Registers the workspace and the prototype's seeded projects for access control. */
export async function bootstrapDirectory(db: AiposDatabase) {
  await ensureWorkspace(db);
  await registerProjects(
    db,
    DEFAULT_WORKSPACE_ID,
    aiposStore.getSnapshot().projects.map((p) => ({
      id: p.id,
      code: p.code,
      title: p.title,
      division: p.division,
      isolationNamespace: p.isolationNamespace,
    }))
  );
}

/** Builds the HTTP app without the web front end (server.ts adds Vite or static files). */
export async function createApp(options: AppOptions): Promise<AiposApp> {
  const { db, storage } = options;
  const rateLimitOn = options.rateLimit ?? true;
  const signInCodes = options.signInCodes ?? true;
  if (!signInCodes && options.isProduction) throw new Error('Sign-in codes cannot be off in production.');
  await ensureWorkspace(db);
  const persistence = new WorkspacePersistence(db, DEFAULT_WORKSPACE_ID, createFreshSeed);
  aiposStore.replaceState((await persistence.current()).state);
  await bootstrapDirectory(db);

  const auth = createAuth({
    db,
    secret: options.authSecret,
    baseURL: options.baseURL,
    trustedOrigins: options.trustedOrigins,
    secureCookies: options.isProduction,
    rateLimit: rateLimitOn,
    signInCodes,
  });

  aiposStore.setAuditSink((event) => {
    const saved = recordAudit(db, {
      workspaceId: DEFAULT_WORKSPACE_ID,
      actorUserId: event.actorUserId,
      actorLabel: event.actor,
      role: event.role,
      action: event.action,
      scope: event.scope,
      outcome: event.outcome,
      detail: event.detail,
      correlationId: event.correlationId,
    }).catch((err: unknown) => {
      console.error(`[audit] failed to persist ${event.action} (${event.correlationId}):`, err);
    });
    keepAwakeFor(saved);
  });

  const services: ApiServices = {
    async onProjectCreated(project, creatorUserId) {
      await registerProjects(db, DEFAULT_WORKSPACE_ID, [project], creatorUserId);
      await addProjectMember(db, project.id, creatorUserId);
    },
  };

  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', options.trustProxyHops ?? 0);
  app.locals.services = services;
  app.use(
    helmet({
      // Vite's dev server injects inline scripts; the strict policy applies to production builds.
      contentSecurityPolicy: options.isProduction
        ? {
            directives: {
              'default-src': ["'self'"],
              'script-src': ["'self'"],
              'style-src': ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              'font-src': ["'self'", 'https://fonts.gstatic.com'],
              'img-src': ["'self'", 'data:', 'blob:'],
              // Takes are played from a copy the browser has fetched.
              'media-src': ["'self'", 'blob:'],
              'connect-src': ["'self'", ...(storage.kind === 'direct' ? [storage.browserOrigin] : [])],
              'object-src': ["'none'"],
              'frame-ancestors': ["'none'"],
            },
          }
        : false,
    })
  );

  if (rateLimitOn) {
    app.use('/api', rateLimit({ windowMs: 60_000, limit: API_REQUESTS_PER_MINUTE, standardHeaders: 'draft-8', legacyHeaders: false }));
  }
  // Before every other /api check: Express routes match the path as sent, Better Auth
  // resolves ./ and ../ itself, so a non-plain path could slip past a route-based guard.
  app.use('/api', rejectNonCanonicalPath);
  app.use('/api', requireTrustedOrigin(options.trustedOrigins));

  // Better Auth keys its rate limits on this header; never let the client choose it.
  app.use('/api/auth', (req, _res, next) => {
    req.headers[CLIENT_IP_HEADER] = req.ip ?? req.socket.remoteAddress ?? 'unknown';
    next();
  });
  // Better Auth reads the raw body itself, so it is mounted before express.json().
  app.use('/api/auth', createReenrolmentGuard(auth, db));
  app.all('/api/auth/*', toNodeHandler(auth));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', healthHandler);
  if (rateLimitOn) {
    app.use(
      '/api/setup/owner',
      sharedLimit(db, 'owner-setup', FIFTEEN_MINUTES_MS, OWNER_SETUP_ATTEMPTS_PER_15_MIN)
    );
  }
  app.use(
    '/api/setup',
    createSetupRouter(auth, db, { setupToken: options.setupToken, allowLoopbackSetup: !options.isProduction })
  );
  if (rateLimitOn) {
    app.use(
      '/api/invitations',
      sharedLimit(db, 'invitations', FIFTEEN_MINUTES_MS, INVITATION_REQUESTS_PER_15_MIN)
    );
  }
  app.use('/api/invitations', createInvitationRouter(auth, db));
  if (rateLimitOn) {
    app.post(
      ['/api/projects/:id/assets', '/api/projects/:id/assets/uploads', '/api/projects/:id/assets/complete'],
      sharedLimit(db, 'uploads', FIFTEEN_MINUTES_MS, UPLOAD_REQUESTS_PER_15_MIN)
    );
  }
  app.use(
    '/api',
    requireSession(auth, db, signInCodes),
    bindWorkspace(persistence),
    policyRouter,
    requireAuthorised,
    validationRouter,
    requireValidated,
    createUploadReceiver({
      storage,
      maxBytes: options.maxUploadBytes ?? DEFAULT_MAX_UPLOAD_BYTES,
      ticketSecret: options.authSecret,
      isRecorded: async (key) => (await persistence.current()).state.assets.some((a) => a.storageKey === key),
    }),
    saveBeforeReply(persistence),
    createAnswerWithChanges(persistence),
    apiRouter,
    createFilesRouter(storage),
    collectionsRouter,
    createAdminRouter(db, options.baseURL, signInCodes)
  );

  const onError: ErrorRequestHandler = (err, _req, res, _next) => {
    console.error('[api] unhandled error:', err);
    if (!res.headersSent) {
      res.status(500).json({ error: 'Something went wrong on the server.' });
    }
  };
  app.use(onError);

  return { app, auth };
}
