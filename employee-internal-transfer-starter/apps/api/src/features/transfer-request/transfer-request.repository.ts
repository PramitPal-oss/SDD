import type { Pool } from 'pg';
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
}

export class PostgresTransferRequestRepository implements TransferRequestRepository {
  constructor(private readonly pool: Pool) {}

  async findEmployeeByPortalUserId(portalUserId: string): Promise<EmployeeContext | null> {
    const result = await this.pool.query<EmployeeRow>(
      `SELECT id, employee_code, employment_status, department_id, location_id, job_position_id, manager_employee_id
         FROM employees WHERE portal_user_id = $1`,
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
      managerEmployeeId: row.manager_employee_id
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

  async createRequest(employee: EmployeeContext, input: CreateTransferRequestInput): Promise<CreatedTransferRequest> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await client.query<{ request_number: string; status: TransferStatus; submitted_at: Date }>(
        `INSERT INTO employee_transfer_requests (
            request_number, employee_id,
            current_department_id, current_location_id, current_job_position_id, current_manager_employee_id,
            proposed_department_id, proposed_location_id, proposed_job_position_id,
            effective_date, reason, status
         ) VALUES (
            'TRF-' || LPAD(nextval('transfer_request_number_seq')::text, 6, '0'), $1,
            $2, $3, $4, $5,
            $6, $7, $8,
            $9, $10, 'SUBMITTED'
         ) RETURNING request_number, status, submitted_at`,
        [
          employee.id,
          employee.departmentId,
          employee.locationId,
          employee.jobPositionId,
          employee.managerEmployeeId,
          input.proposedDepartmentId,
          input.proposedLocationId,
          input.proposedJobPositionId,
          input.effectiveDate,
          input.reason ?? null
        ]
      );
      await client.query('COMMIT');
      const row = result.rows[0];
      return {
        requestId: row.request_number,
        status: row.status,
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
