import {
  createSessionToken,
  hashSessionToken
} from './features/portal-session/portal-session.tokens.js';

describe('portal-authentication.T03 session tokens', () => {
  it('generates an opaque token with at least 128 bits of entropy', () => {
    const token = createSessionToken();

    // base64url encodes 6 bits per character, so 32 random bytes is 43 characters.
    expect(token).toMatch(/^[A-Za-z0-9_-]{40,}$/);
    expect(Buffer.from(token, 'base64url').length).toBeGreaterThanOrEqual(16);
  });

  it('does not repeat a token', () => {
    const tokens = new Set(Array.from({ length: 200 }, () => createSessionToken()));

    expect(tokens.size).toBe(200);
  });

  // portal-authentication.UT17 — a database disclosure must not yield usable sessions.
  it('stores a one-way hash that is not the token itself', () => {
    const token = createSessionToken();
    const hash = hashSessionToken(token);

    expect(hash).not.toBe(token);
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(hash).not.toContain(token);
  });

  it('hashes the same token to the same value and different tokens differently', () => {
    const token = createSessionToken();

    expect(hashSessionToken(token)).toBe(hashSessionToken(token));
    expect(hashSessionToken(token)).not.toBe(hashSessionToken(createSessionToken()));
  });
});
