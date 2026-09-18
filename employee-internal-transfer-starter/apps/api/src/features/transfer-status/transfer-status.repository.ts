import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type { ApprovalRoute } from '../transfer-approval/transfer-approval.types.js';
import type { ActivityStatus, ActivityType } from '../transfer-orchestration/transfer-orchestration.types.js';
import type { EmployeeRelationFacts } from '../employee-directory/employee-directory.types.js';
import type { StatusRepository, StatusSource, TransferSummary } from './transfer-status.types.js';
import { toIsoDate } from '../../lib/dates.js';

export class PostgresStatusRepository implements StatusRepository {
  constructor(private readonly pool: Pool) {}

  /**
   * Returns the journey and the subject employee's organisational relationships. Nothing is
   * disclosed by this call: the service refuses before any of it reaches a response unless the
   * viewer resolves to an access basis.
   */
  async findStatusSource(requestId: string) {
    const result = await this.pool.query<{
      id: string;
      request_number: string;
      status: TransferStatus;
      approval_route: ApprovalRoute;
      manager_approved: boolean;
      hr_approved: boolean;
      cro_approved: boolean;
      employee_id: string;
      portal_user_id: string | null;
      manager_employee_id: string | null;
      hr_employee_id: string | null;
      hrvp_employee_id: string | null;
    }>(
      `SELECT r.id, r.request_number, r.status, r.approval_route,
              EXISTS (SELECT 1 FROM transfer_approval_actions a
                       WHERE a.transfer_request_id = r.id AND a.stage = 'MANAGER_APPROVAL' AND a.action = 'APPROVE') AS manager_approved,
              EXISTS (SELECT 1 FROM transfer_approval_actions a
                       WHERE a.transfer_request_id = r.id AND a.stage = 'HR_APPROVAL' AND a.action = 'APPROVE') AS hr_approved,
              EXISTS (SELECT 1 FROM transfer_approval_actions a
                       WHERE a.transfer_request_id = r.id AND a.stage = 'CRO_APPROVAL' AND a.action = 'APPROVE') AS cro_approved,
              o.employee_id, o.portal_user_id, o.manager_employee_id,
              o.hr_employee_id, o.hrvp_employee_id
         FROM employee_transfer_requests r
         JOIN employee_org_assignments o ON o.employee_id = r.employee_id
        WHERE r.request_number = $1`,
      [requestId]
    );
    const row = result.rows[0];
    if (!row) return null;

    const activities = await this.pool.query<{ activity_type: ActivityType; status: ActivityStatus }>(
      'SELECT activity_type, status FROM transfer_downstream_activities WHERE transfer_request_id = $1',
      [row.id]
    );

    const source: StatusSource = {
      requestId: row.request_number,
      status: row.status,
      approvalRoute: row.approval_route,
      managerApproved: row.manager_approved,
      hrApproved: row.hr_approved,
      croApproved: row.cro_approved,
      activities: activities.rows.map((activity) => ({ activity: activity.activity_type, status: activity.status }))
    };

    const relations: EmployeeRelationFacts = {
      employeeId: row.employee_id,
      portalUserId: row.portal_user_id,
      managerEmployeeId: row.manager_employee_id,
      hrEmployeeId: row.hr_employee_id,
      hrvpEmployeeId: row.hrvp_employee_id
    };

    return { source, relations };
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

  /** "My transfer requests" stays strictly the signed-in employee's own list. */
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
