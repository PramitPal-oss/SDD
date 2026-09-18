import { Router } from 'express';
import { z } from 'zod';
import { readSessionCookie, clearedSessionCookie, serialiseSessionCookie } from './portal-session.cookies.js';
import { SignInFailedError } from './portal-session.errors.js';
import {
  DEFAULT_ACCOUNT_RESULTS,
  MAX_ACCOUNT_RESULTS,
  type PortalSessionService
} from './portal-session.service.js';
import type { AuthenticatedPortalUser } from './portal-session.types.js';

// Any extra field the caller sends — roles, permissions, employeeId — is stripped here and never
// reaches the service, so privilege can never be self-asserted (portal-authentication.AC5).
// Stripping rather than rejecting is what the acceptance criterion asks for: the values are ignored.
const signInSchema = z.object({
  portalUserId: z.string().trim().min(1)
});

// The search term is untrusted text bound into an ILIKE pattern as a parameter, never concatenated
// into SQL. Bounding the length here keeps a pathological pattern out of the query planner.
const accountQuerySchema = z.object({
  q: z.string().max(150).default(''),
  limit: z.coerce.number().int().positive().max(MAX_ACCOUNT_RESULTS).default(DEFAULT_ACCOUNT_RESULTS)
});

interface RouterOptions {
  secureCookie: boolean;
}

/** The identity as the web application sees it. The employee identifier stays server-side. */
function presentUser(user: AuthenticatedPortalUser) {
  return {
    portalUserId: user.portalUserId,
    displayName: user.displayName,
    roles: user.roles,
    permissions: user.permissions
  };
}

const UNAUTHENTICATED = {
  success: false,
  error: 'UNAUTHENTICATED',
  message: 'Authentication is required.'
};

export function createPortalSessionRouter(service: PortalSessionService, options: RouterOptions) {
  const router = Router();

  // API01 — reachable before sign-in, because the sign-in screen must render without a session.
  // Searched and bounded server-side: `?q=` filters, `?limit=` pages, and the service caps both.
  router.get('/accounts', async (req, res, next) => {
    try {
      const parsed = accountQuerySchema.safeParse({
        q: req.query.q ?? '',
        limit: req.query.limit ?? DEFAULT_ACCOUNT_RESULTS
      });
      if (!parsed.success) {
        res.status(400).json({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Invalid account search parameters.'
        });
        return;
      }
      const result = await service.searchAccounts(parsed.data.q, parsed.data.limit);
      res.status(200).json({ success: true, ...result });
    } catch (error) {
      next(error);
    }
  });

  // API02
  router.post('/session', async (req, res, next) => {
    const parsed = signInSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'A portal user must be selected to sign in.'
      });
      return;
    }

    try {
      const session = await service.signIn(parsed.data.portalUserId);
      const maxAgeSeconds = Math.max(
        0,
        Math.floor((session.expiresAt.getTime() - Date.now()) / 1000)
      );

      res.setHeader(
        'Set-Cookie',
        serialiseSessionCookie(session.token, { maxAgeSeconds, secure: options.secureCookie })
      );
      console.info('portal.signin.succeeded', { portalUserId: session.user.portalUserId });
      res.status(201).json({ success: true, user: presentUser(session.user) });
    } catch (error) {
      if (error instanceof SignInFailedError) {
        // The submitted identifier is deliberately not logged, so the log cannot become an
        // enumeration oracle either.
        console.info('portal.signin.failed', { reason: 'NO_ELIGIBLE_ACCOUNT' });
        res.status(error.status).json({
          success: false,
          error: error.code,
          message: 'Sign-in failed. Select a portal user and try again.'
        });
        return;
      }
      next(error);
    }
  });

  // API03
  router.get('/session', async (req, res, next) => {
    try {
      const user = await service.resolve(readSessionCookie(req.header('cookie')));
      if (!user) {
        res.status(401).json(UNAUTHENTICATED);
        return;
      }
      res.status(200).json({ success: true, user: presentUser(user) });
    } catch (error) {
      next(error);
    }
  });

  // API04 — always 204, so the response never reveals whether the presented token was valid.
  router.delete('/session', async (req, res, next) => {
    try {
      await service.signOut(readSessionCookie(req.header('cookie')));
      res.setHeader('Set-Cookie', clearedSessionCookie({ secure: options.secureCookie }));
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  });

  return router;
}
