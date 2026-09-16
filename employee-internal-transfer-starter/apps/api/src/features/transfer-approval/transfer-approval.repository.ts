import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type {
  ApprovalActor,
  ApprovalRepository,
  ApprovalTransferView,
  PendingApprovalSummary,
  RecordDecisionCommand
} from './transfer-approval.types.js';
import { toIsoDate } from '../../lib/dates.js';

const TRANSFER_VIEW_SQL = `
  SELECT r.id, r.request_number, r.status, r.effective_date, r.reason,
         r.employee_id, r.current_manager_employee_id,
         e.employee_code, e.first_name, e.last_name,
         cd.name AS current_department, cl.name AS current_location, cj.name AS current_role,
         pd.name AS proposed_department, pl.name AS proposed_location, pj.name AS proposed_role,
         EXISTS (
           SELECT 1 FROM transfer_approval_actions a
            WHERE a.transfer_request_id = r.id AND a.stage = 'MANAGER_APPROVAL' AND a.action = 'APPROVE'
         ) AS manager_approved
    FROM employee_transfer_requests r
    JOIN employees e ON e.id = r.employee_id
    JOIN departments cd ON cd.id = r.current_department_id
    JOIN locations cl ON cl.id = r.current_location_id
    JOIN job_positions cj ON cj.id = r.current_job_position_id
    JOIN departments pd ON pd.id = r.proposed_department_id
    JOIN locations pl ON pl.id = r.proposed_location_id
    JOIN job_positions pj ON pj.id = r.proposed_job_position_id
`;

interface TransferViewRow {
  id: string;
  request_number: string;
  status: TransferStatus;
  effective_date: Date | string;
  reason: string | null;
  employee_id: string;
  current_manager_employee_id: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  current_department: string;
  current_location: string;
  current_role: string;
  proposed_department: string;
  proposed_location: string;
  proposed_role: string;
  manager_approved: boolean;
}

function toView(row: TransferViewRow): ApprovalTransferView {
  return {
    requestId: row.request_number,
    internalId: row.id,
    status: row.status,
    employee: {
      employeeId: row.employee_code,
      name: `${row.first_name} ${row.last_name}`,
      currentDepartment: row.current_department,
      currentLocation: row.current_location,
      currentRole: row.current_role
    },
    proposedTransfer: {
      department: row.proposed_department,
      location: row.proposed_location,
      role: row.proposed_role,
      effectiveDate: toIsoDate(row.effective_date),
      reason: row.reason
    },
    managerEmployeeId: row.current_manager_employee_id,
    employeeInternalId: row.employee_id,
    managerApprovalCompleted: row.manager_approved
  };
}

export class PostgresApprovalRepository implements ApprovalRepository {
  constructor(private readonly pool: Pool) {}

  async findByRequestId(requestId: string): Promise<ApprovalTransferView | null> {
    const result = await this.pool.query<TransferViewRow>(`${TRANSFER_VIEW_SQL} WHERE r.request_number = $1`, [requestId]);
    return result.rows[0] ? toView(result.rows[0]) : null;
  }

  async findActorByPortalUserId(portalUserId: string): Promise<ApprovalActor | null> {
    const result = await this.pool.query<{ id: string; role_code: string | null }>(
      `SELECT e.id, r.code AS role_code
         FROM employees e
         LEFT JOIN employee_roles er ON er.employee_id = e.id
         LEFT JOIN roles r ON r.id = er.role_id
        WHERE e.portal_user_id = $1`,
      [portalUserId]
    );
    if (result.rows.length === 0) return null;
    return {
      employeeId: result.rows[0].id,
      roles: result.rows.map((row) => row.role_code).filter((code): code is string => Boolean(code))
    };
  }

  async recordDecision(command: RecordDecisionCommand): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      // Conditional on the expected status so concurrent or stale decisions cannot both win.
      const updated = await client.query(
        `UPDATE employee_transfer_requests
            SET status = $1, updated_at = now()
          WHERE id = $2 AND status = $3`,
        [command.newStatus, command.internalId, command.previousStatus]
      );
      if (updated.rowCount === 0) {
        await client.query('ROLLBACK');
        return false;
      }
      await client.query(
        `INSERT INTO transfer_approval_actions
           (transfer_request_id, stage, action, acted_by_employee_id, acted_by_actor, actor_role, comment, previous_status, new_status)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
        [
          command.internalId, command.stage, command.action, command.actorEmployeeId,
          command.actorReference, command.actorRole, command.comment,
          command.previousStatus, command.newStatus
        ]
      );
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async routeSubmitted(requestId: string): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const updated = await client.query<{ id: string }>(
        `UPDATE employee_transfer_requests
            SET status = 'PENDING_MANAGER_APPROVAL', updated_at = now()
          WHERE request_number = $1 AND status = 'SUBMITTED'
        RETURNING id`,
        [requestId]
      );
      if (updated.rowCount === 0) {
        await client.query('ROLLBACK');
        return false;
      }
      await client.query(
        `INSERT INTO transfer_approval_actions
           (transfer_request_id, stage, action, acted_by_employee_id, acted_by_actor, actor_role, previous_status, new_status)
         VALUES ($1,'SUBMISSION','ROUTE',NULL,'system','SYSTEM','SUBMITTED','PENDING_MANAGER_APPROVAL')`,
        [updated.rows[0].id]
      );
      await client.query('COMMIT');
      return true;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async listPendingFor(actor: ApprovalActor): Promise<PendingApprovalSummary[]> {
    const result = await this.pool.query<TransferViewRow>(
      `${TRANSFER_VIEW_SQL}
        WHERE (r.status = 'PENDING_MANAGER_APPROVAL' AND r.current_manager_employee_id = $1)
           OR (r.status = 'PENDING_HR_APPROVAL' AND $2 = true)
        ORDER BY r.submitted_at ASC`,
      [actor.employeeId, actor.roles.includes('HR')]
    );
    return result.rows
      // An approver never sees their own request in their queue.
      .filter((row) => row.employee_id !== actor.employeeId)
      .map((row) => ({
        requestId: row.request_number,
        employeeName: `${row.first_name} ${row.last_name}`,
        proposedDepartment: row.proposed_department,
        proposedLocation: row.proposed_location,
        proposedRole: row.proposed_role,
        effectiveDate: toIsoDate(row.effective_date),
        requestStatus: row.status,
        pendingWith: row.status === 'PENDING_MANAGER_APPROVAL' ? 'MANAGER' : 'HR'
      }));
  }
}
