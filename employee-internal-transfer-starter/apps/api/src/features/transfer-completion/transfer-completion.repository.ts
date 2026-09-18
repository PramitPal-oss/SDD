import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type {
  CompletionRepository,
  CompletionTransfer,
  NotificationStatus
} from './transfer-completion.types.js';
import { toIsoDate } from '../../lib/dates.js';

interface CompletionRow {
  id: string;
  request_number: string;
  employee_id: string;
  status: TransferStatus;
  department: string;
  location: string;
  role: string;
  effective_date: Date | string;
  completed_at: Date | string | null;
  outstanding_required: string;
}

const COMPLETION_SQL = `
  SELECT r.id, r.request_number, r.employee_id, r.status, r.effective_date, r.completed_at,
         pd.name AS department, pl.name AS location, pj.name AS role,
         (SELECT COUNT(*) FROM transfer_downstream_activities a
           WHERE a.transfer_request_id = r.id
             AND a.status <> 'COMPLETED' AND a.status <> 'NOT_REQUIRED') AS outstanding_required
    FROM employee_transfer_requests r
    JOIN departments pd ON pd.id = r.proposed_department_id
    JOIN locations pl ON pl.id = r.proposed_location_id
    JOIN job_positions pj ON pj.id = r.proposed_job_position_id
`;

function toTransfer(row: CompletionRow): CompletionTransfer {
  return {
    requestId: row.request_number,
    internalId: row.id,
    employeeInternalId: row.employee_id,
    status: row.status,
    department: row.department,
    location: row.location,
    role: row.role,
    effectiveDate: toIsoDate(row.effective_date),
    completedAt: row.completed_at ? new Date(row.completed_at).toISOString() : null,
    outstandingRequiredActivities: Number(row.outstanding_required)
  };
}

export class PostgresCompletionRepository implements CompletionRepository {
  constructor(private readonly pool: Pool) {}

  async findByRequestIdWithRelations(requestId: string) {
    const result = await this.pool.query<CompletionRow & {
      portal_user_id: string | null;
      manager_employee_id: string | null;
      hr_employee_id: string | null;
      hrvp_employee_id: string | null;
    }>(
      `${COMPLETION_SQL}
        JOIN employee_org_assignments o ON o.employee_id = r.employee_id
       WHERE r.request_number = $1`,
      [requestId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      transfer: toTransfer(row),
      relations: {
        employeeId: row.employee_id,
        portalUserId: row.portal_user_id,
        managerEmployeeId: row.manager_employee_id,
        hrEmployeeId: row.hr_employee_id,
        hrvpEmployeeId: row.hrvp_employee_id
      }
    };
  }

  async findViewerByPortalUserId(portalUserId: string) {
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
      roles: rows.map((row) => row.role_code).filter((code): code is string => Boolean(code))
    };
  }

  async findByRequestId(requestId: string): Promise<CompletionTransfer | null> {
    const result = await this.pool.query<CompletionRow>(`${COMPLETION_SQL} WHERE r.request_number = $1`, [requestId]);
    return result.rows[0] ? toTransfer(result.rows[0]) : null;
  }

  async recordCompletionNotification(internalId: string, recipientEmployeeId: string): Promise<NotificationStatus> {
    // The unique constraint makes reprocessing safe: an existing record is returned, never duplicated.
    const result = await this.pool.query<{ status: NotificationStatus }>(
      `INSERT INTO transfer_notifications
         (transfer_request_id, event_type, recipient_employee_id, channel, status, sent_at)
       VALUES ($1, 'TRANSFER_COMPLETED', $2, 'PORTAL', 'PENDING', NULL)
       ON CONFLICT (transfer_request_id, event_type) DO UPDATE SET transfer_request_id = EXCLUDED.transfer_request_id
       RETURNING status`,
      [internalId, recipientEmployeeId]
    );
    return result.rows[0]?.status ?? 'PENDING';
  }
}
