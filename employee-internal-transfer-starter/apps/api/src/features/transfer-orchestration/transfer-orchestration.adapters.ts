import type { ActivityType, DownstreamAdapter, DownstreamAdapterResult, OrchestrationTransfer } from './transfer-orchestration.types.js';

/**
 * Simulated integration boundary.
 *
 * No production Payroll, IT or Facilities contract was supplied for this assessment, so these adapters
 * deliberately invent no endpoint, payload, credential or SLA. Swapping in a real integration means
 * providing another DownstreamAdapter implementation; nothing in the orchestration layer changes.
 */
export class SimulatedDownstreamAdapter implements DownstreamAdapter {
  constructor(
    public readonly activity: ActivityType,
    private readonly outcome: 'COMPLETED' | 'FAILED' = 'COMPLETED'
  ) {}

  async execute(transfer: OrchestrationTransfer): Promise<DownstreamAdapterResult> {
    if (this.outcome === 'FAILED') {
      return { status: 'FAILED', referenceId: null, errorCode: 'SIMULATED_DOWNSTREAM_FAILURE' };
    }
    return { status: 'COMPLETED', referenceId: `SIM-${this.activity}-${transfer.requestId}` };
  }
}

export function createSimulatedAdapters(): DownstreamAdapter[] {
  return [
    new SimulatedDownstreamAdapter('PAYROLL_UPDATE'),
    new SimulatedDownstreamAdapter('IT_ACCESS_UPDATE'),
    new SimulatedDownstreamAdapter('FACILITIES_UPDATE')
  ];
}
