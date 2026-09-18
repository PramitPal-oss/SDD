import { TransferCompletionError } from './transfer-completion.errors.js';
import { resolveAccessBasis } from '../employee-directory/employee-directory.access.js';
import type {
  CompletionConfirmation,
  CompletionNotificationResult,
  CompletionRepository,
  CompletionTransfer
} from './transfer-completion.types.js';

export class TransferCompletionService {
  constructor(private readonly repository: CompletionRepository) {}

  /**
   * The confirmation is employee-facing, and is additionally visible to that employee's own
   * organisational stakeholders — their reporting manager, their assigned HR or the department's
   * HRVP, and the organisation-level authority. Every other portal user is refused
   * (employee-data-access-control.AC4, AC5).
   */
  async getConfirmation(requestId: string, portalUserId: string): Promise<CompletionConfirmation> {
    const found = await this.repository.findByRequestIdWithRelations(requestId);
    if (!found) {
      throw new TransferCompletionError(404, 'NOT_FOUND', 'Transfer request not found');
    }

    const viewer = await this.repository.findViewerByPortalUserId(portalUserId);
    const accessBasis = viewer
      ? resolveAccessBasis({ ...viewer, portalUserId }, found.relations)
      : null;

    if (!accessBasis) {
      throw new TransferCompletionError(403, 'FORBIDDEN', 'You are not authorised to view this transfer confirmation');
    }

    const transfer = found.transfer;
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
      completedAt: transfer.completedAt,
      accessBasis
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
