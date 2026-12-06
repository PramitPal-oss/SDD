import { apiClient } from '../../lib/apiClient';

export type Capability =
  | 'EMPLOYEE' | 'MANAGER' | 'HR' | 'HRVP' | 'CEO' | 'CTO' | 'HEAD_HR' | 'HEAD_OPS' | 'SUPER_ADMIN';

export interface SignedInUser {
  userId: string;
  employeeCode: string;
  displayName: string;
  capabilities: Capability[];
}

export interface Account {
  userId: string;
  displayName: string;
  employeeCode: string;
  department: string;
  roles: string[];
}

export async function searchAccounts(search = ''): Promise<{ items: Account[]; total: number }> {
  const { data } = await apiClient.get('/v1/auth/accounts', { params: { q: search } });
  return data;
}

export async function loadCurrentSession(): Promise<SignedInUser | null> {
  try {
    const { data } = await apiClient.get<SignedInUser>('/v1/auth/session');
    return data;
  } catch (error) {
    if (isUnauthenticated(error)) return null;
    throw error;
  }
}

export async function signIn(userId: string): Promise<SignedInUser> {
  const { data } = await apiClient.post<SignedInUser>('/v1/auth/session', { userId });
  return data;
}

export async function signOut(): Promise<void> {
  await apiClient.delete('/v1/auth/session');
}

export function isUnauthenticated(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 401;
}
