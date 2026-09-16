import type { TransferStatus } from '../transfer-request/transfer-request.types.js';

export type NotificationStatus = 'PENDING' | 'SENT' | 'FAILED';

export interface CompletionTransfer {
  requestId: string;
  internalId: string;
  employeeInternalId: string;
  status: TransferStatus;
  department: string;
  location: string;
  role: string;
  effectiveDate: string;
  completedAt: string | null;
  /** Required activities not yet COMPLETED. Completion is refused while this is above zero. */
  outstandingRequiredActivities: number;
}

export interface CompletionConfirmation {
  requestId: string;
  status: 'COMPLETED';
  transfer: {
    department: string;
    location: string;
    role: string;
    effectiveDate: string;
  };
  completedAt: string | null;
}

export interface CompletionNotificationResult {
  requestId: string;
  transferStatus: 'COMPLETED';
  notificationStatus: NotificationStatus;
}

export interface CompletionRepository {
  findOwnedByRequestId(requestId: string, portalUserId: string): Promise<CompletionTransfer | null>;
  findByRequestId(requestId: string): Promise<CompletionTransfer | null>;
  requestExists(requestId: string): Promise<boolean>;
  /** Idempotent: an existing completion record is returned rather than duplicated. */
  recordCompletionNotification(internalId: string, recipientEmployeeId: string): Promise<NotificationStatus>;
}
