import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type { ActivityState } from '../transfer-orchestration/transfer-orchestration.types.js';

export type StageName =
  | 'REQUEST_SUBMITTED'
  | 'MANAGER_REVIEW'
  | 'HR_VALIDATION'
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
  pendingActions: PendingAction[];
  stages: StageView[];
}

export interface StatusSource {
  requestId: string;
  status: TransferStatus;
  managerApproved: boolean;
  hrApproved: boolean;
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
  findOwnedStatusSource(requestId: string, portalUserId: string): Promise<StatusSource | null>;
  requestExists(requestId: string): Promise<boolean>;
  listForEmployee(portalUserId: string): Promise<TransferSummary[]>;
}
