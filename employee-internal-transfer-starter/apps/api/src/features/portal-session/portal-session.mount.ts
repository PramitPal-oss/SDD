import type { Express } from 'express';
import { createPortalSessionAuthentication } from './portal-session.middleware.js';
import { createPortalSessionRouter } from './portal-session.routes.js';
import type { PortalSessionService } from './portal-session.service.js';

interface MountOptions {
  enabled: boolean;
  service: PortalSessionService;
  secureCookie: boolean;
}

/**
 * Wires portal session authentication into the application.
 *
 * When the mechanism is disabled nothing is registered at all: the sign-in paths fall through to
 * the standard not-found handler, and the only remaining way to obtain an identity is the hosting
 * portal's authentication adapter (portal-authentication.AC14). Disabled therefore means closed,
 * never open.
 */
export function mountPortalSessionAuth(app: Express, options: MountOptions): void {
  if (!options.enabled) return;

  app.use(createPortalSessionAuthentication(options.service));
  app.use('/api/v1/auth', createPortalSessionRouter(options.service, {
    secureCookie: options.secureCookie
  }));
}
