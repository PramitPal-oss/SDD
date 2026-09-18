import type { AccessBasis, EmployeeRelationFacts, ViewerContext } from './employee-directory.types.js';

/**
 * The single authority on who may see an employee's protected information.
 *
 * Access follows the employee's own organisational relationships, never "holds a portal account".
 * A manager of another team, an HR user assigned to another department/location, and any unrelated
 * employee all resolve to `null` here, and `null` is a refusal.
 *
 * Deliberately a pure function over facts loaded server-side: the same rule is used by the employee
 * directory, by transfer status and by the approval feature, and it can be exhaustively tested
 * without a database (employee-data-access-control.AC1–AC7).
 */
export function resolveAccessBasis(
  viewer: ViewerContext,
  target: EmployeeRelationFacts
): AccessBasis | null {
  // Self-service. Matched on the portal identity as well, so an employee with no employee link
  // still resolves to themselves and never to somebody else.
  if (viewer.employeeId && viewer.employeeId === target.employeeId) return 'SELF';
  if (target.portalUserId && target.portalUserId === viewer.portalUserId) return 'SELF';

  // The employee's own reporting manager. Not "any manager", and not a skip level: an indirect
  // manager reaches the employee's information through the CRO escalation, not by default.
  if (viewer.employeeId && viewer.employeeId === target.managerEmployeeId) return 'MANAGER';

  // The HR mapped to the employee's department and location.
  if (
    viewer.employeeId &&
    viewer.employeeId === target.hrEmployeeId &&
    (viewer.roles.includes('HR') || viewer.roles.includes('HRVP'))
  ) {
    return 'HR';
  }

  // The HR Vice President of the employee's department.
  if (viewer.employeeId && viewer.employeeId === target.hrvpEmployeeId && viewer.roles.includes('HRVP')) {
    return 'HRVP';
  }

  // The organisation-level authority. Read-only: this basis grants visibility because the CRO
  // participates in escalated approvals, and grants no write capability anywhere.
  if (viewer.roles.includes('CRO')) return 'CRO';

  return null;
}

/** Bases that exist because the viewer is an approver or overseer rather than the subject. */
export const STAKEHOLDER_BASES: AccessBasis[] = ['MANAGER', 'HR', 'HRVP', 'CRO'];
