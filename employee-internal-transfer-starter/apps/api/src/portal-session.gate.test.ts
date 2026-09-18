import express from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { mountPortalSessionAuth } from './features/portal-session/portal-session.mount.js';
import type { PortalSessionService } from './features/portal-session/portal-session.service.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';

const SIGN_IN_ROUTES: Array<[string, string]> = [
  ['get', '/api/v1/auth/accounts'],
  ['post', '/api/v1/auth/session'],
  ['get', '/api/v1/auth/session'],
  ['delete', '/api/v1/auth/session']
];

function createService() {
  return {
    searchAccounts: jest.fn(async () => ({ accounts: [], total: 0, truncated: false })),
    signIn: jest.fn(),
    resolve: jest.fn(async () => null),
    signOut: jest.fn(async () => undefined)
  } as unknown as PortalSessionService;
}

function appWith(enabled: boolean) {
  const app = express();
  app.use(express.json());
  mountPortalSessionAuth(app, { enabled, service: createService(), secureCookie: false });
  app.get('/protected', requirePortalIdentity, (_req, res) => res.json({ ok: true }));
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe('portal-authentication.T11 configuration gate', () => {
  // portal-authentication.UT18 / TC-GATE-01
  it.each(SIGN_IN_ROUTES)('returns 404 for %s %s when the mechanism is disabled', async (method, path) => {
    const response = await (request(appWith(false)) as never as Record<string, (p: string) => Promise<{ status: number }>>)[method](path);

    expect(response.status).toBe(404);
  });

  // portal-authentication.TC-GATE-02 — disabled must mean closed, never open.
  it('leaves protected routes deny-by-default when the mechanism is disabled', async () => {
    const response = await request(appWith(false)).get('/protected').set('Cookie', 'portal_session=anything');

    expect(response.status).toBe(401);
  });

  it('serves the sign-in endpoints when the mechanism is enabled', async () => {
    const response = await request(appWith(true)).get('/api/v1/auth/accounts');

    expect(response.status).toBe(200);
  });

  // portal-authentication.TC-GATE-03 — an upstream portal adapter still works when disabled.
  it('preserves the hosting portal adapter path', async () => {
    const app = express();
    app.use((req, _res, next) => {
      req.portalIdentity = { userId: 'portal-user', permissions: [] };
      next();
    });
    mountPortalSessionAuth(app, { enabled: false, service: createService(), secureCookie: false });
    app.get('/protected', requirePortalIdentity, (_req, res) => res.json({ ok: true }));
    app.use(notFound);
    app.use(errorHandler);

    expect((await request(app).get('/protected')).status).toBe(200);
  });
});
