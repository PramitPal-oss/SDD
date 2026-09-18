import type { Pool, PoolClient } from 'pg';
import {
  IMPORTABLE_ROLES,
  parsePortalRoles,
  resolvePortalUserId,
  type EmployeeImportRepository,
  type ExistingHrAssignment,
  type ParsedEmployeeRow,
  type ResolvedReferences
} from './employee-import.types.js';

function normaliseMap(rows: Array<{ code: string; id: string }>): Map<string, string> {
  return new Map(rows.map(({ code, id }) => [code.toUpperCase(), id]));
}

const upper = (value: string | null | undefined) => (value ?? '').trim().toUpperCase();

export class PostgresEmployeeImportRepository implements EmployeeImportRepository {
  constructor(private readonly pool: Pool) {}

  async resolveReferences(rows: ParsedEmployeeRow[]): Promise<ResolvedReferences> {
    const departmentCodes = [...new Set(rows.map((row) => upper(row.departmentCode)))];
    const locationCodes = [...new Set(rows.map((row) => upper(row.locationCode)))];
    const jobCodes = [...new Set(rows.map((row) => upper(row.jobPositionCode)))];
    // Managers, Assigned HR and Assigned HRVP may all point at employees already in PostgreSQL.
    const referencedCodes = [...new Set(rows.flatMap((row) => [
      upper(row.managerEmployeeCode),
      upper(row.assignedHrEmployeeCode),
      upper(row.assignedHrvpEmployeeCode)
    ].filter((code) => code.length > 0)))];
    const employeeCodes = rows.map((row) => upper(row.employeeCode));
    const emails = rows.map((row) => row.email.toLowerCase());
    const portalUserIds = rows.map((row) => resolvePortalUserId(row).toLowerCase());

    const [departments, locations, jobs, referenced, duplicates, roles, assignments] = await Promise.all([
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM departments WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [departmentCodes, 'ACTIVE']),
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM locations WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [locationCodes, 'ACTIVE']),
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM job_positions WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [jobCodes, 'ACTIVE']),
      this.pool.query<{ id: string; code: string; roles: string[] | null }>(
        `SELECT e.id, e.employee_code AS code,
                coalesce(array_agg(r.code) FILTER (WHERE r.code IS NOT NULL), ARRAY[]::varchar[]) AS roles
           FROM employees e
           LEFT JOIN employee_roles er ON er.employee_id = e.id
           LEFT JOIN roles r ON r.id = er.role_id
          WHERE UPPER(e.employee_code) = ANY($1::text[])
          GROUP BY e.id, e.employee_code`,
        [referencedCodes]
      ),
      this.pool.query<{ employee_code: string; email: string; portal_user_id: string | null }>(
        `SELECT employee_code, email, portal_user_id FROM employees
          WHERE UPPER(employee_code) = ANY($1::text[])
             OR LOWER(email) = ANY($2::text[])
             OR LOWER(portal_user_id) = ANY($3::text[])`,
        [employeeCodes, emails, portalUserIds]
      ),
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM roles WHERE code = ANY($1::text[])', [[...IMPORTABLE_ROLES]]),
      this.pool.query<{ department_code: string; location_code: string | null; assignment_type: 'HR' | 'HRVP'; employee_code: string }>(
        `SELECT d.code AS department_code, l.code AS location_code, a.assignment_type, e.employee_code
           FROM department_hr_assignments a
           JOIN departments d ON d.id = a.department_id
           JOIN employees e ON e.id = a.hr_employee_id
           LEFT JOIN locations l ON l.id = a.location_id
          WHERE UPPER(d.code) = ANY($1::text[])`,
        [departmentCodes]
      )
    ]);

    const existingHrAssignments: ExistingHrAssignment[] = assignments.rows.map((row) => ({
      departmentCode: row.department_code.toUpperCase(),
      locationCode: row.location_code ? row.location_code.toUpperCase() : null,
      assignmentType: row.assignment_type,
      employeeCode: row.employee_code.toUpperCase()
    }));

    return {
      departments: normaliseMap(departments.rows),
      locations: normaliseMap(locations.rows),
      jobPositions: normaliseMap(jobs.rows),
      existingEmployees: new Map(referenced.rows.map((row) => [
        row.code.toUpperCase(),
        { id: row.id, employeeCode: row.code, roles: row.roles ?? [] }
      ])),
      existingEmployeeCodes: new Set(duplicates.rows.map((row) => row.employee_code.toUpperCase())),
      existingEmails: new Set(duplicates.rows.map((row) => row.email.toLowerCase())),
      existingPortalUserIds: new Set(
        duplicates.rows.flatMap((row) => (row.portal_user_id ? [row.portal_user_id.toLowerCase()] : []))
      ),
      existingHrAssignments,
      roleIds: normaliseMap(roles.rows)
    };
  }

  /**
   * One transaction: employees, then reporting lines, then portal roles, then the department -> HR
   * mapping. Employees are inserted before any relationship is written so workbook row order never
   * affects whether a manager or an HR user can be resolved, and the deferred HR-mapping constraint
   * installed by migration 010 is evaluated once at COMMIT.
   */
  async persistImport(rows: ParsedEmployeeRow[], refs: ResolvedReferences): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const newIds = new Map<string, string>();
      for (const row of rows) {
        const result = await client.query<{ id: string }>(
          `INSERT INTO employees
            (employee_code, first_name, last_name, email, department_id, location_id, job_position_id,
             employment_status, portal_user_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
          [
            row.employeeCode, row.firstName, row.lastName, row.email.toLowerCase(),
            refs.departments.get(upper(row.departmentCode)),
            refs.locations.get(upper(row.locationCode)),
            refs.jobPositions.get(upper(row.jobPositionCode)),
            upper(row.employmentStatus),
            // Without this an imported employee holds roles but no portal identity, so nobody can
            // ever sign in as them and the import produces employees that cannot act (BRD §11.1).
            resolvePortalUserId(row)
          ]
        );
        newIds.set(upper(row.employeeCode), result.rows[0].id);
      }
      await this.persistRelationships(client, rows, refs, newIds);
      await this.persistHrAssignments(client, rows, refs, newIds);
      await client.query('COMMIT');
      return rows.length;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private resolveEmployeeId(
    code: string,
    refs: ResolvedReferences,
    ids: Map<string, string>
  ): string | undefined {
    return ids.get(code) ?? refs.existingEmployees.get(code)?.id;
  }

  private async persistRelationships(
    client: PoolClient,
    rows: ParsedEmployeeRow[],
    refs: ResolvedReferences,
    ids: Map<string, string>
  ) {
    for (const row of rows) {
      const employeeId = ids.get(upper(row.employeeCode))!;
      if (row.managerEmployeeCode) {
        const managerId = this.resolveEmployeeId(upper(row.managerEmployeeCode), refs, ids);
        await client.query('UPDATE employees SET manager_employee_id = $1, updated_at = NOW() WHERE id = $2', [managerId, employeeId]);
      }
      for (const role of parsePortalRoles(row.portalRoles)) {
        await client.query(
          'INSERT INTO employee_roles (employee_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING',
          [employeeId, refs.roleIds.get(role)]
        );
      }
    }
  }

  /**
   * The Assigned HR column describes a department/location mapping, not a per-employee attribute.
   * It is therefore written once per distinct scope into `department_hr_assignments`; nothing is
   * duplicated onto the employee rows.
   */
  private async persistHrAssignments(
    client: PoolClient,
    rows: ParsedEmployeeRow[],
    refs: ResolvedReferences,
    ids: Map<string, string>
  ) {
    const hrScopes = new Map<string, { department: string; location: string; hr: string }>();
    const hrvpScopes = new Map<string, string>();

    for (const row of rows) {
      const department = upper(row.departmentCode);
      const location = upper(row.locationCode);
      const hr = upper(row.assignedHrEmployeeCode);
      if (hr) hrScopes.set(`${department}|${location}`, { department, location, hr });
      const hrvp = upper(row.assignedHrvpEmployeeCode);
      if (hrvp) hrvpScopes.set(department, hrvp);
    }

    for (const { department, location, hr } of hrScopes.values()) {
      await client.query(
        `INSERT INTO department_hr_assignments (department_id, location_id, assignment_type, hr_employee_id)
         VALUES ($1, $2, 'HR', $3)
         ON CONFLICT DO NOTHING`,
        [refs.departments.get(department), refs.locations.get(location), this.resolveEmployeeId(hr, refs, ids)]
      );
    }

    for (const [department, hrvp] of hrvpScopes) {
      await client.query(
        `INSERT INTO department_hr_assignments (department_id, location_id, assignment_type, hr_employee_id)
         VALUES ($1, NULL, 'HRVP', $2)
         ON CONFLICT DO NOTHING`,
        [refs.departments.get(department), this.resolveEmployeeId(hrvp, refs, ids)]
      );
    }
  }
}
