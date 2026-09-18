/**
 * Organisational roles recognised by the portal (portal-authentication spec, "Roles and Permissions").
 *
 * Role assignment itself is a property of employee master data. This module only turns role codes
 * into the wording the sign-in screen and the application header display.
 */
const ROLE_LABELS: Record<string, string> = {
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
