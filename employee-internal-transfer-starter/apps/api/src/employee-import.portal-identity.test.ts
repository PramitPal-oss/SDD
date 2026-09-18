import { jest } from '@jest/globals';
import type { Pool } from 'pg';
import { PostgresEmployeeImportRepository } from './features/employee-import/employee-import.repository.js';
import {
  validateEmployeeRows,
  validateReferences
} from './features/employee-import/employee-import.validator.js';
import {
  resolvePortalUserId,
  type ParsedEmployeeRow,
  type ResolvedReferences
} from './features/employee-import/employee-import.types.js';

const row: ParsedEmployeeRow = {
  rowNumber: 2,
  employeeCode: 'EMP001',
  firstName: 'Asha',
  lastName: 'Rao',
  email: 'Asha.Rao@Example.com',
  managerEmployeeCode: null,
  departmentCode: 'ENG',
  locationCode: 'BLR',
  jobPositionCode: 'ENGINEER',
  employmentStatus: 'ACTIVE',
  assignedHrEmployeeCode: 'HR001',
  assignedHrvpEmployeeCode: null,
  portalRoles: '',
  portalUserId: ''
};

function references(overrides: Partial<ResolvedReferences> = {}): ResolvedReferences {
  return {
    departments: new Map([['ENG', 'd1']]),
    locations: new Map([['BLR', 'l1']]),
    jobPositions: new Map([['ENGINEER', 'j1']]),
    existingEmployees: new Map([['HR001', { id: 'hr-1', employeeCode: 'HR001', roles: ['HR'] }]]),
    existingEmployeeCodes: new Set(),
    existingEmails: new Set(),
    existingPortalUserIds: new Set(),
    existingHrAssignments: [],
    roleIds: new Map([['EMPLOYEE', 'r1'], ['MANAGER', 'r2'], ['HR', 'r3'], ['HRVP', 'r4'], ['CRO', 'r5']]),
    ...overrides
  };
}

const codes = (errors: Array<{ code: string }>) => errors.map((error) => error.code);

/**
 * employee-organisation-mapping.T13 — the portal identity an imported employee signs in as.
 *
 * BRD §11.1 lists Portal User Identifier as required employee master data. Before this was carried
 * by the import, an imported employee held roles but no portal identity: they could never sign in,
 * so a 500-record import produced 500 employees nobody could act as.
 */
describe('employee-organisation-mapping.T13 portal identity resolution', () => {
  it('UT27 — uses the supplied identifier when the column is filled', () => {
    expect(resolvePortalUserId({ ...row, portalUserId: 'asha.rao' })).toBe('asha.rao');
  });

  it('UT27 — derives it from the corporate email when the column is blank', () => {
    // The email is already required and already unique, so the derived identifier inherits both.
    expect(resolvePortalUserId(row)).toBe('asha.rao@example.com');
  });

  it('trims a padded identifier rather than storing the padding', () => {
    expect(resolvePortalUserId({ ...row, portalUserId: '  asha.rao  ' })).toBe('asha.rao');
  });
});

describe('employee-organisation-mapping.T13 portal identity validation', () => {
  it('UT28 — refuses an identifier containing whitespace or exceeding the column width', () => {
    expect(codes(validateEmployeeRows([{ ...row, portalUserId: 'asha rao' }])))
      .toContain('INVALID_PORTAL_USER_ID');
    expect(codes(validateEmployeeRows([{ ...row, portalUserId: 'a'.repeat(151) }])))
      .toContain('INVALID_PORTAL_USER_ID');
    expect(codes(validateEmployeeRows([{ ...row, portalUserId: 'asha.rao' }])))
      .not.toContain('INVALID_PORTAL_USER_ID');
  });

  it('UT29 — refuses two rows claiming the same identifier, case-insensitively', () => {
    const errors = validateEmployeeRows([
      { ...row, portalUserId: 'asha.rao' },
      { ...row, rowNumber: 3, employeeCode: 'EMP002', email: 'b@example.com', portalUserId: 'ASHA.RAO' }
    ]);
    expect(codes(errors)).toContain('DUPLICATE_PORTAL_USER_ID');
  });

  it('UT29 — catches a collision between two derived identifiers', () => {
    // Two rows whose emails differ only by case would derive one identifier, and the email rule
    // already refuses that pair — this asserts the identity rule does not let it through either.
    const errors = validateEmployeeRows([
      row,
      { ...row, rowNumber: 3, employeeCode: 'EMP002', email: 'ASHA.RAO@example.com' }
    ]);
    expect(codes(errors)).toEqual(expect.arrayContaining(['DUPLICATE_EMAIL', 'DUPLICATE_PORTAL_USER_ID']));
  });

  it('UT29 — refuses an identifier already belonging to another employee', () => {
    const refs = references({ existingPortalUserIds: new Set(['asha.rao@example.com']) });
    expect(codes(validateReferences([row], refs))).toContain('PORTAL_USER_ID_ALREADY_EXISTS');
  });

  it('accepts a workbook whose identifiers are all free', () => {
    expect(validateReferences([row], references())).toEqual([]);
  });
});

describe('employee-organisation-mapping.T13 portal identity persistence', () => {
  it('UT30 — writes the resolved identifier onto the employee row', async () => {
    const inserts: unknown[][] = [];
    const query = jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith('INSERT INTO employees')) {
        inserts.push(params ?? []);
        return { rows: [{ id: 'e1' }] };
      }
      return { rows: [] };
    });
    const pool = {
      connect: jest.fn<() => Promise<unknown>>().mockResolvedValue({ query, release: jest.fn() })
    } as unknown as Pool;

    await new PostgresEmployeeImportRepository(pool).persistImport(
      [{ ...row, portalUserId: 'asha.rao' }],
      references()
    );

    expect(inserts[0]).toContain('asha.rao');
    expect(query.mock.calls.find(([sql]) => String(sql).startsWith('INSERT INTO employees'))?.[0])
      .toContain('portal_user_id');
  });

  it('UT30 — an imported employee is therefore able to sign in', async () => {
    // The sign-in list offers only employees with a portal user identifier, so writing it is what
    // makes an imported employee reachable at all.
    const inserts: unknown[][] = [];
    const query = jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith('INSERT INTO employees')) {
        inserts.push(params ?? []);
        return { rows: [{ id: 'e1' }] };
      }
      return { rows: [] };
    });
    const pool = {
      connect: jest.fn<() => Promise<unknown>>().mockResolvedValue({ query, release: jest.fn() })
    } as unknown as Pool;

    await new PostgresEmployeeImportRepository(pool).persistImport([row], references());

    expect(inserts[0].filter((value) => value === null)).toHaveLength(0);
    expect(inserts[0]).toContain('asha.rao@example.com');
  });
});
