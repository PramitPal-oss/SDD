import { createHash, randomBytes } from 'node:crypto';

// 32 bytes is 256 bits of entropy, well above the 128-bit floor the specification sets.
const TOKEN_BYTES = 32;

export function createSessionToken(): string {
  return randomBytes(TOKEN_BYTES).toString('base64url');
}

/**
 * Sessions are stored as a one-way hash so that read access to the database does not yield usable
 * sessions (portal-authentication.AC13). Lookup is by unique index on the hash, so no plaintext
 * comparison is performed and no constant-time compare is required.
 */
export function hashSessionToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
