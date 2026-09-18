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

/** Hard ceiling on one page of sign-in accounts, whatever the caller asks for. */
export const MAX_ACCOUNT_RESULTS = 50;
export const DEFAULT_ACCOUNT_RESULTS = 20;

export interface AccountSearchResult {
  accounts: PortalAccount[];
  /** How many accounts the filter matches in total, so the screen can say the list is truncated. */
  total: number;
  truncated: boolean;
}

export class PortalSessionService {
  constructor(private readonly deps: Dependencies) {}

  /**
   * Searches the portal users offered on the sign-in screen.
   *
   * Bounded in SQL rather than in the browser: after an employee import the portal holds hundreds
   * of sign-in accounts, and this endpoint is reachable before sign-in, so it must never hand out
   * the whole directory in one response.
   */
  async searchAccounts(search: string, limit: number): Promise<AccountSearchResult> {
    const trimmed = search.trim();
    const bounded = Math.min(Math.max(Math.trunc(limit) || 0, 1), MAX_ACCOUNT_RESULTS);
    const [accounts, total] = await Promise.all([
      this.deps.repository.listAccounts({ search: trimmed, limit: bounded }),
      this.deps.repository.countAccounts(trimmed)
    ]);
    return { accounts, total, truncated: total > accounts.length };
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
