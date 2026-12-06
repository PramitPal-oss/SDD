/**
 * Portal authentication types.
 *
 * See .ai-context/specs/portal-authentication.spec.md and
 * .ai-context/decisions/ADR-0001-portal-session-authentication.md.
 */

/** An entry on the sign-in screen. Deliberately minimal: name, identifier and roles only. */
export interface PortalAccount {
  portalUserId: string;
  displayName: string;
  roles: string[];
  primaryRoleLabel: string;
}

/** The identity a resolved session carries into `req.portalIdentity`. */
export interface AuthenticatedPortalUser {
  employeeId: string;
  portalUserId: string;
  displayName: string;
  roles: string[];
  permissions: string[];
}

/** The result of a successful sign-in. The token leaves here only to be put in a cookie. */
export interface EstablishedSession {
  token: string;
  expiresAt: Date;
  user: AuthenticatedPortalUser;
}

export interface NewSessionRecord {
  tokenHash: string;
  employeeId: string;
  portalUserId: string;
  expiresAt: Date;
}
