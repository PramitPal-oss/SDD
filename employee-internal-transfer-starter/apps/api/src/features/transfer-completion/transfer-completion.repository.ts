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

  async findOwnedByRequestId(requestId: string, portalUserId: string): Promise<CompletionTransfer | null> {
    const result = await this.pool.query<CompletionRow>(
      `${COMPLETION_SQL}
        JOIN employees e ON e.id = r.employee_id
       WHERE r.request_number = $1 AND e.portal_user_id = $2`,
      [requestId, portalUserId]
    );
    return result.rows[0] ? toTransfer(result.rows[0]) : null;
  }

  async findByRequestId(requestId: string): Promise<CompletionTransfer | null> {
    const result = await this.pool.query<CompletionRow>(`${COMPLETION_SQL} WHERE r.request_number = $1`, [requestId]);
    return result.rows[0] ? toTransfer(result.rows[0]) : null;
  }

  async requestExists(requestId: string): Promise<boolean> {
    const result = await this.pool.query('SELECT 1 FROM employee_transfer_requests WHERE request_number = $1', [requestId]);
    return (result.rowCount ?? 0) > 0;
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
