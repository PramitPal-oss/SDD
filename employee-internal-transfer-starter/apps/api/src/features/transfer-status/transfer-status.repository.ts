import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type { ActivityStatus, ActivityType } from '../transfer-orchestration/transfer-orchestration.types.js';
import type { StatusRepository, StatusSource, TransferSummary } from './transfer-status.types.js';
import { toIsoDate } from '../../lib/dates.js';

export class PostgresStatusRepository implements StatusRepository {
  constructor(private readonly pool: Pool) {}

  async findOwnedStatusSource(requestId: string, portalUserId: string): Promise<StatusSource | null> {
    // Ownership is part of the query: another employee's request simply does not match.
    const result = await this.pool.query<{
      id: string;
      request_number: string;
      status: TransferStatus;
      manager_approved: boolean;
      hr_approved: boolean;
    }>(
      `SELECT r.id, r.request_number, r.status,
              EXISTS (SELECT 1 FROM transfer_approval_actions a
                       WHERE a.transfer_request_id = r.id AND a.stage = 'MANAGER_APPROVAL' AND a.action = 'APPROVE') AS manager_approved,
              EXISTS (SELECT 1 FROM transfer_approval_actions a
                       WHERE a.transfer_request_id = r.id AND a.stage = 'HR_APPROVAL' AND a.action = 'APPROVE') AS hr_approved
         FROM employee_transfer_requests r
         JOIN employees e ON e.id = r.employee_id
        WHERE r.request_number = $1 AND e.portal_user_id = $2`,
      [requestId, portalUserId]
    );
    const row = result.rows[0];
    if (!row) return null;

    const activities = await this.pool.query<{ activity_type: ActivityType; status: ActivityStatus }>(
      'SELECT activity_type, status FROM transfer_downstream_activities WHERE transfer_request_id = $1',
      [row.id]
    );

    return {
      requestId: row.request_number,
      status: row.status,
      managerApproved: row.manager_approved,
      hrApproved: row.hr_approved,
      activities: activities.rows.map((activity) => ({ activity: activity.activity_type, status: activity.status }))
    };
  }

  async requestExists(requestId: string): Promise<boolean> {
    const result = await this.pool.query(
      'SELECT 1 FROM employee_transfer_requests WHERE request_number = $1',
      [requestId]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async listForEmployee(portalUserId: string): Promise<TransferSummary[]> {
    const result = await this.pool.query<{
      request_number: string;
      proposed_department: string;
      proposed_location: string;
      proposed_role: string;
      effective_date: Date | string;
      status: TransferStatus;
    }>(
      `SELECT r.request_number, r.status, r.effective_date,
              pd.name AS proposed_department, pl.name AS proposed_location, pj.name AS proposed_role
         FROM employee_transfer_requests r
         JOIN employees e ON e.id = r.employee_id
         JOIN departments pd ON pd.id = r.proposed_department_id
         JOIN locations pl ON pl.id = r.proposed_location_id
         JOIN job_positions pj ON pj.id = r.proposed_job_position_id
        WHERE e.portal_user_id = $1
        ORDER BY r.created_at DESC`,
      [portalUserId]
    );
    return result.rows.map((row) => ({
      requestId: row.request_number,
      proposedDepartment: row.proposed_department,
      proposedLocation: row.proposed_location,
      proposedRole: row.proposed_role,
      effectiveDate: toIsoDate(row.effective_date),
      overallStatus: row.status
    }));
  }
}
