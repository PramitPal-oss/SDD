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

export async function loadPortalAccounts(): Promise<PortalAccount[]> {
  const { data } = await apiClient.get<{ accounts: PortalAccount[] }>('/v1/auth/accounts');
  return data.accounts;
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
