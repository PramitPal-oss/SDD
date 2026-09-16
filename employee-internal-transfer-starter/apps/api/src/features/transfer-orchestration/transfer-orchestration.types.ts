import type { TransferStatus } from '../transfer-request/transfer-request.types.js';

export type ActivityType =
  | 'ORGANISATIONAL_UPDATE'
  | 'PAYROLL_UPDATE'
  | 'IT_ACCESS_UPDATE'
  | 'FACILITIES_UPDATE';

export type ActivityStatus =
  | 'NOT_STARTED'
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'FAILED'
  | 'NOT_REQUIRED';

export type OrchestrationStatus = 'IN_PROGRESS' | 'COMPLETED';

export const ACTIVITY_TYPES: ActivityType[] = [
  'ORGANISATIONAL_UPDATE',
  'PAYROLL_UPDATE',
  'IT_ACCESS_UPDATE',
  'FACILITIES_UPDATE'
];

export interface TransferSnapshot {
  currentDepartmentId: string;
  currentLocationId: string;
  currentJobPositionId: string;
  proposedDepartmentId: string;
  proposedLocationId: string;
  proposedJobPositionId: string;
}

export interface OrchestrationTransfer extends TransferSnapshot {
  requestId: string;
  internalId: string;
  employeeId: string;
  status: TransferStatus;
  hasActivities: boolean;
}

export interface ActivityState {
  activity: ActivityType;
  status: ActivityStatus;
}

export interface ActivityUpdateCommand {
  internalId: string;
  activity: ActivityType;
  status: ActivityStatus;
  referenceId: string | null;
}

export interface OrchestrationRepository {
  findByRequestId(requestId: string): Promise<OrchestrationTransfer | null>;
  /** Creates the activity set and applies the organisational update atomically. Returns false if already initialised. */
  initialiseOrchestration(
    transfer: OrchestrationTransfer,
    applicability: Record<ActivityType, boolean>
  ): Promise<boolean>;
  listActivities(internalId: string): Promise<ActivityState[]>;
  findActivity(internalId: string, activity: ActivityType): Promise<ActivityState | null>;
  updateActivity(command: ActivityUpdateCommand): Promise<void>;
  markTransferCompleted(internalId: string): Promise<void>;
  markTransferInProgress(internalId: string): Promise<void>;
}

export interface DownstreamAdapterResult {
  status: 'COMPLETED' | 'FAILED';
  referenceId: string | null;
  errorCode?: string;
}

/** Isolation boundary for an external organisational system. */
export interface DownstreamAdapter {
  readonly activity: ActivityType;
  execute(transfer: OrchestrationTransfer): Promise<DownstreamAdapterResult>;
}
