import { apiClient } from '../../lib/apiClient';

export interface TransferSummary {
  requestId: string;
  proposedDepartment: string;
  proposedLocation: string;
  proposedRole: string;
  effectiveDate: string;
  overallStatus: string;
}

export interface StageView {
  stage: string;
  status: string;
}

export interface PendingAction {
  stakeholder: string;
  action: string;
  status: string;
}

export interface StatusView {
  requestId: string;
  overallStatus: string;
  pendingActions: PendingAction[];
  stages: StageView[];
}

export async function loadTransferRequests(): Promise<TransferSummary[]> {
  const response = await apiClient.get<{ requests: TransferSummary[] }>('/v1/internal-transfers');
  return response.data.requests;
}

export async function loadTransferStatus(requestId: string): Promise<StatusView> {
  const response = await apiClient.get<StatusView>(`/v1/internal-transfers/${requestId}/status`);
  return response.data;
}
