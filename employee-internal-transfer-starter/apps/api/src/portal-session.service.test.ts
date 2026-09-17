import { jest } from '@jest/globals';
import { PortalSessionService } from './features/portal-session/portal-session.service.js';
import { SignInFailedError } from './features/portal-session/portal-session.errors.js';
import { hashSessionToken } from './features/portal-session/portal-session.tokens.js';
import type { PortalSessionRepository } from './features/portal-session/portal-session.repository.js';

type Repo = jest.Mocked<PortalSessionRepository>;

function createRepository(): Repo {
  return {
    listAccounts: jest.fn(),
    findSignInSubject: jest.fn(),
    createSession: jest.fn(),
    findActiveSession: jest.fn(),
    revokeSession: jest.fn()
  } as unknown as Repo;
}

const asha = {
  employeeId: 'emp-1',
  portalUserId: 'local-employee',
  displayName: 'Asha Rao',
  roles: ['EMPLOYEE'],
  permissions: ['transfer.request']
};

describe('portal-authentication.T06 sign-in', () => {
  let repository: Repo;
  let service: PortalSessionService;

  beforeEach(() => {
    repository = createRepository();
    repository.createSession.mockResolvedValue(undefined as never);
    service = new PortalSessionService({ repository, sessionTtlHours: 8 });
  });

  // portal-authentication.UT03
  it('establishes a session for an existing portal user holding a role', async () => {
    repository.findSignInSubject.mockResolvedValue(asha as never);

    const result = await service.signIn('local-employee');

    expect(result.user).toEqual({
      portalUserId: 'local-employee',
      displayName: 'Asha Rao',
      employeeId: 'emp-1',
      roles: ['EMPLOYEE'],
      permissions: ['transfer.request']
    });
    expect(result.token).toEqual(expect.any(String));
    expect(repository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        tokenHash: hashSessionToken(result.token),
        employeeId: 'emp-1',
        portalUserId: 'local-employee'
      })
    );
  });

  // portal-authentication.UT17 — the plaintext token is never handed to persistence.
  it('persists only the hash of the session token', async () => {
    repository.findSignInSubject.mockResolvedValue(asha as never);

    const result = await service.signIn('local-employee');
    const persisted = repository.createSession.mock.calls[0][0];

    expect(persisted.tokenHash).not.toBe(result.token);
    expect(JSON.stringify(persisted)).not.toContain(result.token);
  });

  it('sets an absolute expiry from the configured session lifetime', async () => {
    repository.findSignInSubject.mockResolvedValue(asha as never);

    const before = Date.now();
    const result = await service.signIn('local-employee');
    const expiresAt = repository.createSession.mock.calls[0][0].expiresAt.getTime();

    expect(expiresAt).toBeGreaterThanOrEqual(before + 8 * 60 * 60 * 1000);
    expect(expiresAt).toBeLessThanOrEqual(Date.now() + 8 * 60 * 60 * 1000 + 1000);
    expect(result.expiresAt.getTime()).toBe(expiresAt);
  });

  // portal-authentication.UT04
  it('gives a Super Administrator the employee-import and orchestration permissions', async () => {
    repository.findSignInSubject.mockResolvedValue({
      employeeId: 'emp-9',
      portalUserId: 'local-super-admin',
      displayName: 'Priya Nair',
      roles: ['SUPER_ADMIN'],
      permissions: ['employee.import', 'transfer.orchestrate']
    } as never);

    const result = await service.signIn('local-super-admin');

    expect(result.user.permissions).toEqual(
      expect.arrayContaining(['employee.import', 'transfer.orchestrate'])
    );
  });

  // portal-authentication.UT05
  it('gives a multi-role user the union of their role permissions without duplicates', async () => {
    repository.findSignInSubject.mockResolvedValue({
      employeeId: 'emp-2',
      portalUserId: 'local-manager',
      displayName: 'Vikram Sen',
      roles: ['EMPLOYEE', 'MANAGER'],
      permissions: ['transfer.request', 'transfer.approve.manager', 'transfer.request']
    } as never);

    const result = await service.signIn('local-manager');

    expect(result.user.permissions.sort()).toEqual([
      'transfer.approve.manager',
      'transfer.request'
    ]);
  });

  // portal-authentication.UT06
  it('refuses an unknown portal user without creating a session', async () => {
    repository.findSignInSubject.mockResolvedValue(null as never);

    await expect(service.signIn('nobody')).rejects.toBeInstanceOf(SignInFailedError);
    expect(repository.createSession).not.toHaveBeenCalled();
  });

  // portal-authentication.UT07 / TC-API02-03 — the two causes must be indistinguishable.
  it('refuses a portal user holding no organisational role with the same failure', async () => {
    repository.findSignInSubject.mockResolvedValue(null as never);
    const unknown = await service.signIn('nobody').catch((error: SignInFailedError) => error);

    repository.findSignInSubject.mockResolvedValue(null as never);
    const roleless = await service.signIn('no-roles').catch((error: SignInFailedError) => error);

    expect((unknown as SignInFailedError).code).toBe((roleless as SignInFailedError).code);
    expect((unknown as SignInFailedError).message).toBe((roleless as SignInFailedError).message);
  });

  // portal-authentication.UT09 — roles come from the database, never from the caller.
  it('ignores any role or permission the caller supplies', async () => {
    repository.findSignInSubject.mockResolvedValue(asha as never);

    const result = await service.signIn('local-employee', {
      roles: ['SUPER_ADMIN'],
      permissions: ['employee.import']
    } as never);

    expect(result.user.roles).toEqual(['EMPLOYEE']);
    expect(result.user.permissions).toEqual(['transfer.request']);
  });
});

describe('portal-authentication.T07 session resolution and sign-out', () => {
  let repository: Repo;
  let service: PortalSessionService;

  beforeEach(() => {
    repository = createRepository();
    service = new PortalSessionService({ repository, sessionTtlHours: 8 });
  });

  it('resolves a valid token to the signed-in identity', async () => {
    repository.findActiveSession.mockResolvedValue(asha as never);

    await expect(service.resolve('a-token')).resolves.toEqual(asha);
    expect(repository.findActiveSession).toHaveBeenCalledWith(hashSessionToken('a-token'));
  });

  // portal-authentication.UT11, UT13, UT15 — unknown, revoked and expired all present as "no identity".
  it.each(['unknown', 'revoked', 'expired'])('resolves a %s session to no identity', async () => {
    repository.findActiveSession.mockResolvedValue(null as never);

    await expect(service.resolve('a-token')).resolves.toBeNull();
  });

  it('resolves an absent token to no identity without querying', async () => {
    await expect(service.resolve(null)).resolves.toBeNull();
    expect(repository.findActiveSession).not.toHaveBeenCalled();
  });

  // portal-authentication.UT12
  it('revokes the session by its hash on sign-out', async () => {
    repository.revokeSession.mockResolvedValue(undefined as never);

    await service.signOut('a-token');

    expect(repository.revokeSession).toHaveBeenCalledWith(hashSessionToken('a-token'));
  });

  // portal-authentication.UT14 / TC-SESSION-07
  it('treats sign-out without a token as a no-op', async () => {
    await expect(service.signOut(null)).resolves.toBeUndefined();
    expect(repository.revokeSession).not.toHaveBeenCalled();
  });
});
