import { apiClient } from '../../lib/apiClient';

export interface TransferConfirmation {
  requestId: string;
  status: string;
  transfer: {
    department: string;
    location: string;
    role: string;
    effectiveDate: string;
  };
  completedAt: string | null;
}

export async function loadTransferConfirmation(requestId: string): Promise<TransferConfirmation> {
  const response = await apiClient.get<TransferConfirmation>(`/v1/internal-transfers/${requestId}/confirmation`);
  return response.data;
}
