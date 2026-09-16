import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import { TransferApprovalError } from './transfer-approval.errors.js';
import type { ActorRole, ApprovalStage } from './transfer-approval.types.js';

// The only transitions this feature may perform. Anything absent here is refused.
const ALLOWED_TRANSITIONS: Record<TransferStatus, TransferStatus[]> = {
  SUBMITTED: ['PENDING_MANAGER_APPROVAL'],
  PENDING_MANAGER_APPROVAL: ['PENDING_HR_APPROVAL', 'REJECTED'],
  PENDING_HR_APPROVAL: ['APPROVED', 'REJECTED'],
  APPROVED: ['IN_PROGRESS'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  REJECTED: []
};

const PENDING_ROLE: Partial<Record<TransferStatus, ActorRole>> = {
  PENDING_MANAGER_APPROVAL: 'MANAGER',
  PENDING_HR_APPROVAL: 'HR'
};

const STAGE_FOR_STATUS: Partial<Record<TransferStatus, ApprovalStage>> = {
  PENDING_MANAGER_APPROVAL: 'MANAGER_APPROVAL',
  PENDING_HR_APPROVAL: 'HR_APPROVAL'
};

export function isTransitionAllowed(from: TransferStatus, to: TransferStatus): boolean {
  return ALLOWED_TRANSITIONS[from]?.includes(to) ?? false;
}

export function assertTransition(from: TransferStatus, to: TransferStatus): void {
  if (!isTransitionAllowed(from, to)) {
    throw new TransferApprovalError(409, 'INVALID_STATE_TRANSITION', 'Request is not available for approval');
  }
}

export function pendingRoleFor(status: TransferStatus): ActorRole | null {
  return PENDING_ROLE[status] ?? null;
}

export function stageFor(status: TransferStatus): ApprovalStage | null {
  return STAGE_FOR_STATUS[status] ?? null;
}

export function nextStatusFor(status: TransferStatus, decision: 'APPROVE' | 'REJECT'): TransferStatus {
  if (decision === 'REJECT') return 'REJECTED';
  if (status === 'PENDING_MANAGER_APPROVAL') return 'PENDING_HR_APPROVAL';
  if (status === 'PENDING_HR_APPROVAL') return 'APPROVED';
  throw new TransferApprovalError(409, 'INVALID_STATE_TRANSITION', 'Request is not available for approval');
}
