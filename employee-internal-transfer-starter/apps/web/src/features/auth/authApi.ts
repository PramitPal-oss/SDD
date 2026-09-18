import { apiClient } from '../../lib/apiClient';

export interface PortalAccount {
  portalUserId: string;
  displayName: string;
  roles: string[];
  primaryRoleLabel: string;
}

export interface SignedInUser {
  portalUserId: string;
  displayName: string;
  roles: string[];
  permissions: string[];
}

export interface PortalAccountPage {
  accounts: PortalAccount[];
  /** How many accounts match in total, so the screen can say the list is truncated. */
  total: number;
  truncated: boolean;
}

/**
 * Searches the portal users offered on the sign-in screen.
 *
 * The filter runs on the server. After an employee import the portal holds hundreds of sign-in
 * accounts, so the screen asks for a page that matches what was typed rather than downloading the
 * whole directory and filtering in the browser.
 */
export async function searchPortalAccounts(search = '', limit = 20): Promise<PortalAccountPage> {
  const { data } = await apiClient.get<PortalAccountPage>('/v1/auth/accounts', {
    params: { q: search, limit }
  });
  return { accounts: data.accounts, total: data.total, truncated: data.truncated };
}

export async function loadCurrentSession(): Promise<SignedInUser | null> {
  try {
    const { data } = await apiClient.get<{ user: SignedInUser }>('/v1/auth/session');
    return data.user;
  } catch (error) {
    // Not being signed in is an answer, not a failure: it renders the sign-in screen.
    if (isUnauthenticated(error)) return null;
    throw error;
  }
}

export async function signIn(portalUserId: string): Promise<SignedInUser> {
  const { data } = await apiClient.post<{ user: SignedInUser }>('/v1/auth/session', { portalUserId });
  return data.user;
}

export async function signOut(): Promise<void> {
  await apiClient.delete('/v1/auth/session');
}

export function isUnauthenticated(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 401;
}
