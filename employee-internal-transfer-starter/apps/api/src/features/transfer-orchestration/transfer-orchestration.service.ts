import { TransferOrchestrationError } from './transfer-orchestration.errors.js';
import {
  aggregateOrchestrationStatus,
  isActivityTransitionAllowed,
  resolveRequiredActivities
} from './transfer-orchestration.domain.js';
import {
  ACTIVITY_TYPES,
  type ActivityState,
  type ActivityStatus,
  type ActivityType,
  type DownstreamAdapter,
  type OrchestrationRepository,
  type OrchestrationStatus,
  type OrchestrationTransfer
} from './transfer-orchestration.types.js';

const UPDATABLE_STATUSES: ActivityStatus[] = ['IN_PROGRESS', 'COMPLETED', 'FAILED'];

export interface OrchestrationResult {
  requestId: string;
  orchestrationStatus: OrchestrationStatus;
  activities: ActivityState[];
}

export interface ActivityUpdateResult {
  requestId: string;
  activity: ActivityType;
  status: ActivityStatus;
  orchestrationStatus: OrchestrationStatus;
}

export interface TransferOrchestrationServiceDependencies {
  repository: OrchestrationRepository;
  adapters: DownstreamAdapter[];
  onCompleted?: (requestId: string) => Promise<void>;
}

export class TransferOrchestrationService {
  private readonly repository: OrchestrationRepository;
  private readonly adapters: Map<ActivityType, DownstreamAdapter>;
  private readonly onCompleted?: (requestId: string) => Promise<void>;

  constructor({ repository, adapters, onCompleted }: TransferOrchestrationServiceDependencies) {
    this.repository = repository;
    this.adapters = new Map(adapters.map((adapter) => [adapter.activity, adapter]));
    this.onCompleted = onCompleted;
  }

  async start(requestId: string): Promise<OrchestrationResult> {
    const transfer = await this.loadTransfer(requestId);

    if (transfer.status !== 'APPROVED') {
      throw new TransferOrchestrationError(409, 'NOT_APPROVED', 'Transfer request is not approved for processing');
    }
    if (transfer.hasActivities) {
      throw new TransferOrchestrationError(409, 'ALREADY_INITIATED', 'Transfer processing has already been initiated');
    }

    const applicability = resolveRequiredActivities(transfer);
    const initialised = await this.repository.initialiseOrchestration(transfer, applicability);
    if (!initialised) {
      throw new TransferOrchestrationError(409, 'ALREADY_INITIATED', 'Transfer processing has already been initiated');
    }
    await this.repository.markTransferInProgress(transfer.internalId);

    // Payroll, IT and Facilities progress independently; one failure never blocks the others.
    await Promise.all(
      ACTIVITY_TYPES.filter((activity) => activity !== 'ORGANISATIONAL_UPDATE' && applicability[activity])
        .map((activity) => this.runAdapter(transfer, activity))
    );

    return this.summarise(transfer);
  }

  async recordActivityOutcome(
    requestId: string,
    activity: ActivityType,
    status: ActivityStatus,
    referenceId: string | null
  ): Promise<ActivityUpdateResult> {
    if (!ACTIVITY_TYPES.includes(activity) || !UPDATABLE_STATUSES.includes(status)) {
      throw new TransferOrchestrationError(400, 'INVALID_ACTIVITY_UPDATE', 'Invalid downstream activity update');
    }

    const transfer = await this.loadTransfer(requestId);
    const existing = await this.repository.findActivity(transfer.internalId, activity);
    if (!existing) {
      throw new TransferOrchestrationError(404, 'ACTIVITY_NOT_FOUND', 'Transfer activity not found');
    }
    if (!isActivityTransitionAllowed(existing.status, status)) {
      throw new TransferOrchestrationError(409, 'INVALID_ACTIVITY_TRANSITION', 'Invalid activity state transition');
    }

    await this.repository.updateActivity({ internalId: transfer.internalId, activity, status, referenceId });
    const summary = await this.summarise(transfer);
    return { requestId: transfer.requestId, activity, status, orchestrationStatus: summary.orchestrationStatus };
  }

  private async runAdapter(transfer: OrchestrationTransfer, activity: ActivityType): Promise<void> {
    const adapter = this.adapters.get(activity);
    if (!adapter) return;

    let result;
    try {
      result = await adapter.execute(transfer);
    } catch {
      // An unknown or thrown adapter response is a failure, never an assumed success.
      result = { status: 'FAILED' as const, referenceId: null };
    }

    await this.repository.updateActivity({
      internalId: transfer.internalId,
      activity,
      status: result.status,
      referenceId: result.referenceId
    });
  }

  private async summarise(transfer: OrchestrationTransfer): Promise<OrchestrationResult> {
    const activities = await this.repository.listActivities(transfer.internalId);
    const orchestrationStatus = aggregateOrchestrationStatus(activities);

    if (orchestrationStatus === 'COMPLETED') {
      await this.repository.markTransferCompleted(transfer.internalId);
      if (this.onCompleted) await this.onCompleted(transfer.requestId);
    }

    return { requestId: transfer.requestId, orchestrationStatus, activities };
  }

  private async loadTransfer(requestId: string): Promise<OrchestrationTransfer> {
    const transfer = await this.repository.findByRequestId(requestId);
    if (!transfer) {
      throw new TransferOrchestrationError(404, 'NOT_FOUND', 'Transfer request not found');
    }
    return transfer;
  }
}
