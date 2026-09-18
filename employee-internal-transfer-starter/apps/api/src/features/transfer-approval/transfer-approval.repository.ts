import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type {
  ActorRole,
  ApprovalAction,
  ApprovalActor,
  ApprovalHistoryEntry,
  ApprovalRepository,
  ApprovalRoute,
  ApprovalStage,
  ApprovalTransferView,
  PendingApprovalSummary,
  RecordDecisionCommand
} from './transfer-approval.types.js';
import { entryStatusFor } from './transfer-approval.workflow.js';
import { toIsoDate } from '../../lib/dates.js';

const TRANSFER_VIEW_SQL = `
  SELECT r.id, r.request_number, r.status, r.approval_route, r.effective_date, r.reason,
         r.employee_id, r.current_manager_employee_id, r.current_hr_employee_id, r.current_hrvp_employee_id,
         e.employee_code, e.first_name, e.last_name,
         cd.name AS current_department, cl.name AS current_location, cj.name AS current_role,
         pd.name AS proposed_department, pl.name AS proposed_location, pj.name AS proposed_role,
         cm.first_name AS manager_first_name, cm.last_name AS manager_last_name,
         chr.first_name AS hr_first_name, chr.last_name AS hr_last_name,
         EXISTS (
           SELECT 1 FROM transfer_approval_actions a
            WHERE a.transfer_request_id = r.id AND a.stage = 'MANAGER_APPROVAL' AND a.action = 'APPROVE'
         ) AS manager_approved,
         EXISTS (
           SELECT 1 FROM transfer_approval_actions a
            WHERE a.transfer_request_id = r.id AND a.stage = 'HR_APPROVAL' AND a.action = 'APPROVE'
         ) AS hr_approved
    FROM employee_transfer_requests r
    JOIN employees e ON e.id = r.employee_id
    JOIN departments cd ON cd.id = r.current_department_id
    JOIN locations cl ON cl.id = r.current_location_id
    JOIN job_positions cj ON cj.id = r.current_job_position_id
    JOIN departments pd ON pd.id = r.proposed_department_id
    JOIN locations pl ON pl.id = r.proposed_location_id
    JOIN job_positions pj ON pj.id = r.proposed_job_position_id
    LEFT JOIN employees cm ON cm.id = r.current_manager_employee_id
    LEFT JOIN employees chr ON chr.id = r.current_hr_employee_id
`;

interface TransferViewRow {
  id: string;
  request_number: string;
  status: TransferStatus;
  approval_route: ApprovalRoute;
  effective_date: Date | string;
  reason: string | null;
  employee_id: string;
  current_manager_employee_id: string | null;
  current_hr_employee_id: string | null;
  current_hrvp_employee_id: string | null;
  employee_code: string;
  first_name: string;
  last_name: string;
  current_department: string;
  current_location: string;
  current_role: string;
  proposed_department: string;
  proposed_location: string;
  proposed_role: string;
  manager_first_name: string | null;
  manager_last_name: string | null;
  hr_first_name: string | null;
  hr_last_name: string | null;
  manager_approved: boolean;
  hr_approved: boolean;
}

function fullName(first: string | null, last: string | null): string | null {
  return first ? `${first} ${last ?? ''}`.trim() : null;
}

function toView(row: TransferViewRow): ApprovalTransferView {
  return {
    requestId: row.request_number,
    internalId: row.id,
    status: row.status,
    approvalRoute: row.approval_route,
    employee: {
      employeeId: row.employee_code,
      name: `${row.first_name} ${row.last_name}`,
      currentDepartment: row.current_department,
      currentLocation: row.current_location,
      currentRole: row.current_role,
      currentManager: fullName(row.manager_first_name, row.manager_last_name),
      assignedHr: fullName(row.hr_first_name, row.hr_last_name)
    },
    proposedTransfer: {
      department: row.proposed_department,
      location: row.proposed_location,
      role: row.proposed_role,
      effectiveDate: toIsoDate(row.effective_date),
      reason: row.reason
    },
    managerEmployeeId: row.current_manager_employee_id,
    hrEmployeeId: row.current_hr_employee_id,
    hrvpEmployeeId: row.current_hrvp_employee_id,
    employeeInternalId: row.employee_id,
    managerApprovalCompleted: row.manager_approved,
    hrApprovalCompleted: row.hr_approved
  };
}

export class PostgresApprovalRepository implements ApprovalRepository {
  constructor(private readonly pool: Pool) {}

  async findByRequestId(requestId: string): Promise<ApprovalTransferView | null> {
    const result = await this.pool.query<TransferViewRow>(
      `${TRANSFER_VIEW_SQL} WHERE r.request_number = $1`,
      [requestId]
    );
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

  /**
   * Walks up the actor's reporting line looking for the subject. A subordinate approving their own
   * manager's transfer is a circular approval relationship and is refused
   * (transfer-approval-workflow.AC13). The depth bound is a safety net: the schema forbids an
   * employee managing themself but not a longer cycle introduced by bad master data.
   */
  async reportsTo(actorEmployeeId: string, subjectEmployeeId: string): Promise<boolean> {
    const result = await this.pool.query<{ reports: boolean }>(
      `WITH RECURSIVE chain(id, manager_employee_id, depth) AS (
         SELECT e.id, e.manager_employee_id, 0 FROM employees e WHERE e.id = $1
         UNION ALL
         SELECT e.id, e.manager_employee_id, c.depth + 1
           FROM employees e JOIN chain c ON e.id = c.manager_employee_id
          WHERE c.depth < 20
       )
       SELECT EXISTS (SELECT 1 FROM chain WHERE id = $2 AND depth > 0) AS reports`,
      [actorEmployeeId, subjectEmployeeId]
    );
    return result.rows[0]?.reports ?? false;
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

  /**
   * Routes a committed submission into its first approval stage. The entry status is derived from
   * the route recorded on the request, so the chain is fixed at submission and cannot be changed
   * afterwards by a later role grant.
   */
  async routeSubmitted(requestId: string): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const current = await client.query<{ id: string; approval_route: ApprovalRoute }>(
        `SELECT id, approval_route FROM employee_transfer_requests
          WHERE request_number = $1 AND status = 'SUBMITTED' FOR UPDATE`,
        [requestId]
      );
      if (current.rowCount === 0) {
        await client.query('ROLLBACK');
        return false;
      }
      const entryStatus = entryStatusFor(current.rows[0].approval_route);
      await client.query(
        `UPDATE employee_transfer_requests SET status = $1, updated_at = now() WHERE id = $2`,
        [entryStatus, current.rows[0].id]
      );
      await client.query(
        `INSERT INTO transfer_approval_actions
           (transfer_request_id, stage, action, acted_by_employee_id, acted_by_actor, actor_role, previous_status, new_status)
         VALUES ($1,'SUBMISSION','ROUTE',NULL,'system','SYSTEM','SUBMITTED',$2)`,
        [current.rows[0].id, entryStatus]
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

  /**
   * A pending queue holds only the requests this actor is the named approver for. HR sees the
   * requests mapped to them by `department_hr_assignments` (snapshotted on the request), not every
   * request awaiting HR; the CRO sees only escalated stages.
   */
  async listPendingFor(actor: ApprovalActor): Promise<PendingApprovalSummary[]> {
    const result = await this.pool.query<TransferViewRow>(
      `${TRANSFER_VIEW_SQL}
        WHERE (r.status = 'PENDING_MANAGER_APPROVAL' AND r.current_manager_employee_id = $1)
           OR (r.status = 'PENDING_HR_APPROVAL' AND $2 = true
               AND (r.current_hr_employee_id = $1 OR r.current_hrvp_employee_id = $1))
           OR (r.status = 'PENDING_CRO_APPROVAL' AND $3 = true)
        ORDER BY r.submitted_at ASC`,
      [actor.employeeId, actor.roles.includes('HR') || actor.roles.includes('HRVP'), actor.roles.includes('CRO')]
    );
    return result.rows
      // An approver never sees their own request in their queue.
      .filter((row) => row.employee_id !== actor.employeeId)
      .map((row) => ({
        requestId: row.request_number,
        employeeName: `${row.first_name} ${row.last_name}`,
        approvalRoute: row.approval_route,
        proposedDepartment: row.proposed_department,
        proposedLocation: row.proposed_location,
        proposedRole: row.proposed_role,
        effectiveDate: toIsoDate(row.effective_date),
        requestStatus: row.status,
        pendingWith:
          row.status === 'PENDING_MANAGER_APPROVAL' ? 'MANAGER'
            : row.status === 'PENDING_HR_APPROVAL' ? 'HR'
              : 'CRO'
      }));
  }

  async listHistory(internalId: string): Promise<ApprovalHistoryEntry[]> {
    const result = await this.pool.query<{
      stage: ApprovalStage;
      action: ApprovalAction;
      actor_role: ActorRole;
      first_name: string | null;
      last_name: string | null;
      comment: string | null;
      previous_status: TransferStatus;
      new_status: TransferStatus;
      acted_at: Date;
    }>(
      `SELECT a.stage, a.action, a.actor_role, a.comment, a.previous_status, a.new_status, a.acted_at,
              e.first_name, e.last_name
         FROM transfer_approval_actions a
         LEFT JOIN employees e ON e.id = a.acted_by_employee_id
        WHERE a.transfer_request_id = $1
        ORDER BY a.acted_at ASC`,
      [internalId]
    );
    return result.rows.map((row) => ({
      stage: row.stage,
      action: row.action,
      actorRole: row.actor_role,
      actorName: fullName(row.first_name, row.last_name),
      comment: row.comment,
      previousStatus: row.previous_status,
      newStatus: row.new_status,
      actedAt: new Date(row.acted_at).toISOString()
    }));
  }
}
