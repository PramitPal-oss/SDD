/**
 * Role presentation and navigation mapping.
 *
 * Deciding which screens to offer is a usability behaviour only. Every action is authorised again
 * on the backend, so nothing here is a security control (portal-authentication.AC10).
 */
export const ROLE_LABELS: Record<string, string> = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  HR: 'Human Resources',
  SUPER_ADMIN: 'Super Administrator'
};

// Most specific role first, so a user holding several is described by the one that explains what
// they are here to do.
const ROLE_PRECEDENCE = ['SUPER_ADMIN', 'HR', 'MANAGER', 'EMPLOYEE'];

export function roleLabel(code: string): string {
  return ROLE_LABELS[code] ?? code;
}

export function primaryRoleLabel(roles: string[]): string {
  const primary = ROLE_PRECEDENCE.find((code) => roles.includes(code)) ?? roles[0];
  return primary ? roleLabel(primary) : '';
}

export type View = 'request' | 'progress' | 'approvals' | 'confirmation' | 'import';

export interface NavigationItem {
  view: View;
  label: string;
  roles: string[];
}

export const NAVIGATION: NavigationItem[] = [
  { view: 'request', label: 'Request a transfer', roles: ['EMPLOYEE'] },
  { view: 'progress', label: 'My transfer progress', roles: ['EMPLOYEE'] },
  { view: 'approvals', label: 'Approvals', roles: ['MANAGER', 'HR'] },
  { view: 'import', label: 'Employee import', roles: ['SUPER_ADMIN'] }
];

export function navigationFor(roles: string[]): NavigationItem[] {
  return NAVIGATION.filter((item) => item.roles.some((role) => roles.includes(role)));
}
