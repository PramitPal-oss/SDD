import type { Pool, PoolClient } from 'pg';
import type { EmployeeImportRepository, ParsedEmployeeRow, ResolvedReferences } from './employee-import.types.js';

function normaliseMap(rows: Array<{ code: string; id: string }>): Map<string, string> {
  return new Map(rows.map(({ code, id }) => [code.toUpperCase(), id]));
}

export class PostgresEmployeeImportRepository implements EmployeeImportRepository {
  constructor(private readonly pool: Pool) {}

  async resolveReferences(rows: ParsedEmployeeRow[]): Promise<ResolvedReferences> {
    const departmentCodes = [...new Set(rows.map((row) => row.departmentCode.toUpperCase()))];
    const locationCodes = [...new Set(rows.map((row) => row.locationCode.toUpperCase()))];
    const jobCodes = [...new Set(rows.map((row) => row.jobPositionCode.toUpperCase()))];
    const managerCodes = [...new Set(rows.flatMap((row) => row.managerEmployeeCode ? [row.managerEmployeeCode.toUpperCase()] : []))];
    const employeeCodes = rows.map((row) => row.employeeCode.toUpperCase());
    const emails = rows.map((row) => row.email.toLowerCase());
    const [departments, locations, jobs, managers, duplicates, role] = await Promise.all([
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM departments WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [departmentCodes, 'ACTIVE']),
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM locations WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [locationCodes, 'ACTIVE']),
      this.pool.query<{ code: string; id: string }>('SELECT id, code FROM job_positions WHERE UPPER(code) = ANY($1::text[]) AND status = $2', [jobCodes, 'ACTIVE']),
      this.pool.query<{ code: string; id: string }>('SELECT id, employee_code AS code FROM employees WHERE UPPER(employee_code) = ANY($1::text[])', [managerCodes]),
      this.pool.query<{ employee_code: string; email: string }>('SELECT employee_code, email FROM employees WHERE UPPER(employee_code) = ANY($1::text[]) OR LOWER(email) = ANY($2::text[])', [employeeCodes, emails]),
      this.pool.query<{ id: string }>('SELECT id FROM roles WHERE code = $1', ['EMPLOYEE'])
    ]);
    return {
      departments: normaliseMap(departments.rows), locations: normaliseMap(locations.rows),
      jobPositions: normaliseMap(jobs.rows), existingManagers: normaliseMap(managers.rows),
      existingEmployeeCodes: new Set(duplicates.rows.map((row) => row.employee_code.toUpperCase())),
      existingEmails: new Set(duplicates.rows.map((row) => row.email.toLowerCase())),
      employeeRoleId: role.rows[0]?.id ?? null
    };
  }

  async persistImport(rows: ParsedEmployeeRow[], refs: ResolvedReferences): Promise<number> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const newIds = new Map<string, string>();
      for (const row of rows) {
        const result = await client.query<{ id: string }>(
          `INSERT INTO employees
            (employee_code, first_name, last_name, email, department_id, location_id, job_position_id, employment_status)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
          [row.employeeCode, row.firstName, row.lastName, row.email.toLowerCase(), refs.departments.get(row.departmentCode.toUpperCase()), refs.locations.get(row.locationCode.toUpperCase()), refs.jobPositions.get(row.jobPositionCode.toUpperCase()), row.employmentStatus.toUpperCase()]
        );
        newIds.set(row.employeeCode.toUpperCase(), result.rows[0].id);
      }
      await this.persistRelationships(client, rows, refs, newIds);
      await client.query('COMMIT');
      return rows.length;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  private async persistRelationships(client: PoolClient, rows: ParsedEmployeeRow[], refs: ResolvedReferences, ids: Map<string, string>) {
    for (const row of rows) {
      const employeeId = ids.get(row.employeeCode.toUpperCase())!;
      if (row.managerEmployeeCode) {
        const managerCode = row.managerEmployeeCode.toUpperCase();
        const managerId = ids.get(managerCode) ?? refs.existingManagers.get(managerCode);
        await client.query('UPDATE employees SET manager_employee_id = $1, updated_at = NOW() WHERE id = $2', [managerId, employeeId]);
      }
      await client.query('INSERT INTO employee_roles (employee_id, role_id) VALUES ($1, $2)', [employeeId, refs.employeeRoleId]);
    }
  }
}
