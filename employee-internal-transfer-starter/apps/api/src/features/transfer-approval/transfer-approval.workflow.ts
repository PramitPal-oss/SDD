import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import { TransferApprovalError } from './transfer-approval.errors.js';
import type { ActorRole, ApprovalRoute, ApprovalStage } from './transfer-approval.types.js';

/**
 * Approval routes.
 *
 * Which stakeholders approve a transfer depends on what the transferring employee is, because the
 * standard route asks the employee's own manager and HR to review them — which is meaningless when
 * the employee being transferred *is* that manager or that HR user.
 *
 * Each route has exactly two approval stages, so no route carries an extra approval level:
 *
 *   STANDARD          Manager -> HR                (BR-010, BR-011 unchanged)
 *   MANAGER_TRANSFER  HR -> CRO                    manager confirmation replaced by the escalation
 *   HR_TRANSFER       Reporting Manager -> CRO     the HR user's own manager, then the authority
 *
 * The rationale and the BRD reconciliation are recorded in
 * .ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md.
 */
const ROUTE_SEQUENCE: Record<ApprovalRoute, TransferStatus[]> = {
  STANDARD: ['PENDING_MANAGER_APPROVAL', 'PENDING_HR_APPROVAL'],
  MANAGER_TRANSFER: ['PENDING_HR_APPROVAL', 'PENDING_CRO_APPROVAL'],
  HR_TRANSFER: ['PENDING_MANAGER_APPROVAL', 'PENDING_CRO_APPROVAL']
};

export const APPROVAL_ROUTES = Object.keys(ROUTE_SEQUENCE) as ApprovalRoute[];

const PENDING_ROLE: Partial<Record<TransferStatus, ActorRole>> = {
  PENDING_MANAGER_APPROVAL: 'MANAGER',
  PENDING_HR_APPROVAL: 'HR',
  PENDING_CRO_APPROVAL: 'CRO'
};

const STAGE_FOR_STATUS: Partial<Record<TransferStatus, ApprovalStage>> = {
  PENDING_MANAGER_APPROVAL: 'MANAGER_APPROVAL',
  PENDING_HR_APPROVAL: 'HR_APPROVAL',
  PENDING_CRO_APPROVAL: 'CRO_APPROVAL'
};

/**
 * Classifies the transfer by what the *subject* of the transfer is, never by who is acting.
 *
 * An employee holding both HR and MANAGER is routed as an HR transfer: it is the more sensitive of
 * the two, and the HR route is the one the revised requirement specifies explicitly.
 */
export function routeForSubjectRoles(roles: readonly string[]): ApprovalRoute {
  if (roles.includes('HR') || roles.includes('HRVP')) return 'HR_TRANSFER';
  if (roles.includes('MANAGER')) return 'MANAGER_TRANSFER';
  return 'STANDARD';
}

export function stagesForRoute(route: ApprovalRoute): TransferStatus[] {
  return [...ROUTE_SEQUENCE[route]];
}

/** The status a freshly submitted request is routed into for its route. */
export function entryStatusFor(route: ApprovalRoute): TransferStatus {
  return ROUTE_SEQUENCE[route][0];
}

function allowedTransitions(route: ApprovalRoute, from: TransferStatus): TransferStatus[] {
  const sequence = ROUTE_SEQUENCE[route];
  const position = sequence.indexOf(from);
  if (position >= 0) {
    const next = position + 1 < sequence.length ? sequence[position + 1] : 'APPROVED';
    return [next, 'REJECTED'];
  }
  if (from === 'SUBMITTED') return [sequence[0]];
  // Owned by downstream orchestration; declared here so the table stays the single description of
  // what may follow what.
  if (from === 'APPROVED') return ['IN_PROGRESS'];
  if (from === 'IN_PROGRESS') return ['COMPLETED'];
  return [];
}

export function isTransitionAllowed(
  route: ApprovalRoute,
  from: TransferStatus,
  to: TransferStatus
): boolean {
  return allowedTransitions(route, from).includes(to);
}

export function assertTransition(
  route: ApprovalRoute,
  from: TransferStatus,
  to: TransferStatus
): void {
  if (!isTransitionAllowed(route, from, to)) {
    throw new TransferApprovalError(
      409,
      'INVALID_STATE_TRANSITION',
      'Request is not available for approval'
    );
  }
}

export function pendingRoleFor(status: TransferStatus): ActorRole | null {
  return PENDING_ROLE[status] ?? null;
}

export function stageFor(status: TransferStatus): ApprovalStage | null {
  return STAGE_FOR_STATUS[status] ?? null;
}

export function nextStatusFor(
  route: ApprovalRoute,
  status: TransferStatus,
  decision: 'APPROVE' | 'REJECT'
): TransferStatus {
  if (decision === 'REJECT') {
    if (!pendingRoleFor(status)) {
      throw new TransferApprovalError(
        409,
        'INVALID_STATE_TRANSITION',
        'Request is not available for approval'
      );
    }
    return 'REJECTED';
  }

  const sequence = ROUTE_SEQUENCE[route];
  const position = sequence.indexOf(status);
  if (position < 0) {
    throw new TransferApprovalError(
      409,
      'INVALID_STATE_TRANSITION',
      'Request is not available for approval'
    );
  }
  return position + 1 < sequence.length ? sequence[position + 1] : 'APPROVED';
}
