/**
 * Sign-in failure.
 *
 * There is exactly one failure shape. An unknown portal user and a portal user holding no
 * organisational role must be indistinguishable to the caller (portal-authentication.AC4),
 * otherwise the endpoint becomes a portal-user enumeration oracle.
 */
export class SignInFailedError extends Error {
  public readonly status = 401;
  public readonly code = 'SIGN_IN_FAILED';

  constructor() {
    super('Sign-in failed.');
    this.name = 'SignInFailedError';
  }
}
