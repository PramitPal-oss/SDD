import express from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createPortalSessionRouter } from './features/portal-session/portal-session.routes.js';
import { createPortalSessionAuthentication } from './features/portal-session/portal-session.middleware.js';
import { PORTAL_SESSION_COOKIE } from './features/portal-session/portal-session.cookies.js';
import { SignInFailedError } from './features/portal-session/portal-session.errors.js';
import type { PortalSessionService } from './features/portal-session/portal-session.service.js';
import {
  requireEmployeeImportPermission,
  requireOrchestrationPermission,
  requirePortalIdentity
} from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';
import { notFound } from './middleware/notFound.js';

const asha = {
  employeeId: 'emp-1',
  portalUserId: 'local-employee',
  displayName: 'Asha Rao',
  roles: ['EMPLOYEE'],
  permissions: ['transfer.request']
};

function createService() {
  return {
    searchAccounts: jest.fn(),
    signIn: jest.fn(),
    resolve: jest.fn(),
    signOut: jest.fn()
  } as unknown as jest.Mocked<PortalSessionService>;
}

function testApp(service: jest.Mocked<PortalSessionService>) {
  const app = express();
  app.use(express.json());
  app.use(createPortalSessionAuthentication(service));
  app.use('/api/v1/auth', createPortalSessionRouter(service, { secureCookie: false }));

  // Stand-ins for the protected surfaces, using the unchanged production guards.
  app.get('/protected', requirePortalIdentity, (req, res) => {
    res.json({ userId: req.portalIdentity?.userId });
  });
  app.post(
    '/admin/employees/import',
    requirePortalIdentity,
    requireEmployeeImportPermission,
    (_req, res) => res.json({ imported: true })
  );
  app.get(
    '/admin/employees/import-template',
    requirePortalIdentity,
    requireEmployeeImportPermission,
    (_req, res) => res.json({ template: true })
  );
  app.post(
    '/internal-transfers/process',
    requirePortalIdentity,
    requireOrchestrationPermission,
    (_req, res) => res.json({ started: true })
  );
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

describe('portal-authentication.T08 API01 — selectable accounts', () => {
  const service = createService();
  const app = testApp(service);
  beforeEach(() => jest.clearAllMocks());

  // portal-authentication.UT01 / TC-API01-01
  it('lists the selectable portal users without a session', async () => {
    service.searchAccounts.mockResolvedValue({
      accounts: [
        { portalUserId: 'local-employee', displayName: 'Asha Rao', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' }
      ],
      total: 1,
      truncated: false
    } as never);

    const response = await request(app).get('/api/v1/auth/accounts');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      success: true,
      accounts: [
        { portalUserId: 'local-employee', displayName: 'Asha Rao', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' }
      ],
      total: 1,
      truncated: false
    });
  });

  // portal-authentication.UT02
  it('does not disclose employee master data through the accounts list', async () => {
    service.searchAccounts.mockResolvedValue({
      accounts: [
        { portalUserId: 'local-employee', displayName: 'Asha Rao', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' }
      ],
      total: 1,
      truncated: false
    } as never);

    const body = JSON.stringify((await request(app).get('/api/v1/auth/accounts')).body);

    expect(body).not.toMatch(/@/);
    expect(body).not.toMatch(/employeeCode|employeeId|manager/i);
  });

  // portal-authentication.TC-API01-05
  it('returns a safe error when accounts cannot be read', async () => {
    service.searchAccounts.mockRejectedValue(new Error('relation "employees" does not exist') as never);

    const response = await request(app).get('/api/v1/auth/accounts');

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('relation');
  });
});

describe('portal-authentication.T08 API02 — sign in', () => {
  const service = createService();
  const app = testApp(service);
  beforeEach(() => jest.clearAllMocks());

  // portal-authentication.UT03 / UT16 / TC-API02-01 / TC-API02-02
  it('establishes a session and returns the identity without the token', async () => {
    service.signIn.mockResolvedValue({
      token: 'secret-token-value',
      user: asha,
      expiresAt: new Date(Date.now() + 3_600_000)
    } as never);

    const response = await request(app)
      .post('/api/v1/auth/session')
      .send({ portalUserId: 'local-employee' });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({
      success: true,
      user: {
        portalUserId: 'local-employee',
        displayName: 'Asha Rao',
        roles: ['EMPLOYEE'],
        permissions: ['transfer.request']
      }
    });
    expect(JSON.stringify(response.body)).not.toContain('secret-token-value');
    expect(JSON.stringify(response.body)).not.toContain('emp-1');

    const cookie = response.headers['set-cookie'][0];
    expect(cookie).toContain(`${PORTAL_SESSION_COOKIE}=secret-token-value`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
  });

  // portal-authentication.UT06 / UT07 / TC-API02-03
  it('refuses sign-in without disclosing whether the portal user exists', async () => {
    service.signIn.mockRejectedValue(new SignInFailedError() as never);

    const unknown = await request(app).post('/api/v1/auth/session').send({ portalUserId: 'nobody' });
    const roleless = await request(app).post('/api/v1/auth/session').send({ portalUserId: 'no-roles' });

    expect(unknown.status).toBe(401);
    expect(unknown.body).toEqual(roleless.body);
    expect(unknown.headers['set-cookie']).toBeUndefined();
    expect(JSON.stringify(unknown.body)).not.toMatch(/nobody|exist|role/i);
  });

  // portal-authentication.UT08 / TC-API02-05
  it.each([
    ['missing', {}],
    ['empty', { portalUserId: '' }],
    ['blank', { portalUserId: '   ' }],
    ['numeric', { portalUserId: 42 }],
    ['null', { portalUserId: null }],
    ['object', { portalUserId: { id: 'x' } }]
  ])('rejects a %s portalUserId with a validation error', async (_label, payload) => {
    const response = await request(app).post('/api/v1/auth/session').send(payload);

    expect(response.status).toBe(400);
    expect(service.signIn).not.toHaveBeenCalled();
    expect(response.headers['set-cookie']).toBeUndefined();
  });

  // portal-authentication.UT09 / TC-API02-04 — privilege can never be self-asserted.
  it('discards roles and permissions supplied by the caller', async () => {
    service.signIn.mockResolvedValue({
      token: 't',
      user: asha,
      expiresAt: new Date(Date.now() + 3_600_000)
    } as never);

    const response = await request(app).post('/api/v1/auth/session').send({
      portalUserId: 'local-employee',
      roles: ['SUPER_ADMIN'],
      permissions: ['employee.import'],
      employeeId: 'emp-9'
    });

    expect(response.status).toBe(201);
    expect(service.signIn).toHaveBeenCalledWith('local-employee');
    expect(response.body.user.roles).toEqual(['EMPLOYEE']);
    expect(response.body.user.permissions).toEqual(['transfer.request']);
  });

  // portal-authentication.TC-API02-07
  it('sets no cookie when the session cannot be created', async () => {
    service.signIn.mockRejectedValue(new Error('insert failed') as never);

    const response = await request(app).post('/api/v1/auth/session').send({ portalUserId: 'local-employee' });

    expect(response.status).toBe(500);
    expect(response.headers['set-cookie']).toBeUndefined();
  });
});

describe('portal-authentication.T08 API03/API04 — current session and sign out', () => {
  const service = createService();
  const app = testApp(service);
  beforeEach(() => jest.clearAllMocks());

  it('returns the signed-in user for a valid session cookie', async () => {
    service.resolve.mockResolvedValue(asha as never);

    const response = await request(app)
      .get('/api/v1/auth/session')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);

    expect(response.status).toBe(200);
    expect(response.body.user.portalUserId).toBe('local-employee');
    expect(service.resolve).toHaveBeenCalledWith('a-token');
  });

  // portal-authentication.UT11
  it('returns 401 for an unknown, revoked or expired token', async () => {
    service.resolve.mockResolvedValue(null as never);

    const response = await request(app)
      .get('/api/v1/auth/session')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=stale`);

    expect(response.status).toBe(401);
  });

  it('returns 401 when no session cookie is sent', async () => {
    expect((await request(app).get('/api/v1/auth/session')).status).toBe(401);
  });

  // portal-authentication.UT12
  it('revokes the session and clears the cookie on sign out', async () => {
    service.signOut.mockResolvedValue(undefined as never);

    const response = await request(app)
      .delete('/api/v1/auth/session')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);

    expect(response.status).toBe(204);
    expect(service.signOut).toHaveBeenCalledWith('a-token');
    expect(response.headers['set-cookie'][0]).toContain('Max-Age=0');
  });

  // portal-authentication.UT14 / TC-SESSION-07
  it('returns 204 for sign out without a session, disclosing nothing', async () => {
    service.signOut.mockResolvedValue(undefined as never);

    const response = await request(app).delete('/api/v1/auth/session');

    expect(response.status).toBe(204);
    expect(response.text).toBe('');
  });
});

describe('portal-authentication.T09/T10 identity middleware', () => {
  const service = createService();
  const app = testApp(service);
  beforeEach(() => jest.clearAllMocks());

  it('populates the portal identity from a valid session cookie', async () => {
    service.resolve.mockResolvedValue(asha as never);

    const response = await request(app)
      .get('/protected')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);

    expect(response.status).toBe(200);
    expect(response.body.userId).toBe('local-employee');
  });

  // portal-authentication.UT10
  it('leaves the request unauthenticated when no session is presented', async () => {
    expect((await request(app).get('/protected')).status).toBe(401);
    expect(service.resolve).not.toHaveBeenCalled();
  });

  // portal-authentication.TC-SESSION-04
  it('leaves the request unauthenticated for a malformed cookie header', async () => {
    const response = await request(app).get('/protected').set('Cookie', 'theme=dark');

    expect(response.status).toBe(401);
  });

  // portal-authentication.TC-AUTHZ-07 — the removed development header must not grant identity.
  it('ignores an x-dev-user header entirely', async () => {
    const response = await request(app).get('/protected').set('x-dev-user', 'local-super-admin');

    expect(response.status).toBe(401);
    expect(service.resolve).not.toHaveBeenCalled();
  });

  // portal-authentication.TC-SESSION-06 — fail closed.
  it('fails closed when the session cannot be resolved', async () => {
    service.resolve.mockRejectedValue(new Error('database unavailable') as never);

    const response = await request(app)
      .get('/protected')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);

    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('database unavailable');
  });
});

describe('portal-authentication.T12 Super Administrator boundary', () => {
  const service = createService();
  const app = testApp(service);
  const signedInAs = (roles: string[], permissions: string[]) =>
    service.resolve.mockResolvedValue({ ...asha, roles, permissions } as never);

  beforeEach(() => jest.clearAllMocks());

  // portal-authentication.UT19 / TC-AUTHZ-01
  it('admits a Super Administrator to employee import and the template', async () => {
    signedInAs(['SUPER_ADMIN'], ['employee.import', 'transfer.orchestrate']);
    const cookie = `${PORTAL_SESSION_COOKIE}=a-token`;

    expect((await request(app).post('/admin/employees/import').set('Cookie', cookie)).status).toBe(200);
    expect((await request(app).get('/admin/employees/import-template').set('Cookie', cookie)).status).toBe(200);
  });

  // portal-authentication.UT20 / UT21 / TC-AUTHZ-02..04
  it.each([
    ['EMPLOYEE', ['transfer.request']],
    ['MANAGER', ['transfer.approve.manager']],
    ['HR', ['transfer.approve.hr']]
  ])('refuses employee import for a %s session', async (role, permissions) => {
    signedInAs([role], permissions);
    const cookie = `${PORTAL_SESSION_COOKIE}=a-token`;

    const upload = await request(app).post('/admin/employees/import').set('Cookie', cookie);
    const template = await request(app).get('/admin/employees/import-template').set('Cookie', cookie);

    expect(upload.status).toBe(403);
    expect(template.status).toBe(403);
    expect(upload.body).not.toHaveProperty('imported');
    expect(template.body).not.toHaveProperty('template');
  });

  // portal-authentication.TC-AUTHZ-05
  it('applies the same boundary to downstream orchestration', async () => {
    signedInAs(['EMPLOYEE'], ['transfer.request']);
    const employee = await request(app)
      .post('/internal-transfers/process')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);
    expect(employee.status).toBe(403);

    signedInAs(['SUPER_ADMIN'], ['employee.import', 'transfer.orchestrate']);
    const admin = await request(app)
      .post('/internal-transfers/process')
      .set('Cookie', `${PORTAL_SESSION_COOKIE}=a-token`);
    expect(admin.status).toBe(200);
  });
});
