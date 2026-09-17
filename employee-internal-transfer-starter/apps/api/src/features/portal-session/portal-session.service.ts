import { SignInFailedError } from './portal-session.errors.js';
import type { PortalSessionRepository } from './portal-session.repository.js';
import { createSessionToken, hashSessionToken } from './portal-session.tokens.js';
import type {
  AuthenticatedPortalUser,
  EstablishedSession,
  PortalAccount
} from './portal-session.types.js';

interface Dependencies {
  repository: PortalSessionRepository;
  sessionTtlHours: number;
}

export class PortalSessionService {
  constructor(private readonly deps: Dependencies) {}

  listAccounts(): Promise<PortalAccount[]> {
    return this.deps.repository.listAccounts();
  }

  /**
   * Establishes a session for an existing portal user.
   *
   * The signature takes only the portal user identifier: roles and permissions are read from
   * employee master data and are never accepted from the caller (portal-authentication.AC5).
   */
  async signIn(portalUserId: string): Promise<EstablishedSession> {
    const subject = await this.deps.repository.findSignInSubject(portalUserId);
    // Covers both an unknown portal user and one holding no organisational role. Neither is
    // reported separately, so the endpoint cannot be used to enumerate portal users.
    if (!subject) throw new SignInFailedError();

    const token = createSessionToken();
    const expiresAt = new Date(Date.now() + this.deps.sessionTtlHours * 60 * 60 * 1000);

    await this.deps.repository.createSession({
      tokenHash: hashSessionToken(token),
      employeeId: subject.employeeId,
      portalUserId: subject.portalUserId,
      expiresAt
    });

    return {
      token,
      expiresAt,
      user: { ...subject, permissions: [...new Set(subject.permissions)] }
    };
  }

  /**
   * Resolves a presented token. An unknown, revoked or expired session yields no identity rather
   * than an error, so the existing deny-by-default guards produce the 401.
   */
  async resolve(token: string | null): Promise<AuthenticatedPortalUser | null> {
    if (!token) return null;
    return this.deps.repository.findActiveSession(hashSessionToken(token));
  }

  async signOut(token: string | null): Promise<void> {
    if (!token) return;
    await this.deps.repository.revokeSession(hashSessionToken(token));
  }
}
