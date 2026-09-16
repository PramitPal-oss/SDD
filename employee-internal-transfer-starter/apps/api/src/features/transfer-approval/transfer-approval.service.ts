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
  ApprovalRepository,
  ApprovalTransferView,
  PendingApprovalSummary
} from './transfer-approval.types.js';

export interface ApprovalViewResponse {
  requestId: string;
  employee: ApprovalTransferView['employee'];
  proposedTransfer: ApprovalTransferView['proposedTransfer'];
  requestStatus: ApprovalTransferView['status'];
  pendingWith: ActorRole | null;
  managerApprovalCompleted: boolean;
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
    this.assertAuthorisedForStage(transfer, actor);
    return {
      requestId: transfer.requestId,
      employee: transfer.employee,
      proposedTransfer: transfer.proposedTransfer,
      requestStatus: transfer.status,
      pendingWith: pendingRoleFor(transfer.status),
      managerApprovalCompleted: transfer.managerApprovalCompleted
    };
  }

  async decide(requestId: string, portalUserId: string, input: ApprovalDecisionInput): Promise<DecisionResponse> {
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
    const actingRole = this.assertAuthorisedForStage(transfer, actor);

    const stage = stageFor(transfer.status);
    if (!stage) {
      throw new TransferApprovalError(409, 'NOT_AVAILABLE', 'Request is not available for approval');
    }

    const newStatus = nextStatusFor(transfer.status, decision);
    assertTransition(transfer.status, newStatus);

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
      throw new TransferApprovalError(403, 'FORBIDDEN', 'You are not authorised to review this request');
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

  private assertAuthorisedForStage(transfer: ApprovalTransferView, actor: ApprovalActor): ActorRole {
    const requiredRole = pendingRoleFor(transfer.status);
    if (!requiredRole) {
      throw new TransferApprovalError(409, 'NOT_AVAILABLE', 'Request is not available for approval');
    }

    // An employee never approves their own transfer, whatever roles they hold.
    if (actor.employeeId && actor.employeeId === transfer.employeeInternalId) {
      throw new TransferApprovalError(403, 'FORBIDDEN', 'You are not authorised to approve this request');
    }

    if (requiredRole === 'MANAGER') {
      if (!actor.employeeId || actor.employeeId !== transfer.managerEmployeeId) {
        throw new TransferApprovalError(403, 'FORBIDDEN', 'You are not authorised to approve this request');
      }
      return 'MANAGER';
    }

    if (!actor.roles.includes('HR')) {
      throw new TransferApprovalError(403, 'FORBIDDEN', 'You are not authorised to approve this request');
    }
    return 'HR';
  }
}
