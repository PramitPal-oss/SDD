import type { Pool } from 'pg';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import {
  ACTIVITY_TYPES,
  type ActivityState,
  type ActivityStatus,
  type ActivityType,
  type ActivityUpdateCommand,
  type OrchestrationRepository,
  type OrchestrationTransfer
} from './transfer-orchestration.types.js';

interface TransferRow {
  id: string;
  request_number: string;
  employee_id: string;
  status: TransferStatus;
  current_department_id: string;
  current_location_id: string;
  current_job_position_id: string;
  proposed_department_id: string;
  proposed_location_id: string;
  proposed_job_position_id: string;
  activity_count: string;
}

export class PostgresOrchestrationRepository implements OrchestrationRepository {
  constructor(private readonly pool: Pool) {}

  async findByRequestId(requestId: string): Promise<OrchestrationTransfer | null> {
    const result = await this.pool.query<TransferRow>(
      `SELECT r.id, r.request_number, r.employee_id, r.status,
              r.current_department_id, r.current_location_id, r.current_job_position_id,
              r.proposed_department_id, r.proposed_location_id, r.proposed_job_position_id,
              (SELECT COUNT(*) FROM transfer_downstream_activities a WHERE a.transfer_request_id = r.id) AS activity_count
         FROM employee_transfer_requests r
        WHERE r.request_number = $1`,
      [requestId]
    );
    const row = result.rows[0];
    if (!row) return null;
    return {
      requestId: row.request_number,
      internalId: row.id,
      employeeId: row.employee_id,
      status: row.status,
      hasActivities: Number(row.activity_count) > 0,
      currentDepartmentId: row.current_department_id,
      currentLocationId: row.current_location_id,
      currentJobPositionId: row.current_job_position_id,
      proposedDepartmentId: row.proposed_department_id,
      proposedLocationId: row.proposed_location_id,
      proposedJobPositionId: row.proposed_job_position_id
    };
  }

  async initialiseOrchestration(
    transfer: OrchestrationTransfer,
    applicability: Record<ActivityType, boolean>
  ): Promise<boolean> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      for (const activity of ACTIVITY_TYPES) {
        const required = applicability[activity];
        const status: ActivityStatus = required ? 'PENDING' : 'NOT_REQUIRED';
        // started_at is decided here rather than in SQL: reusing one bind parameter in both a column
        // and a comparison makes PostgreSQL deduce inconsistent types for it.
        const startedAt = required ? new Date() : null;
        const inserted = await client.query(
          `INSERT INTO transfer_downstream_activities (transfer_request_id, activity_type, status, started_at)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT (transfer_request_id, activity_type) DO NOTHING`,
          [transfer.internalId, activity, status, startedAt]
        );
        // The unique constraint already held a row, so another caller initialised this transfer first.
        if (inserted.rowCount === 0) {
          await client.query('ROLLBACK');
          return false;
        }
      }

      // The organisational record is the source every downstream team relies on, so it is applied here.
      await client.query(
        `UPDATE employees
            SET department_id = $1, location_id = $2, job_position_id = $3, updated_at = now()
          WHERE id = $4`,
        [transfer.proposedDepartmentId, transfer.proposedLocationId, transfer.proposedJobPositionId, transfer.employeeId]
      );
      await client.query(
        `UPDATE transfer_downstream_activities
            SET status = 'COMPLETED', attempt_count = attempt_count + 1,
                completed_at = now(), last_attempt_at = now(), updated_at = now()
          WHERE transfer_request_id = $1 AND activity_type = 'ORGANISATIONAL_UPDATE'`,
        [transfer.internalId]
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

  async listActivities(internalId: string): Promise<ActivityState[]> {
    const result = await this.pool.query<{ activity_type: ActivityType; status: ActivityStatus }>(
      `SELECT activity_type, status FROM transfer_downstream_activities
        WHERE transfer_request_id = $1 ORDER BY activity_type`,
      [internalId]
    );
    return result.rows.map((row) => ({ activity: row.activity_type, status: row.status }));
  }

  async findActivity(internalId: string, activity: ActivityType): Promise<ActivityState | null> {
    const result = await this.pool.query<{ activity_type: ActivityType; status: ActivityStatus }>(
      `SELECT activity_type, status FROM transfer_downstream_activities
        WHERE transfer_request_id = $1 AND activity_type = $2`,
      [internalId, activity]
    );
    const row = result.rows[0];
    return row ? { activity: row.activity_type, status: row.status } : null;
  }

  async updateActivity(command: ActivityUpdateCommand): Promise<void> {
    // completed_at is resolved here for the same reason as in initialiseOrchestration: one bind
    // parameter must not be used in two different type contexts.
    const completedAt = command.status === 'COMPLETED' ? new Date() : null;
    await this.pool.query(
      `UPDATE transfer_downstream_activities
          SET status = $3,
              reference_id = COALESCE($4, reference_id),
              attempt_count = attempt_count + 1,
              last_attempt_at = now(),
              completed_at = COALESCE($5, completed_at),
              updated_at = now()
        WHERE transfer_request_id = $1 AND activity_type = $2`,
      [command.internalId, command.activity, command.status, command.referenceId, completedAt]
    );
  }

  async markTransferCompleted(internalId: string): Promise<void> {
    await this.pool.query(
      `UPDATE employee_transfer_requests
          SET status = 'COMPLETED', completed_at = now(), updated_at = now()
        WHERE id = $1 AND status IN ('APPROVED','IN_PROGRESS')`,
      [internalId]
    );
  }

  async markTransferInProgress(internalId: string): Promise<void> {
    await this.pool.query(
      `UPDATE employee_transfer_requests
          SET status = 'IN_PROGRESS', updated_at = now()
        WHERE id = $1 AND status = 'APPROVED'`,
      [internalId]
    );
  }
}
