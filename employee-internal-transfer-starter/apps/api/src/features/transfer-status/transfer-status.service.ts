import { composeStatusView } from './transfer-status.composer.js';
import type { StatusRepository, StatusView, TransferSummary } from './transfer-status.types.js';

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

  async getStatus(requestId: string, portalUserId: string): Promise<StatusView> {
    const source = await this.repository.findOwnedStatusSource(requestId, portalUserId);
    if (source) return composeStatusView(source);

    // Distinguish "not yours" from "does not exist" only after ownership fails, never by leaking content.
    if (await this.repository.requestExists(requestId)) {
      throw new TransferStatusError(403, 'FORBIDDEN', 'You are not authorised to view this transfer request');
    }
    throw new TransferStatusError(404, 'NOT_FOUND', 'Transfer request not found');
  }
}
