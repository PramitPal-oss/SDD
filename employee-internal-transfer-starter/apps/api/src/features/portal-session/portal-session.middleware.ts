import type { RequestHandler } from 'express';
import { readSessionCookie } from './portal-session.cookies.js';
import type { PortalSessionService } from './portal-session.service.js';

/**
 * Resolves the session cookie into `req.portalIdentity`.
 *
 * This occupies the position the hosting portal's authentication adapter occupies in an integrated
 * deployment, and produces the same structure, so no downstream guard, service or ownership rule
 * knows which of the two authenticated the request.
 *
 * No usable session means no identity — not an error — and the deny-by-default guards then return
 * 401. A failure to reach the database is a genuine error and fails closed through the error
 * handler rather than continuing unauthenticated.
 */
export function createPortalSessionAuthentication(service: PortalSessionService): RequestHandler {
  return (req, _res, next) => {
    const token = readSessionCookie(req.header('cookie'));
    if (!token) {
      next();
      return;
    }

    service
      .resolve(token)
      .then((user) => {
        if (user) {
          req.portalIdentity = {
            userId: user.portalUserId,
            permissions: user.permissions,
            roles: user.roles,
            employeeId: user.employeeId,
            displayName: user.displayName
          };
        }
        next();
      })
      .catch(next);
  };
}
