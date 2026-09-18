import type { TransferStatus } from '../transfer-request/transfer-request.types.js';

export type ApprovalStage = 'SUBMISSION' | 'MANAGER_APPROVAL' | 'HR_APPROVAL' | 'CRO_APPROVAL';
export type ApprovalAction = 'ROUTE' | 'APPROVE' | 'REJECT';
export type ActorRole = 'SYSTEM' | 'MANAGER' | 'HR' | 'HRVP' | 'CRO';

/** Which approval chain a request follows, decided from the transferring employee's own roles. */
export type ApprovalRoute = 'STANDARD' | 'MANAGER_TRANSFER' | 'HR_TRANSFER';

export interface ApprovalDecisionInput {
  decision: 'APPROVE' | 'REJECT';
  comment?: string | null;
}

export interface ApprovalTransferView {
  requestId: string;
  internalId: string;
  status: TransferStatus;
  approvalRoute: ApprovalRoute;
  employee: {
    employeeId: string;
    name: string;
    currentDepartment: string;
    currentLocation: string;
    currentRole: string;
    currentManager: string | null;
    assignedHr: string | null;
  };
  proposedTransfer: {
    department: string;
    location: string;
    role: string;
    effectiveDate: string;
    reason: string | null;
  };
  /** Approver identities snapshotted on the request at submission, never resolved live. */
  managerEmployeeId: string | null;
  hrEmployeeId: string | null;
  hrvpEmployeeId: string | null;
  employeeInternalId: string;
  managerApprovalCompleted: boolean;
  hrApprovalCompleted: boolean;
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
  approvalRoute: ApprovalRoute;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  requestStatus: TransferStatus;
  pendingWith: ActorRole;
}

export interface ApprovalHistoryEntry {
  stage: ApprovalStage;
  action: ApprovalAction;
  actorRole: ActorRole;
  actorName: string | null;
  comment: string | null;
  previousStatus: TransferStatus;
  newStatus: TransferStatus;
  actedAt: string;
}

export interface ApprovalRepository {
  findByRequestId(requestId: string): Promise<ApprovalTransferView | null>;
  findActorByPortalUserId(portalUserId: string): Promise<ApprovalActor | null>;
  /** Returns false when the conditional status update matched no row (stale or duplicate action). */
  recordDecision(command: RecordDecisionCommand): Promise<boolean>;
  routeSubmitted(requestId: string): Promise<boolean>;
  listPendingFor(actor: ApprovalActor): Promise<PendingApprovalSummary[]>;
  /** True when `actorEmployeeId` reports, directly or indirectly, to `subjectEmployeeId`. */
  reportsTo(actorEmployeeId: string, subjectEmployeeId: string): Promise<boolean>;
  listHistory(internalId: string): Promise<ApprovalHistoryEntry[]>;
}
