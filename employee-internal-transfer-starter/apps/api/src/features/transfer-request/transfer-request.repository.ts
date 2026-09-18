import type { Pool } from 'pg';
import type { ApprovalRoute } from '../transfer-approval/transfer-approval.types.js';
import {
  ACTIVE_TRANSFER_STATUSES,
  type ActiveTransferSummary,
  type CreateTransferRequestInput,
  type CreatedTransferRequest,
  type EmployeeContext,
  type ProposedReferenceField,
  type TransferOptions,
  type TransferRequestRepository,
  type TransferStatus
} from './transfer-request.types.js';

interface EmployeeRow {
  id: string;
  employee_code: string;
  employment_status: string;
  department_id: string;
  location_id: string;
  job_position_id: string;
  manager_employee_id: string | null;
  hr_employee_id: string | null;
  hrvp_employee_id: string | null;
  roles: string[] | null;
  employee_name: string;
  department_name: string;
  location_name: string;
  job_position_name: string;
  manager_name: string | null;
  hr_name: string | null;
  hrvp_name: string | null;
}

export class PostgresTransferRequestRepository implements TransferRequestRepository {
  constructor(private readonly pool: Pool) {}

  /**
   * Reads the employee's complete organisational mapping in one query. The Assigned HR / HRVP come
   * from `employee_org_assignments`, which resolves them through `department_hr_assignments`.
   */
  async findEmployeeByPortalUserId(portalUserId: string): Promise<EmployeeContext | null> {
    const result = await this.pool.query<EmployeeRow>(
      `SELECT o.employee_id AS id, o.employee_code, o.employment_status,
              o.department_id, o.location_id, o.job_position_id,
              o.manager_employee_id, o.hr_employee_id, o.hrvp_employee_id,
              o.first_name || ' ' || o.last_name AS employee_name,
              o.department_name, o.location_name, o.job_position_name,
              nullif(trim(coalesce(o.manager_first_name, '') || ' ' || coalesce(o.manager_last_name, '')), '') AS manager_name,
              nullif(trim(coalesce(hr.first_name, '') || ' ' || coalesce(hr.last_name, '')), '') AS hr_name,
              nullif(trim(coalesce(vp.first_name, '') || ' ' || coalesce(vp.last_name, '')), '') AS hrvp_name,
              coalesce(
                array_agg(r.code) FILTER (WHERE r.code IS NOT NULL),
                ARRAY[]::varchar[]
              ) AS roles
         FROM employee_org_assignments o
         LEFT JOIN employees hr ON hr.id = o.hr_employee_id
         LEFT JOIN employees vp ON vp.id = o.hrvp_employee_id
         LEFT JOIN employee_roles er ON er.employee_id = o.employee_id
         LEFT JOIN roles r ON r.id = er.role_id
        WHERE o.portal_user_id = $1
        GROUP BY o.employee_id, o.employee_code, o.employment_status, o.department_id,
                 o.location_id, o.job_position_id, o.manager_employee_id,
                 o.hr_employee_id, o.hrvp_employee_id, o.first_name, o.last_name,
                 o.department_name, o.location_name, o.job_position_name,
                 o.manager_first_name, o.manager_last_name,
                 hr.first_name, hr.last_name, vp.first_name, vp.last_name`,
      [portalUserId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      employeeCode: row.employee_code,
      employmentStatus: row.employment_status,
      departmentId: row.department_id,
      locationId: row.location_id,
      jobPositionId: row.job_position_id,
      managerEmployeeId: row.manager_employee_id,
      hrEmployeeId: row.hr_employee_id,
      hrvpEmployeeId: row.hrvp_employee_id,
      roles: row.roles ?? [],
      employeeName: row.employee_name,
      departmentName: row.department_name,
      locationName: row.location_name,
      jobPositionName: row.job_position_name,
      managerName: row.manager_name,
      hrName: row.hr_name,
      hrvpName: row.hrvp_name
    };
  }

  async loadOptions(): Promise<TransferOptions> {
    const [departments, locations, jobPositions] = await Promise.all([
      this.pool.query<{ id: string; name: string }>("SELECT id, name FROM departments WHERE status = 'ACTIVE' ORDER BY name"),
      this.pool.query<{ id: string; name: string }>("SELECT id, name FROM locations WHERE status = 'ACTIVE' ORDER BY name"),
      this.pool.query<{ id: string; name: string }>("SELECT id, name FROM job_positions WHERE status = 'ACTIVE' ORDER BY name")
    ]);
    return { departments: departments.rows, locations: locations.rows, jobPositions: jobPositions.rows };
  }

  async findInvalidReferences(input: CreateTransferRequestInput): Promise<ProposedReferenceField[]> {
    const checks: Array<[ProposedReferenceField, string, string]> = [
      ['proposedDepartmentId', 'departments', input.proposedDepartmentId],
      ['proposedLocationId', 'locations', input.proposedLocationId],
      ['proposedJobPositionId', 'job_positions', input.proposedJobPositionId]
    ];

    const results = await Promise.all(
      checks.map(async ([field, table, id]) => {
        if (!isUuid(id)) return field;
        // Table name comes from the fixed tuple above, never from user input; the id is parameterised.
        const found = await this.pool.query(`SELECT 1 FROM ${table} WHERE id = $1 AND status = 'ACTIVE'`, [id]);
        return found.rowCount ? null : field;
      })
    );
    return results.filter((field): field is ProposedReferenceField => field !== null);
  }

  async findActiveRequest(employeeId: string): Promise<ActiveTransferSummary | null> {
    const result = await this.pool.query<{ request_number: string; status: TransferStatus }>(
      `SELECT request_number, status FROM employee_transfer_requests
        WHERE employee_id = $1 AND status = ANY($2::text[]) LIMIT 1`,
      [employeeId, ACTIVE_TRANSFER_STATUSES]
    );
    const row = result.rows[0];
    return row ? { requestId: row.request_number, status: row.status } : null;
  }

  async organisationAuthorityExists(): Promise<boolean> {
    const result = await this.pool.query(
      `SELECT 1 FROM employee_roles er JOIN roles r ON r.id = er.role_id
        WHERE r.code = 'CRO' LIMIT 1`
    );
    return (result.rowCount ?? 0) > 0;
  }

  async createRequest(
    employee: EmployeeContext,
    input: CreateTransferRequestInput,
    route: ApprovalRoute
  ): Promise<CreatedTransferRequest> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{
        request_number: string;
        status: TransferStatus;
        approval_route: ApprovalRoute;
        submitted_at: Date;
      }>(
        `INSERT INTO employee_transfer_requests (
            request_number, employee_id,
            current_department_id, current_location_id, current_job_position_id,
            current_manager_employee_id, current_hr_employee_id, current_hrvp_employee_id,
            proposed_department_id, proposed_location_id, proposed_job_position_id,
            effective_date, reason, status, approval_route
         ) VALUES (
            'TRF-' || LPAD(nextval('transfer_request_number_seq')::text, 6, '0'), $1,
            $2, $3, $4,
            $5, $6, $7,
            $8, $9, $10,
            $11, $12, 'SUBMITTED', $13
         ) RETURNING request_number, status, approval_route, submitted_at`,
        [
          employee.id,
          employee.departmentId,
          employee.locationId,
          employee.jobPositionId,
          employee.managerEmployeeId,
          employee.hrEmployeeId,
          employee.hrvpEmployeeId,
          input.proposedDepartmentId,
          input.proposedLocationId,
          input.proposedJobPositionId,
          input.effectiveDate,
          input.reason ?? null,
          route
        ]
      );
      await client.query('COMMIT');
      const row = result.rows[0];
      return {
        requestId: row.request_number,
        status: row.status,
        approvalRoute: row.approval_route,
        submittedAt: new Date(row.submitted_at).toISOString()
      };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }
}

function isUuid(value: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
