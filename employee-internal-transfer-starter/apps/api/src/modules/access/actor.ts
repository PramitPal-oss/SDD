import { q } from '../../db/pool.js';

export type Capability = 'EMPLOYEE' | 'MANAGER' | 'HR' | 'HRVP' | 'CEO' | 'CTO' | 'HEAD_HR' | 'HEAD_OPS' | 'SUPER_ADMIN';

/** The signed-in person, with what they may do. Derived from data on every request, never supplied by the client. */
export interface Actor {
  id: string;
  code: string;
  portalUserId: string;
  name: string;
  email: string;
  departmentId: string;
  departmentName: string;
  locationId: string;
  locationName: string;
  jobRoleName: string;
  status: 'ACTIVE' | 'SERVING_NOTICE' | 'INACTIVE';
  managerId: string | null;
  benched: boolean;
  capabilities: Capability[];
  isManager: boolean;
  isHr: boolean;
  isHrvp: boolean;
}

export const HEAD_ROLES: Capability[] = ['CEO', 'CTO', 'HEAD_HR', 'HEAD_OPS'];

export async function loadActor(employeeId: string): Promise<Actor | null> {
  const rows = await q(
    `SELECT e.id, e.employee_code, e.portal_user_id, e.first_name, e.last_name, e.email, e.employment_status, e.manager_id,
            e.department_id, d.name AS department_name, e.location_id, l.name AS location_name, r.name AS role_name,
            EXISTS (SELECT 1 FROM employees x WHERE x.manager_id = e.id AND x.employment_status <> 'INACTIVE') AS is_manager,
            EXISTS (SELECT 1 FROM hr_assignments h WHERE h.hr_employee_id = e.id) AS is_hr,
            EXISTS (SELECT 1 FROM department_hrvp v WHERE v.hrvp_employee_id = e.id) AS is_hrvp,
            COALESCE((SELECT array_agg(p.role) FROM portal_roles p WHERE p.employee_id = e.id), '{}') AS portal_roles
       FROM employees e
       JOIN departments d ON d.id = e.department_id
       JOIN locations l ON l.id = e.location_id
       JOIN job_roles r ON r.id = e.job_role_id
      WHERE e.id = $1`,
    [employeeId]
  );
  const row = rows[0];
  if (!row) return null;
  const capabilities: Capability[] = ['EMPLOYEE'];
  if (row.is_manager) capabilities.push('MANAGER');
  if (row.is_hr) capabilities.push('HR');
  if (row.is_hrvp) capabilities.push('HRVP');
  capabilities.push(...(row.portal_roles as Capability[]));
  return {
    id: row.id,
    code: row.employee_code,
    portalUserId: row.portal_user_id,
    name: `${row.first_name} ${row.last_name}`,
    email: row.email,
    departmentId: row.department_id,
    departmentName: row.department_name,
    locationId: row.location_id,
    locationName: row.location_name,
    jobRoleName: row.role_name,
    status: row.employment_status,
    managerId: row.manager_id,
    benched: row.manager_id === null,
    capabilities,
    isManager: row.is_manager,
    isHr: row.is_hr,
    isHrvp: row.is_hrvp
  };
}

export const hasCapability = (actor: Actor, ...wanted: Capability[]): boolean =>
  wanted.some((c) => actor.capabilities.includes(c));
