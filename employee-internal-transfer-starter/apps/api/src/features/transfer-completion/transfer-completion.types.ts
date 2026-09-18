import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import type { AccessBasis, EmployeeRelationFacts } from '../employee-directory/employee-directory.types.js';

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
  /** Why the viewer was allowed to see this confirmation. */
  accessBasis: AccessBasis;
}

export interface CompletionNotificationResult {
  requestId: string;
  transferStatus: 'COMPLETED';
  notificationStatus: NotificationStatus;
}

export interface CompletionRepository {
  /**
   * Loads the transfer together with the organisational relationships of the employee it belongs
   * to. The access decision is taken by `resolveAccessBasis` in the service, so the confirmation
   * applies the same rule as the employee directory and transfer status.
   */
  findByRequestIdWithRelations(
    requestId: string
  ): Promise<{ transfer: CompletionTransfer; relations: EmployeeRelationFacts } | null>;
  findViewerByPortalUserId(portalUserId: string): Promise<{ employeeId: string | null; roles: string[] } | null>;
  findByRequestId(requestId: string): Promise<CompletionTransfer | null>;
  /** Idempotent: an existing completion record is returned rather than duplicated. */
  recordCompletionNotification(internalId: string, recipientEmployeeId: string): Promise<NotificationStatus>;
}
