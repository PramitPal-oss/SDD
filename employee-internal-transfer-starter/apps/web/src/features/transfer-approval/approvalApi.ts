import { apiClient } from '../../lib/apiClient';

export interface PendingApproval {
  requestId: string;
  employeeName: string;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  requestStatus: string;
  pendingWith: string;
}

export interface ApprovalView {
  requestId: string;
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
  requestStatus: string;
  pendingWith: string | null;
  managerApprovalCompleted: boolean;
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
