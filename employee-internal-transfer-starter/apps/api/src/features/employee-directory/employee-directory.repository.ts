import type { Pool } from 'pg';
import type {
  DirectoryQuery,
  EmployeeDirectoryEntry,
  EmployeeDirectoryRepository,
  EmployeeOrgProfile,
  EmployeeRelationFacts,
  ViewerContext
} from './employee-directory.types.js';
import { resolveAccessBasis } from './employee-directory.access.js';

/**
 * Every column here comes from the `employee_org_assignments` view created in migration 010, so the
 * Assigned HR / HRVP is resolved from `department_hr_assignments` rather than read from a duplicated
 * column on the employee row.
 */
const PROFILE_COLUMNS = `
  o.employee_id, o.employee_code, o.first_name, o.last_name, o.email, o.employment_status,
  o.portal_user_id, o.department_code, o.department_name, o.location_code, o.location_name,
  o.job_position_code, o.job_position_name,
  o.manager_employee_id, o.manager_employee_code, o.manager_first_name, o.manager_last_name,
  o.hr_employee_id, hr.employee_code AS hr_employee_code, hr.first_name AS hr_first_name, hr.last_name AS hr_last_name,
  o.hrvp_employee_id, vp.employee_code AS hrvp_employee_code, vp.first_name AS hrvp_first_name, vp.last_name AS hrvp_last_name
`;

const PROFILE_FROM = `
  FROM employee_org_assignments o
  LEFT JOIN employees hr ON hr.id = o.hr_employee_id
  LEFT JOIN employees vp ON vp.id = o.hrvp_employee_id
`;

/**
 * The SQL mirror of `resolveAccessBasis`, so an employee the viewer has no relationship with is
 * never read. Declared once and shared by the list and the count, which is what keeps the page and
 * its "there are more" indicator describing the same set.
 *
 * $1 viewer employee id · $2 viewer portal user id · $3 holds CRO · $4 holds HR or HRVP
 */
const VISIBILITY_PREDICATE = `
     $3::boolean
  OR o.employee_id = $1::uuid
  OR o.portal_user_id = $2
  OR o.manager_employee_id = $1::uuid
  OR ($4::boolean AND (o.hr_employee_id = $1::uuid OR o.hrvp_employee_id = $1::uuid))
`;

/** $5 search term; empty matches everything. Bound as a parameter, never concatenated. */
const SEARCH_PREDICATE = `
     $5 = ''
  OR o.first_name || ' ' || o.last_name ILIKE '%' || $5 || '%'
  OR o.employee_code ILIKE '%' || $5 || '%'
  OR o.department_name ILIKE '%' || $5 || '%'
  OR o.location_name ILIKE '%' || $5 || '%'
  OR o.job_position_name ILIKE '%' || $5 || '%'
`;

interface ProfileRow {
  employee_id: string;
  employee_code: string;
  first_name: string;
  last_name: string;
  email: string;
  employment_status: string;
  portal_user_id: string | null;
  department_code: string;
  department_name: string;
  location_code: string;
  location_name: string;
  job_position_code: string;
  job_position_name: string;
  manager_employee_id: string | null;
  manager_employee_code: string | null;
  manager_first_name: string | null;
  manager_last_name: string | null;
  hr_employee_id: string | null;
  hr_employee_code: string | null;
  hr_first_name: string | null;
  hr_last_name: string | null;
  hrvp_employee_id: string | null;
  hrvp_employee_code: string | null;
  hrvp_first_name: string | null;
  hrvp_last_name: string | null;
}

function person(code: string | null, first: string | null, last: string | null) {
  return code ? { employeeId: code, name: `${first ?? ''} ${last ?? ''}`.trim() } : null;
}

function toProfile(row: ProfileRow): EmployeeOrgProfile {
  return {
    employeeId: row.employee_code,
    name: `${row.first_name} ${row.last_name}`,
    email: row.email,
    employmentStatus: row.employment_status,
    location: { code: row.location_code, name: row.location_name },
    department: { code: row.department_code, name: row.department_name },
    role: { code: row.job_position_code, name: row.job_position_name },
    reportingManager: person(row.manager_employee_code, row.manager_first_name, row.manager_last_name),
    assignedHr: person(row.hr_employee_code, row.hr_first_name, row.hr_last_name),
    assignedHrvp: person(row.hrvp_employee_code, row.hrvp_first_name, row.hrvp_last_name)
  };
}

function toRelations(row: ProfileRow): EmployeeRelationFacts {
  return {
    employeeId: row.employee_id,
    portalUserId: row.portal_user_id,
    managerEmployeeId: row.manager_employee_id,
    hrEmployeeId: row.hr_employee_id,
    hrvpEmployeeId: row.hrvp_employee_id
  };
}

export class PostgresEmployeeDirectoryRepository implements EmployeeDirectoryRepository {
  constructor(private readonly pool: Pool) {}

  async findViewerByPortalUserId(portalUserId: string): Promise<ViewerContext | null> {
    const { rows } = await this.pool.query<{ id: string; role_code: string | null }>(
      `SELECT e.id, r.code AS role_code
         FROM employees e
         LEFT JOIN employee_roles er ON er.employee_id = e.id
         LEFT JOIN roles r ON r.id = er.role_id
        WHERE e.portal_user_id = $1`,
      [portalUserId]
    );
    if (rows.length === 0) return null;
    return {
      employeeId: rows[0].id,
      portalUserId,
      roles: rows.map((row) => row.role_code).filter((code): code is string => Boolean(code))
    };
  }

  async findProfileByPortalUserId(portalUserId: string) {
    const { rows } = await this.pool.query<ProfileRow>(
      `SELECT ${PROFILE_COLUMNS} ${PROFILE_FROM} WHERE o.portal_user_id = $1`,
      [portalUserId]
    );
    const row = rows[0];
    return row ? { profile: toProfile(row), relations: toRelations(row) } : null;
  }

  async findProfileByEmployeeCode(employeeCode: string) {
    const { rows } = await this.pool.query<ProfileRow>(
      `SELECT ${PROFILE_COLUMNS} ${PROFILE_FROM} WHERE UPPER(o.employee_code) = UPPER($1)`,
      [employeeCode]
    );
    const row = rows[0];
    return row ? { profile: toProfile(row), relations: toRelations(row) } : null;
  }

  /**
   * The visibility predicate lives inside the SQL so an unauthorised employee is never loaded into
   * memory and then filtered out. It mirrors `resolveAccessBasis`; the basis for each returned row
   * is then derived by that same function, so the two cannot drift apart unnoticed.
   *
   * Searched and bounded in the same query. An organisation-level authority may see every employee,
   * so after an employee import an unbounded list would be hundreds of rows — and would get slower
   * the more employees the portal holds.
   */
  async listVisibleFor(viewer: ViewerContext, { search, limit }: DirectoryQuery): Promise<EmployeeDirectoryEntry[]> {
    const isCro = viewer.roles.includes('CRO');
    const isHr = viewer.roles.includes('HR') || viewer.roles.includes('HRVP');
    const { rows } = await this.pool.query<ProfileRow>(
      `SELECT ${PROFILE_COLUMNS} ${PROFILE_FROM}
        WHERE (${VISIBILITY_PREDICATE})
          AND (${SEARCH_PREDICATE})
        ORDER BY o.first_name, o.last_name
        LIMIT $6`,
      [viewer.employeeId, viewer.portalUserId, isCro, isHr, search, limit]
    );

    return rows.flatMap((row) => {
      const basis = resolveAccessBasis(viewer, toRelations(row));
      if (!basis) return [];
      const profile = toProfile(row);
      return [{
        employeeId: profile.employeeId,
        name: profile.name,
        department: profile.department,
        location: profile.location,
        role: profile.role,
        reportingManager: profile.reportingManager,
        assignedHr: profile.assignedHr,
        accessBasis: basis
      }];
    });
  }

  async countVisibleFor(viewer: ViewerContext, search: string): Promise<number> {
    const isCro = viewer.roles.includes('CRO');
    const isHr = viewer.roles.includes('HR') || viewer.roles.includes('HRVP');
    const { rows } = await this.pool.query<{ total: string }>(
      `SELECT count(*) AS total
         FROM employee_org_assignments o
        WHERE (${VISIBILITY_PREDICATE})
          AND (${SEARCH_PREDICATE})`,
      [viewer.employeeId, viewer.portalUserId, isCro, isHr, search]
    );
    return Number(rows[0]?.total ?? 0);
  }
}
