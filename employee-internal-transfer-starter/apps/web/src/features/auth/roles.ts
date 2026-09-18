/**
 * Role presentation and navigation mapping.
 *
 * Deciding which screens to offer is a usability behaviour only. Every action is authorised again
 * on the backend, so nothing here is a security control (portal-authentication.AC10). In
 * particular, the employee directory screen is offered to every signed-in user: what it shows is
 * decided by that user's organisational relationships, on the server.
 */
export const ROLE_LABELS: Record<string, string> = {
  EMPLOYEE: 'Employee',
  MANAGER: 'Manager',
  HR: 'Human Resources',
  HRVP: 'HR Vice President',
  CRO: 'Chief Resourcing Officer',
  SUPER_ADMIN: 'Super Administrator'
};

// Most specific role first, so a user holding several is described by the one that explains what
// they are here to do.
const ROLE_PRECEDENCE = ['SUPER_ADMIN', 'CRO', 'HRVP', 'HR', 'MANAGER', 'EMPLOYEE'];

export function roleLabel(code: string): string {
  return ROLE_LABELS[code] ?? code;
}

export function primaryRoleLabel(roles: string[]): string {
  const primary = ROLE_PRECEDENCE.find((code) => roles.includes(code)) ?? roles[0];
  return primary ? roleLabel(primary) : '';
}

export type View = 'request' | 'progress' | 'approvals' | 'confirmation' | 'import' | 'people';

export interface NavigationItem {
  view: View;
  label: string;
  roles: string[];
}

// Every recognised role reaches the employee-details screen, because every one of them has at
// least their own record to look at. What the screen then shows is decided on the server from the
// viewer's organisational relationships, never from this list. A user holding no recognised role
// still reaches nothing at all.
const ALL_PORTAL_ROLES = ['EMPLOYEE', 'MANAGER', 'HR', 'HRVP', 'CRO', 'SUPER_ADMIN'];

export const NAVIGATION: NavigationItem[] = [
  { view: 'request', label: 'Request a transfer', roles: ['EMPLOYEE'] },
  { view: 'progress', label: 'My transfer progress', roles: ['EMPLOYEE'] },
  { view: 'approvals', label: 'Approvals', roles: ['MANAGER', 'HR', 'HRVP', 'CRO'] },
  { view: 'import', label: 'Employee import', roles: ['SUPER_ADMIN'] },
  // Last, so every role still lands on the screen that explains what they are here to do.
  { view: 'people', label: 'Employee details', roles: ALL_PORTAL_ROLES }
];

export function navigationFor(roles: string[]): NavigationItem[] {
  return NAVIGATION.filter((item) => item.roles.some((role) => roles.includes(role)));
}
