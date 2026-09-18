import { apiClient } from '../../lib/apiClient';

export type ApprovalRoute = 'STANDARD' | 'MANAGER_TRANSFER' | 'HR_TRANSFER';

/** Wording for the approval chain a request follows, so an approver knows why it reached them. */
export const APPROVAL_ROUTE_LABELS: Record<ApprovalRoute, string> = {
  STANDARD: 'Employee transfer — manager confirmation, then HR validation',
  MANAGER_TRANSFER: 'Manager transfer — HR validation, then organisation-level approval',
  HR_TRANSFER: 'HR transfer — reporting manager, then organisation-level approval'
};

export interface ApprovalHistoryEntry {
  stage: string;
  action: string;
  actorRole: string;
  actorName: string | null;
  comment: string | null;
  previousStatus: string;
  newStatus: string;
  actedAt: string;
}

export interface PendingApproval {
  requestId: string;
  employeeName: string;
  approvalRoute: ApprovalRoute;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  requestStatus: string;
  pendingWith: string;
}

export interface ApprovalView {
  requestId: string;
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
  requestStatus: string;
  pendingWith: string | null;
  managerApprovalCompleted: boolean;
  hrApprovalCompleted: boolean;
  history: ApprovalHistoryEntry[];
}

export interface DecisionResult {
  requestStatus: string;
  pendingWith: string | null;
}

export async function loadPendingApprovals(): Promise<PendingApproval[]> {
  const response = await apiClient.get<{ requests: PendingApproval[] }>('/v1/internal-transfers/pending-approvals');
  return response.data.requests;
}

export async function loadApprovalView(requestId: string): Promise<ApprovalView> {
  const response = await apiClient.get<ApprovalView>(`/v1/internal-transfers/${requestId}/approval`);
  return response.data;
}

export async function approveRequest(requestId: string, comment?: string): Promise<DecisionResult> {
  const response = await apiClient.post<DecisionResult>(`/v1/internal-transfers/${requestId}/approval`, {
    decision: 'APPROVE',
    comment: comment ?? null
  });
  return response.data;
}

export async function rejectRequest(requestId: string, comment: string): Promise<DecisionResult> {
  const response = await apiClient.post<DecisionResult>(`/v1/internal-transfers/${requestId}/rejection`, {
    decision: 'REJECT',
    comment
  });
  return response.data;
}
