import { TransferApprovalError } from './transfer-approval.errors.js';
import {
  assertTransition,
  nextStatusFor,
  pendingRoleFor,
  stageFor
} from './transfer-approval.workflow.js';
import type {
  ActorRole,
  ApprovalActor,
  ApprovalDecisionInput,
  ApprovalHistoryEntry,
  ApprovalRepository,
  ApprovalRoute,
  ApprovalTransferView,
  PendingApprovalSummary
} from './transfer-approval.types.js';

export interface ApprovalViewResponse {
  requestId: string;
  approvalRoute: ApprovalRoute;
  employee: ApprovalTransferView['employee'];
  proposedTransfer: ApprovalTransferView['proposedTransfer'];
  requestStatus: ApprovalTransferView['status'];
  pendingWith: ActorRole | null;
  managerApprovalCompleted: boolean;
  hrApprovalCompleted: boolean;
  history: ApprovalHistoryEntry[];
}

export interface DecisionResponse {
  requestId: string;
  decision: 'APPROVE' | 'REJECT';
  completedBy?: ActorRole;
  rejectedBy?: ActorRole;
  requestStatus: ApprovalTransferView['status'];
  pendingWith: ActorRole | null;
}

export interface TransferApprovalServiceDependencies {
  repository: ApprovalRepository;
  onApproved?: (requestId: string) => Promise<void>;
}

const FORBIDDEN_REVIEW = 'You are not authorised to review this request';
const FORBIDDEN_ACTION = 'You are not authorised to approve this request';

export class TransferApprovalService {
  private readonly repository: ApprovalRepository;
  private readonly onApproved?: (requestId: string) => Promise<void>;

  constructor({ repository, onApproved }: TransferApprovalServiceDependencies) {
    this.repository = repository;
    this.onApproved = onApproved;
  }

  async routeSubmittedRequest(requestId: string): Promise<void> {
    await this.repository.routeSubmitted(requestId);
  }

  async listPendingApprovals(portalUserId: string): Promise<PendingApprovalSummary[]> {
    const actor = await this.resolveActor(portalUserId);
    return this.repository.listPendingFor(actor);
  }

  async getApprovalView(requestId: string, portalUserId: string): Promise<ApprovalViewResponse> {
    const actor = await this.resolveActor(portalUserId);
    const transfer = await this.loadTransfer(requestId);
    await this.assertAuthorisedForStage(transfer, actor, FORBIDDEN_REVIEW);
    return {
      requestId: transfer.requestId,
      approvalRoute: transfer.approvalRoute,
      employee: transfer.employee,
      proposedTransfer: transfer.proposedTransfer,
      requestStatus: transfer.status,
      pendingWith: pendingRoleFor(transfer.status),
      managerApprovalCompleted: transfer.managerApprovalCompleted,
      hrApprovalCompleted: transfer.hrApprovalCompleted,
      history: await this.repository.listHistory(transfer.internalId)
    };
  }

  async decide(
    requestId: string,
    portalUserId: string,
    input: ApprovalDecisionInput
  ): Promise<DecisionResponse> {
    const decision = input?.decision;
    if (decision !== 'APPROVE' && decision !== 'REJECT') {
      throw new TransferApprovalError(400, 'INVALID_DECISION', 'Invalid approval decision');
    }

    const comment = typeof input.comment === 'string' ? input.comment.trim() : '';
    if (decision === 'REJECT' && comment.length === 0) {
      throw new TransferApprovalError(400, 'REJECTION_COMMENT_REQUIRED', 'Rejection comment is required');
    }

    const actor = await this.resolveActor(portalUserId);
    const transfer = await this.loadTransfer(requestId);
    const actingRole = await this.assertAuthorisedForStage(transfer, actor, FORBIDDEN_ACTION);

    const stage = stageFor(transfer.status);
    if (!stage) {
      throw new TransferApprovalError(409, 'NOT_AVAILABLE', 'Request is not available for approval');
    }

    const newStatus = nextStatusFor(transfer.approvalRoute, transfer.status, decision);
    assertTransition(transfer.approvalRoute, transfer.status, newStatus);

    const applied = await this.repository.recordDecision({
      internalId: transfer.internalId,
      stage,
      action: decision,
      actorEmployeeId: actor.employeeId,
      actorReference: portalUserId,
      actorRole: actingRole,
      comment: comment.length > 0 ? comment : null,
      previousStatus: transfer.status,
      newStatus
    });

    // The update is conditional on the expected current status, so a lost race means a stale action.
    if (!applied) {
      throw new TransferApprovalError(409, 'STALE_APPROVAL_ACTION', 'Request is not available for approval');
    }

    if (newStatus === 'APPROVED' && this.onApproved) await this.onApproved(transfer.requestId);

    return {
      requestId: transfer.requestId,
      decision,
      ...(decision === 'APPROVE' ? { completedBy: actingRole } : { rejectedBy: actingRole }),
      requestStatus: newStatus,
      pendingWith: pendingRoleFor(newStatus)
    };
  }

  private async resolveActor(portalUserId: string): Promise<ApprovalActor> {
    const actor = await this.repository.findActorByPortalUserId(portalUserId);
    if (!actor) {
      throw new TransferApprovalError(403, 'FORBIDDEN', FORBIDDEN_REVIEW);
    }
    return actor;
  }

  private async loadTransfer(requestId: string): Promise<ApprovalTransferView> {
    const transfer = await this.repository.findByRequestId(requestId);
    if (!transfer) {
      throw new TransferApprovalError(404, 'NOT_FOUND', 'Transfer request not found');
    }
    return transfer;
  }

  /**
   * Decides whether this actor is the named approver for the stage the request is currently at.
   *
   * The approver identities are the ones snapshotted on the request at submission, so a later
   * change to the department's HR mapping or to the employee's manager cannot move an in-flight
   * request to a different approver.
   */
  private async assertAuthorisedForStage(
    transfer: ApprovalTransferView,
    actor: ApprovalActor,
    message: string
  ): Promise<ActorRole> {
    const requiredRole = pendingRoleFor(transfer.status);
    if (!requiredRole) {
      throw new TransferApprovalError(409, 'NOT_AVAILABLE', 'Request is not available for approval');
    }

    // An employee never approves their own transfer, whatever roles they hold.
    if (actor.employeeId && actor.employeeId === transfer.employeeInternalId) {
      throw new TransferApprovalError(403, 'SELF_APPROVAL_FORBIDDEN', message);
    }

    const actingRole = this.actingRoleFor(transfer, actor, requiredRole, message);

    /*
     * Circular approval: an approver who reports to the employee being transferred would be
     * reviewing their own manager. Refusing rather than silently allowing it keeps the decision
     * meaningful; for the HR stage the departmental HRVP remains eligible and is the intended
     * fallback approver.
     */
    if (actor.employeeId && (await this.repository.reportsTo(actor.employeeId, transfer.employeeInternalId))) {
      throw new TransferApprovalError(403, 'CIRCULAR_APPROVAL_FORBIDDEN', message);
    }

    return actingRole;
  }

  private actingRoleFor(
    transfer: ApprovalTransferView,
    actor: ApprovalActor,
    requiredRole: ActorRole,
    message: string
  ): ActorRole {
    if (requiredRole === 'MANAGER') {
      if (!actor.employeeId || actor.employeeId !== transfer.managerEmployeeId) {
        throw new TransferApprovalError(403, 'FORBIDDEN', message);
      }
      return 'MANAGER';
    }

    if (requiredRole === 'HR') {
      const holdsHrRole = actor.roles.includes('HR') || actor.roles.includes('HRVP');
      if (!holdsHrRole || !actor.employeeId) {
        throw new TransferApprovalError(403, 'FORBIDDEN', message);
      }
      // The assigned HR for the employee's department and location, or that department's HRVP.
      // Holding the HR role alone is not enough: an HR user from another department is refused.
      if (actor.employeeId === transfer.hrEmployeeId) return 'HR';
      if (actor.employeeId === transfer.hrvpEmployeeId) return 'HRVP';
      throw new TransferApprovalError(403, 'FORBIDDEN', message);
    }

    if (!actor.roles.includes('CRO')) {
      throw new TransferApprovalError(403, 'FORBIDDEN', message);
    }
    return 'CRO';
  }
}
