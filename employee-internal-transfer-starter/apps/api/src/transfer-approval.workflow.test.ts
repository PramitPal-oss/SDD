import {
  assertTransition,
  isTransitionAllowed,
  nextStatusFor,
  pendingRoleFor
} from './features/transfer-approval/transfer-approval.workflow.js';
import { TransferApprovalError } from './features/transfer-approval/transfer-approval.errors.js';

describe('transfer-approval-workflow.T01 controlled state transitions', () => {
  it('UT01 — routes a submitted request to manager approval', () => {
    expect(isTransitionAllowed('SUBMITTED', 'PENDING_MANAGER_APPROVAL')).toBe(true);
    expect(pendingRoleFor('PENDING_MANAGER_APPROVAL')).toBe('MANAGER');
  });

  it('UT03/UT07 — allows the specified approval path only', () => {
    expect(isTransitionAllowed('PENDING_MANAGER_APPROVAL', 'PENDING_HR_APPROVAL')).toBe(true);
    expect(isTransitionAllowed('PENDING_HR_APPROVAL', 'APPROVED')).toBe(true);
    expect(pendingRoleFor('PENDING_HR_APPROVAL')).toBe('HR');
    expect(pendingRoleFor('APPROVED')).toBeNull();
  });

  it('UT04/UT08 — allows rejection from either approval stage', () => {
    expect(isTransitionAllowed('PENDING_MANAGER_APPROVAL', 'REJECTED')).toBe(true);
    expect(isTransitionAllowed('PENDING_HR_APPROVAL', 'REJECTED')).toBe(true);
  });

  it('forbids skipping HR validation', () => {
    expect(isTransitionAllowed('PENDING_MANAGER_APPROVAL', 'APPROVED')).toBe(false);
  });

  it('UT11 — treats REJECTED and COMPLETED as terminal', () => {
    expect(isTransitionAllowed('REJECTED', 'APPROVED')).toBe(false);
    expect(isTransitionAllowed('REJECTED', 'PENDING_HR_APPROVAL')).toBe(false);
    expect(isTransitionAllowed('COMPLETED', 'APPROVED')).toBe(false);
  });

  it('derives the next status for each decision', () => {
    expect(nextStatusFor('PENDING_MANAGER_APPROVAL', 'APPROVE')).toBe('PENDING_HR_APPROVAL');
    expect(nextStatusFor('PENDING_MANAGER_APPROVAL', 'REJECT')).toBe('REJECTED');
    expect(nextStatusFor('PENDING_HR_APPROVAL', 'APPROVE')).toBe('APPROVED');
    expect(nextStatusFor('PENDING_HR_APPROVAL', 'REJECT')).toBe('REJECTED');
  });

  it('UT10 — rejects an invalid transition with a conflict error', () => {
    expect(() => assertTransition('APPROVED', 'PENDING_HR_APPROVAL')).toThrow(TransferApprovalError);
    try {
      assertTransition('APPROVED', 'PENDING_HR_APPROVAL');
    } catch (error) {
      expect((error as TransferApprovalError).status).toBe(409);
    }
  });
});
