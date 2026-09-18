import { composeStatusView } from './transfer-status.composer.js';
import { resolveAccessBasis } from '../employee-directory/employee-directory.access.js';
import type { StakeholderStatusView, StatusRepository, TransferSummary } from './transfer-status.types.js';

export class TransferStatusError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = 'TransferStatusError';
  }
}

export class TransferStatusService {
  constructor(private readonly repository: StatusRepository) {}

  async listOwnRequests(portalUserId: string): Promise<TransferSummary[]> {
    return this.repository.listForEmployee(portalUserId);
  }

  /**
   * A transfer journey is visible to the employee it belongs to and to that employee's own
   * organisational stakeholders — their reporting manager, their assigned HR or that department's
   * HRVP, and the organisation-level authority. Every other portal user, including managers and HR
   * users from elsewhere in the organisation, is refused
   * (employee-data-access-control.AC4, AC5, AC7).
   */
  async getStatus(requestId: string, portalUserId: string): Promise<StakeholderStatusView> {
    const found = await this.repository.findStatusSource(requestId);
    if (!found) {
      throw new TransferStatusError(404, 'NOT_FOUND', 'Transfer request not found');
    }

    const viewer = await this.repository.findViewerByPortalUserId(portalUserId);
    const basis = viewer
      ? resolveAccessBasis({ ...viewer, portalUserId }, found.relations)
      : null;

    if (!basis) {
      throw new TransferStatusError(403, 'FORBIDDEN', 'You are not authorised to view this transfer request');
    }

    return { ...composeStatusView(found.source), accessBasis: basis };
  }
}
