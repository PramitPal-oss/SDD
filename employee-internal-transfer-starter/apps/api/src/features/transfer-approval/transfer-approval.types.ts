import type { TransferStatus } from '../transfer-request/transfer-request.types.js';

export type ApprovalStage = 'SUBMISSION' | 'MANAGER_APPROVAL' | 'HR_APPROVAL';
export type ApprovalAction = 'ROUTE' | 'APPROVE' | 'REJECT';
export type ActorRole = 'SYSTEM' | 'MANAGER' | 'HR';

export interface ApprovalDecisionInput {
  decision: 'APPROVE' | 'REJECT';
  comment?: string | null;
}

export interface ApprovalTransferView {
  requestId: string;
  internalId: string;
  status: TransferStatus;
  employee: {
    employeeId: string;
    name: string;
    currentDepartment: string;
    currentLocation: string;
    currentRole: string;
  };
  proposedTransfer: {
    department: string;
    location: string;
    role: string;
    effectiveDate: string;
    reason: string | null;
  };
  managerEmployeeId: string | null;
  employeeInternalId: string;
  managerApprovalCompleted: boolean;
}

export interface ApprovalActor {
  employeeId: string | null;
  roles: string[];
}

export interface RecordDecisionCommand {
  internalId: string;
  stage: ApprovalStage;
  action: ApprovalAction;
  actorEmployeeId: string | null;
  actorReference: string;
  actorRole: ActorRole;
  comment: string | null;
  previousStatus: TransferStatus;
  newStatus: TransferStatus;
}

export interface PendingApprovalSummary {
  requestId: string;
  employeeName: string;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  requestStatus: TransferStatus;
  pendingWith: ActorRole;
}

export interface ApprovalRepository {
  findByRequestId(requestId: string): Promise<ApprovalTransferView | null>;
  findActorByPortalUserId(portalUserId: string): Promise<ApprovalActor | null>;
  /** Returns false when the conditional status update matched no row (stale or duplicate action). */
  recordDecision(command: RecordDecisionCommand): Promise<boolean>;
  routeSubmitted(requestId: string): Promise<boolean>;
  listPendingFor(actor: ApprovalActor): Promise<PendingApprovalSummary[]>;
}
