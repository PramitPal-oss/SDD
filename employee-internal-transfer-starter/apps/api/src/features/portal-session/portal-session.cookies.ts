export const PORTAL_SESSION_COOKIE = 'portal_session';

interface CookieOptions {
  maxAgeSeconds: number;
  secure: boolean;
}

function attributes(maxAgeSeconds: number, secure: boolean): string {
  // HttpOnly keeps the token away from injected script; SameSite=Lax stops a cross-site request
  // from carrying it on a state-changing method.
  const parts = ['Path=/', 'HttpOnly', 'SameSite=Lax', `Max-Age=${maxAgeSeconds}`];
  if (secure) parts.push('Secure');
  return parts.join('; ');
}

export function serialiseSessionCookie(token: string, options: CookieOptions): string {
  return `${PORTAL_SESSION_COOKIE}=${encodeURIComponent(token)}; ${attributes(options.maxAgeSeconds, options.secure)}`;
}

export function clearedSessionCookie(options: { secure: boolean }): string {
  return `${PORTAL_SESSION_COOKIE}=; ${attributes(0, options.secure)}`;
}

/**
 * Reads the session token out of a request Cookie header.
 *
 * A malformed, absent or unrelated header yields null rather than throwing, so an unusable cookie
 * simply produces no identity and the deny-by-default guards take over.
 */
export function readSessionCookie(header: string | undefined | null): string | null {
  if (!header) return null;

  for (const pair of header.split(';')) {
    const separator = pair.indexOf('=');
    if (separator < 1) continue;
    if (pair.slice(0, separator).trim() !== PORTAL_SESSION_COOKIE) continue;

    const raw = pair.slice(separator + 1).trim();
    if (!raw) return null;
    try {
      return decodeURIComponent(raw);
    } catch {
      // A value that is not valid percent-encoding cannot be a token this server issued.
      return null;
    }
  }
  return null;
}
