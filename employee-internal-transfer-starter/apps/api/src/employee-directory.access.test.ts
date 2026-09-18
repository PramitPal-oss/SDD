import { resolveAccessBasis } from './features/employee-directory/employee-directory.access.js';
import type {
  EmployeeRelationFacts,
  ViewerContext
} from './features/employee-directory/employee-directory.types.js';

/**
 * The worked example from the revised requirement.
 *
 * Pramit works in R&D, Kolkata. Aditya Saha is his reporting manager, Ankita Dutta is the HR mapped
 * to R&D/Kolkata, Sanjana Ghosh is the R&D HR Vice President, and Rohan Bhattacharya is the
 * organisation-level authority. Nobody else is entitled to his protected information.
 */
const pramit: EmployeeRelationFacts = {
  employeeId: 'emp-pramit',
  portalUserId: 'portal-pramit',
  managerEmployeeId: 'emp-aditya',
  hrEmployeeId: 'emp-ankita',
  hrvpEmployeeId: 'emp-sanjana'
};

const viewer = (employeeId: string | null, roles: string[], portalUserId = 'portal-someone'): ViewerContext => ({
  employeeId,
  portalUserId,
  roles
});

describe('employee-data-access-control.T01 relationship-based access', () => {
  it('AC1 — the employee themselves', () => {
    expect(resolveAccessBasis(viewer('emp-pramit', ['EMPLOYEE'], 'portal-pramit'), pramit)).toBe('SELF');
  });

  it('AC1 — self-service still resolves when the viewer is matched only by portal identity', () => {
    expect(resolveAccessBasis(viewer(null, ['EMPLOYEE'], 'portal-pramit'), pramit)).toBe('SELF');
  });

  it('AC2 — the employee’s reporting manager', () => {
    expect(resolveAccessBasis(viewer('emp-aditya', ['EMPLOYEE', 'MANAGER']), pramit)).toBe('MANAGER');
  });

  it('AC3 — the HR mapped to the employee’s department and location', () => {
    expect(resolveAccessBasis(viewer('emp-ankita', ['EMPLOYEE', 'HR']), pramit)).toBe('HR');
  });

  it('AC3 — the HR Vice President of the employee’s department', () => {
    expect(resolveAccessBasis(viewer('emp-sanjana', ['EMPLOYEE', 'HRVP']), pramit)).toBe('HRVP');
  });

  it('AC4 — the organisation-level authority, organisation wide', () => {
    expect(resolveAccessBasis(viewer('emp-rohan', ['CRO']), pramit)).toBe('CRO');
    expect(resolveAccessBasis(viewer('emp-rohan', ['CRO']), {
      ...pramit,
      employeeId: 'anyone-at-all',
      managerEmployeeId: null,
      hrEmployeeId: null,
      hrvpEmployeeId: null
    })).toBe('CRO');
  });
});

describe('employee-data-access-control.T02 refusals', () => {
  it('AC5 — refuses an unrelated employee', () => {
    expect(resolveAccessBasis(viewer('emp-stranger', ['EMPLOYEE']), pramit)).toBeNull();
  });

  it('AC5 — refuses a manager who does not manage this employee', () => {
    expect(resolveAccessBasis(viewer('emp-other-manager', ['EMPLOYEE', 'MANAGER']), pramit)).toBeNull();
  });

  it('AC5 — refuses an HR user mapped to another department or location', () => {
    expect(resolveAccessBasis(viewer('emp-other-hr', ['EMPLOYEE', 'HR']), pramit)).toBeNull();
  });

  it('AC5 — refuses an HRVP of another department', () => {
    expect(resolveAccessBasis(viewer('emp-other-vp', ['EMPLOYEE', 'HRVP']), pramit)).toBeNull();
  });

  // Holding the mapping without the role, or the role without the mapping, is not access.
  it('refuses a user who holds the assigned-HR position but not an HR role', () => {
    expect(resolveAccessBasis(viewer('emp-ankita', ['EMPLOYEE']), pramit)).toBeNull();
  });

  it('refuses a user who holds the HRVP mapping but not the HRVP role', () => {
    expect(resolveAccessBasis(viewer('emp-sanjana', ['EMPLOYEE', 'HR']), pramit)).toBeNull();
  });

  it('AC5 — refuses the employee-data administrator, who administers master data and joins no journey', () => {
    expect(resolveAccessBasis(viewer('emp-admin', ['SUPER_ADMIN']), pramit)).toBeNull();
  });

  it('refuses a viewer with no employee record and no organisation-wide role', () => {
    expect(resolveAccessBasis(viewer(null, ['EMPLOYEE']), pramit)).toBeNull();
  });

  // A null relationship on the employee must never match a viewer whose own identifier is null.
  it('never matches a viewer against an unassigned relationship', () => {
    const unmapped: EmployeeRelationFacts = {
      employeeId: 'emp-x',
      portalUserId: null,
      managerEmployeeId: null,
      hrEmployeeId: null,
      hrvpEmployeeId: null
    };
    expect(resolveAccessBasis(viewer(null, ['EMPLOYEE', 'HR', 'HRVP', 'MANAGER']), unmapped)).toBeNull();
  });
});
