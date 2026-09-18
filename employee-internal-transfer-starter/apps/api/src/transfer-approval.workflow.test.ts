import {
  assertTransition,
  entryStatusFor,
  isTransitionAllowed,
  nextStatusFor,
  pendingRoleFor,
  routeForSubjectRoles,
  stageFor,
  stagesForRoute
} from './features/transfer-approval/transfer-approval.workflow.js';
import { TransferApprovalError } from './features/transfer-approval/transfer-approval.errors.js';

describe('transfer-approval-workflow.T01 controlled state transitions', () => {
  it('UT01 — routes a submitted request to manager approval', () => {
    expect(isTransitionAllowed('STANDARD', 'SUBMITTED', 'PENDING_MANAGER_APPROVAL')).toBe(true);
    expect(pendingRoleFor('PENDING_MANAGER_APPROVAL')).toBe('MANAGER');
  });

  it('UT03/UT07 — allows the specified approval path only', () => {
    expect(isTransitionAllowed('STANDARD', 'PENDING_MANAGER_APPROVAL', 'PENDING_HR_APPROVAL')).toBe(true);
    expect(isTransitionAllowed('STANDARD', 'PENDING_HR_APPROVAL', 'APPROVED')).toBe(true);
    expect(pendingRoleFor('PENDING_HR_APPROVAL')).toBe('HR');
    expect(pendingRoleFor('APPROVED')).toBeNull();
  });

  it('UT04/UT08 — allows rejection from either approval stage', () => {
    expect(isTransitionAllowed('STANDARD', 'PENDING_MANAGER_APPROVAL', 'REJECTED')).toBe(true);
    expect(isTransitionAllowed('STANDARD', 'PENDING_HR_APPROVAL', 'REJECTED')).toBe(true);
  });

  it('forbids skipping HR validation', () => {
    expect(isTransitionAllowed('STANDARD', 'PENDING_MANAGER_APPROVAL', 'APPROVED')).toBe(false);
  });

  it('UT11 — treats REJECTED and COMPLETED as terminal', () => {
    expect(isTransitionAllowed('STANDARD', 'REJECTED', 'APPROVED')).toBe(false);
    expect(isTransitionAllowed('STANDARD', 'REJECTED', 'PENDING_HR_APPROVAL')).toBe(false);
    expect(isTransitionAllowed('STANDARD', 'COMPLETED', 'APPROVED')).toBe(false);
  });

  it('derives the next status for each decision', () => {
    expect(nextStatusFor('STANDARD', 'PENDING_MANAGER_APPROVAL', 'APPROVE')).toBe('PENDING_HR_APPROVAL');
    expect(nextStatusFor('STANDARD', 'PENDING_MANAGER_APPROVAL', 'REJECT')).toBe('REJECTED');
    expect(nextStatusFor('STANDARD', 'PENDING_HR_APPROVAL', 'APPROVE')).toBe('APPROVED');
    expect(nextStatusFor('STANDARD', 'PENDING_HR_APPROVAL', 'REJECT')).toBe('REJECTED');
  });

  it('UT10 — rejects an invalid transition with a conflict error', () => {
    expect(() => assertTransition('STANDARD', 'APPROVED', 'PENDING_HR_APPROVAL')).toThrow(TransferApprovalError);
    try {
      assertTransition('STANDARD', 'APPROVED', 'PENDING_HR_APPROVAL');
    } catch (error) {
      expect((error as TransferApprovalError).status).toBe(409);
    }
  });
});

describe('transfer-approval-workflow.T24 approval route selection', () => {
  // UT15 — the route is decided by what the transferring employee is, not by who is acting.
  it('classifies the transfer from the subject employee roles', () => {
    expect(routeForSubjectRoles(['EMPLOYEE'])).toBe('STANDARD');
    expect(routeForSubjectRoles(['EMPLOYEE', 'MANAGER'])).toBe('MANAGER_TRANSFER');
    expect(routeForSubjectRoles(['EMPLOYEE', 'HR'])).toBe('HR_TRANSFER');
    expect(routeForSubjectRoles(['EMPLOYEE', 'HRVP'])).toBe('HR_TRANSFER');
  });

  it('routes an employee holding both HR and MANAGER through the HR chain', () => {
    expect(routeForSubjectRoles(['EMPLOYEE', 'HR', 'MANAGER'])).toBe('HR_TRANSFER');
  });

  it('gives every route exactly two approval stages, so no route adds an approval level', () => {
    expect(stagesForRoute('STANDARD')).toHaveLength(2);
    expect(stagesForRoute('MANAGER_TRANSFER')).toHaveLength(2);
    expect(stagesForRoute('HR_TRANSFER')).toHaveLength(2);
  });
});

describe('transfer-approval-workflow.T25 escalated routes', () => {
  // UT16 — a manager's own transfer is validated by HR and escalated to the organisation authority.
  it('MANAGER_TRANSFER runs HR then the organisation-level authority', () => {
    expect(entryStatusFor('MANAGER_TRANSFER')).toBe('PENDING_HR_APPROVAL');
    expect(nextStatusFor('MANAGER_TRANSFER', 'PENDING_HR_APPROVAL', 'APPROVE')).toBe('PENDING_CRO_APPROVAL');
    expect(nextStatusFor('MANAGER_TRANSFER', 'PENDING_CRO_APPROVAL', 'APPROVE')).toBe('APPROVED');
    expect(pendingRoleFor('PENDING_CRO_APPROVAL')).toBe('CRO');
    expect(stageFor('PENDING_CRO_APPROVAL')).toBe('CRO_APPROVAL');
  });

  // UT17 — an HR user's transfer is confirmed by their own manager, then escalated.
  it('HR_TRANSFER runs the reporting manager then the organisation-level authority', () => {
    expect(entryStatusFor('HR_TRANSFER')).toBe('PENDING_MANAGER_APPROVAL');
    expect(nextStatusFor('HR_TRANSFER', 'PENDING_MANAGER_APPROVAL', 'APPROVE')).toBe('PENDING_CRO_APPROVAL');
    expect(nextStatusFor('HR_TRANSFER', 'PENDING_CRO_APPROVAL', 'APPROVE')).toBe('APPROVED');
  });

  it('never applies one route to another route stage sequence', () => {
    // A manager transfer has no manager-confirmation stage at all.
    expect(isTransitionAllowed('MANAGER_TRANSFER', 'SUBMITTED', 'PENDING_MANAGER_APPROVAL')).toBe(false);
    // A regular employee transfer never reaches the organisation-level authority.
    expect(isTransitionAllowed('STANDARD', 'PENDING_HR_APPROVAL', 'PENDING_CRO_APPROVAL')).toBe(false);
    // An HR transfer skips HR validation, because the subject is HR.
    expect(isTransitionAllowed('HR_TRANSFER', 'PENDING_MANAGER_APPROVAL', 'PENDING_HR_APPROVAL')).toBe(false);
  });

  it('allows rejection from the organisation-level stage', () => {
    expect(isTransitionAllowed('MANAGER_TRANSFER', 'PENDING_CRO_APPROVAL', 'REJECTED')).toBe(true);
    expect(nextStatusFor('HR_TRANSFER', 'PENDING_CRO_APPROVAL', 'REJECT')).toBe('REJECTED');
  });

  it('refuses a rejection from a status that is not awaiting a decision', () => {
    expect(() => nextStatusFor('STANDARD', 'APPROVED', 'REJECT')).toThrow(TransferApprovalError);
  });
});
