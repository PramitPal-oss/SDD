import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type { ApprovalRoute } from '../transfer-approval/transfer-approval.types.js';
import type { ActivityState } from '../transfer-orchestration/transfer-orchestration.types.js';
import type { AccessBasis, EmployeeRelationFacts } from '../employee-directory/employee-directory.types.js';

export type StageName =
  | 'REQUEST_SUBMITTED'
  | 'MANAGER_REVIEW'
  | 'HR_VALIDATION'
  | 'ORG_AUTHORITY_REVIEW'
  | 'ORGANISATIONAL_UPDATE'
  | 'PAYROLL_UPDATE'
  | 'IT_ACCESS_UPDATE'
  | 'FACILITIES_UPDATE'
  | 'TRANSFER_COMPLETED';

export type StageStatus = 'NOT_STARTED' | 'PENDING' | 'COMPLETED' | 'FAILED' | 'NOT_REQUIRED';

export interface StageView {
  stage: StageName;
  status: StageStatus;
}

export interface PendingAction {
  stakeholder: string;
  action: string;
  status: 'PENDING';
}

export interface StatusView {
  requestId: string;
  overallStatus: TransferStatus;
  approvalRoute: ApprovalRoute;
  pendingActions: PendingAction[];
  stages: StageView[];
}

/** What a stakeholder viewer additionally receives: why they were allowed to see the request. */
export interface StakeholderStatusView extends StatusView {
  accessBasis: AccessBasis;
}

export interface StatusSource {
  requestId: string;
  status: TransferStatus;
  approvalRoute: ApprovalRoute;
  managerApproved: boolean;
  hrApproved: boolean;
  croApproved: boolean;
  activities: ActivityState[];
}

export interface TransferSummary {
  requestId: string;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  overallStatus: TransferStatus;
}

export interface StatusRepository {
  /**
   * Loads the journey together with the organisational relationships of the employee it belongs to.
   * The access decision is taken in the service by `resolveAccessBasis`, so transfer status and the
   * employee directory apply one rule rather than two implementations of the same rule.
   */
  findStatusSource(
    requestId: string
  ): Promise<{ source: StatusSource; relations: EmployeeRelationFacts } | null>;
  findViewerByPortalUserId(portalUserId: string): Promise<{ employeeId: string | null; roles: string[] } | null>;
  listForEmployee(portalUserId: string): Promise<TransferSummary[]>;
}
