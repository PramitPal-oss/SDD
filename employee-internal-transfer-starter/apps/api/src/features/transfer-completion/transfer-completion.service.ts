import { TransferCompletionError } from './transfer-completion.errors.js';
import type {
  CompletionConfirmation,
  CompletionNotificationResult,
  CompletionRepository,
  CompletionTransfer
} from './transfer-completion.types.js';

export class TransferCompletionService {
  constructor(private readonly repository: CompletionRepository) {}

  async getConfirmation(requestId: string, portalUserId: string): Promise<CompletionConfirmation> {
    const transfer = await this.repository.findOwnedByRequestId(requestId, portalUserId);

    if (!transfer) {
      // Ownership failure and non-existence are distinguished only after the owned lookup misses.
      if (await this.repository.requestExists(requestId)) {
        throw new TransferCompletionError(403, 'FORBIDDEN', 'You are not authorised to view this transfer confirmation');
      }
      throw new TransferCompletionError(404, 'NOT_FOUND', 'Transfer request not found');
    }

    this.assertCompleted(transfer, 'Transfer is not yet completed');

    return {
      requestId: transfer.requestId,
      status: 'COMPLETED',
      transfer: {
        department: transfer.department,
        location: transfer.location,
        role: transfer.role,
        effectiveDate: transfer.effectiveDate
      },
      completedAt: transfer.completedAt
    };
  }

  async initiateCompletionNotification(requestId: string): Promise<CompletionNotificationResult> {
    const transfer = await this.repository.findByRequestId(requestId);
    if (!transfer) {
      throw new TransferCompletionError(404, 'NOT_FOUND', 'Transfer request not found');
    }

    this.assertCompleted(transfer, 'Transfer is not eligible for completion notification');

    const notificationStatus = await this.repository.recordCompletionNotification(
      transfer.internalId,
      transfer.employeeInternalId
    );

    return { requestId: transfer.requestId, transferStatus: 'COMPLETED', notificationStatus };
  }

  /**
   * A notification is a consequence of completion, never its cause. Both the recorded status and the
   * outstanding-activity count must agree before any confirmation is produced.
   */
  private assertCompleted(transfer: CompletionTransfer, message: string): void {
    if (transfer.status !== 'COMPLETED' || transfer.outstandingRequiredActivities > 0) {
      throw new TransferCompletionError(409, 'NOT_COMPLETED', message);
    }
  }
}
