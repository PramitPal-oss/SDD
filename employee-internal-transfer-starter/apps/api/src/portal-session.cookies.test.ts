import {
  PORTAL_SESSION_COOKIE,
  clearedSessionCookie,
  readSessionCookie,
  serialiseSessionCookie
} from './features/portal-session/portal-session.cookies.js';

describe('portal-authentication.T04 session cookie', () => {
  // portal-authentication.UT16 / TC-API02-01
  it('serialises the session cookie with the required protective flags', () => {
    const cookie = serialiseSessionCookie('token-value', { maxAgeSeconds: 28_800, secure: false });

    expect(cookie).toContain(`${PORTAL_SESSION_COOKIE}=token-value`);
    expect(cookie).toContain('HttpOnly');
    expect(cookie).toContain('SameSite=Lax');
    expect(cookie).toContain('Path=/');
    expect(cookie).toContain('Max-Age=28800');
    expect(cookie).not.toContain('Secure');
  });

  it('marks the cookie Secure when the portal is served over TLS', () => {
    expect(serialiseSessionCookie('t', { maxAgeSeconds: 10, secure: true })).toContain('Secure');
  });

  it('expires the cookie when clearing it', () => {
    const cookie = clearedSessionCookie({ secure: false });

    expect(cookie).toContain(`${PORTAL_SESSION_COOKIE}=;`);
    expect(cookie).toContain('Max-Age=0');
    expect(cookie).toContain('HttpOnly');
  });

  it('reads the session token from a cookie header', () => {
    expect(readSessionCookie(`${PORTAL_SESSION_COOKIE}=abc123`)).toBe('abc123');
  });

  // portal-authentication.TC-SESSION-05
  it('finds the session cookie alongside unrelated cookies', () => {
    const header = `theme=dark; ${PORTAL_SESSION_COOKIE}=abc123; locale=en-GB`;

    expect(readSessionCookie(header)).toBe('abc123');
  });

  // portal-authentication.TC-SESSION-04 — a malformed header must not throw.
  it.each([undefined, '', '   ', 'not-a-cookie', '=;;=', 'other=1'])(
    'returns no token for header %p',
    (header) => {
      expect(readSessionCookie(header)).toBeNull();
    }
  );

  it('decodes a percent-encoded cookie value', () => {
    expect(readSessionCookie(`${PORTAL_SESSION_COOKIE}=a%2Bb`)).toBe('a+b');
  });
});
