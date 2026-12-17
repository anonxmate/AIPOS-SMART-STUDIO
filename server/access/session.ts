import crypto from 'node:crypto';
import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { fromNodeHeaders } from 'better-auth/node';
import type { AiposAuth } from '../auth/auth.ts';
import type { AiposDatabase } from '../db/client.ts';
import { findMembership, listProjectIdsForUser } from './directory.ts';
import { runAsPrincipal, type Principal } from './requestContext.ts';
import { ROLE_LABELS, roleHas, roleRequiresMfa } from './roles.ts';
import { hasPendingReenrolment } from '../auth/mfaReenrolment.ts';

/**
 * Requires a valid session and workspace membership, then runs the rest of the
 * request as that principal (so audit entries carry the real actor).
 */
export function requireSession(auth: AiposAuth, db: AiposDatabase, signInCodes = true): RequestHandler {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      const session = await auth.api.getSession({ headers: fromNodeHeaders(req.headers) });
      if (!session) {
        res.status(401).json({ error: 'Sign in required.' });
        return;
      }
      const membership = await findMembership(db, session.user.id);
      if (!membership) {
        res.status(403).json({ error: 'Your account has no access to this workspace.' });
        return;
      }
      const mfaEnrolled = (session.user as { twoFactorEnabled?: boolean | null }).twoFactorEnabled === true;
      // Only accounts without an authenticator pay for this lookup.
      const mfaReenrolmentPending = signInCodes && !mfaEnrolled && (await hasPendingReenrolment(db, session.user.id));
      const projectIds = roleHas(membership.role, 'project:all')
        ? 'all'
        : await listProjectIdsForUser(db, membership.workspaceId, session.user.id);

      const principal: Principal = {
        userId: session.user.id,
        name: session.user.name,
        email: session.user.email,
        workspaceId: membership.workspaceId,
        role: membership.role,
        roleLabel: ROLE_LABELS[membership.role],
        projectIds,
        correlationId: `corr-${crypto.randomUUID()}`,
        mfaEnrolled,
        // A reset authenticator must be replaced whatever the role, before anything else.
        mfaSetupPending: signInCodes && (roleRequiresMfa(membership.role) || mfaReenrolmentPending) && !mfaEnrolled,
        mfaReenrolmentPending,
      };
      res.setHeader('X-Correlation-Id', principal.correlationId);
      runAsPrincipal(principal, () => next());
    } catch (err) {
      next(err);
    }
  };
}

/**
 * Cross-site request protection for cookie-authenticated writes: a browser
 * request that names an Origin must come from a trusted one.
 */
export function requireTrustedOrigin(trustedOrigins: readonly string[]): RequestHandler {
  const allowed = new Set(trustedOrigins);
  return (req, res, next) => {
    const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(req.method);
    const origin = req.headers.origin;
    // Browsers label cross-site requests even when they omit Origin.
    const crossSite = req.headers['sec-fetch-site'] === 'cross-site';
    if (isWrite && ((origin && !allowed.has(origin)) || crossSite)) {
      res.status(403).json({ error: 'Request origin is not allowed.' });
      return;
    }
    next();
  };
}
