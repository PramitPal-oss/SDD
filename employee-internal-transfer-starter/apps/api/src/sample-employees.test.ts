import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XlsxEmployeeFileParser } from './features/employee-import/employee-file.parser.js';
import {
  validateEmployeeRows,
  validateReferences
} from './features/employee-import/employee-import.validator.js';
import {
  IMPORTABLE_ROLES,
  parsePortalRoles,
  type ParsedEmployeeRow,
  type ResolvedReferences
} from './features/employee-import/employee-import.types.js';

/**
 * The committed 500-record sample dataset, checked against the import it is meant to feed.
 *
 * Regenerate with `npm run sample:employees -w apps/api`. This suite is the guard: a sample file
 * the portal would reject fails here rather than in front of an administrator
 * (employee-organisation-mapping.UT16).
 */
const WORKBOOK = resolve(
  dirname(fileURLToPath(import.meta.url)),
  '../../../sample-data/employee-import-sample-500.xlsx'
);

/** Reference data as migrations 002 and 011 seed it. */
const DEPARTMENT_CODES = ['ENG', 'HR', 'FIN', 'OPS', 'SALES', 'MKT', 'IT', 'LEGAL', 'RND', 'CS', 'PROD', 'QA'];
const LOCATION_CODES = ['KOL', 'BLR', 'HYD', 'PUNE', 'DEL', 'MUM', 'CHN', 'NOIDA', 'AHM'];
const JOB_POSITION_CODES = [
  'SOFTWARE_ENGINEER', 'SENIOR_ENGINEER', 'ANALYST', 'MANAGER', 'HR_EXECUTIVE', 'FINANCE_ANALYST',
  'OPERATIONS_EXECUTIVE', 'SALES_EXECUTIVE', 'SENIOR_MANAGER', 'HR_BUSINESS_PARTNER',
  'HR_VICE_PRESIDENT', 'CHIEF_RESOURCING_OFFICER', 'QA_ENGINEER', 'PRODUCT_MANAGER',
  'SUPPORT_ENGINEER', 'LEAD_ENGINEER', 'ACCOUNTANT', 'LEGAL_COUNSEL'
];

const asMap = (codes: readonly string[]) =>
  new Map(codes.map((code, index) => [code, `id-${index}`]));

const references: ResolvedReferences = {
  departments: asMap(DEPARTMENT_CODES),
  locations: asMap(LOCATION_CODES),
  jobPositions: asMap(JOB_POSITION_CODES),
  existingEmployees: new Map(),
  existingEmployeeCodes: new Set(),
  existingEmails: new Set(),
  existingPortalUserIds: new Set(),
  existingHrAssignments: [],
  roleIds: asMap(IMPORTABLE_ROLES)
};

let rows: ParsedEmployeeRow[];

beforeAll(async () => {
  rows = await new XlsxEmployeeFileParser(1000).parse(await readFile(WORKBOOK));
});

const rolesOf = (row: ParsedEmployeeRow) => parsePortalRoles(row.portalRoles);

describe('employee-organisation-mapping.T09 sample employee dataset', () => {
  it('contains exactly 500 employee records', () => {
    expect(rows).toHaveLength(500);
  });

  it('passes the import validation the portal applies to any uploaded workbook', () => {
    expect(validateEmployeeRows(rows)).toEqual([]);
    expect(validateReferences(rows, references)).toEqual([]);
  });

  it('covers multiple locations, departments, roles, managers, HR users and HRVP mappings', () => {
    expect(new Set(rows.map((row) => row.departmentCode)).size).toBeGreaterThanOrEqual(10);
    expect(new Set(rows.map((row) => row.locationCode)).size).toBeGreaterThanOrEqual(7);
    expect(new Set(rows.map((row) => row.jobPositionCode)).size).toBeGreaterThanOrEqual(10);
    expect(rows.filter((row) => rolesOf(row).includes('MANAGER')).length).toBeGreaterThanOrEqual(10);
    expect(rows.filter((row) => rolesOf(row).includes('HR')).length).toBeGreaterThanOrEqual(5);
    expect(rows.filter((row) => rolesOf(row).includes('HRVP')).length).toBeGreaterThanOrEqual(1);
    expect(rows.filter((row) => rolesOf(row).includes('CRO')).length).toBeGreaterThanOrEqual(1);
  });

  it('resolves every referenced manager, HR and HRVP inside the same workbook', () => {
    const codes = new Set(rows.map((row) => row.employeeCode.toUpperCase()));
    for (const row of rows) {
      if (row.managerEmployeeCode) expect(codes).toContain(row.managerEmployeeCode.toUpperCase());
      expect(codes).toContain(row.assignedHrEmployeeCode.toUpperCase());
      if (row.assignedHrvpEmployeeCode) expect(codes).toContain(row.assignedHrvpEmployeeCode.toUpperCase());
    }
  });

  it('gives every department at least one HR', () => {
    const hrByDepartment = new Map<string, Set<string>>();
    for (const row of rows) {
      const department = row.departmentCode.toUpperCase();
      if (!hrByDepartment.has(department)) hrByDepartment.set(department, new Set());
      hrByDepartment.get(department)!.add(row.assignedHrEmployeeCode.toUpperCase());
    }
    for (const [department, assigned] of hrByDepartment) {
      expect(assigned.size).toBeGreaterThanOrEqual(1);
      expect(department).toBeTruthy();
    }
  });

  it('gives every employee a complete organisational mapping', () => {
    for (const row of rows) {
      expect(row.departmentCode).toBeTruthy();
      expect(row.locationCode).toBeTruthy();
      expect(row.jobPositionCode).toBeTruthy();
      expect(row.assignedHrEmployeeCode).toBeTruthy();
      expect(row.assignedHrvpEmployeeCode).toBeTruthy();
      // Exactly one employee legitimately has no reporting manager: the top of the organisation.
      if (!row.managerEmployeeCode) expect(rolesOf(row)).toContain('CRO');
    }
    expect(rows.filter((row) => !row.managerEmployeeCode)).toHaveLength(1);
  });

  it('gives every referenced HR user an HR role and a reporting manager of their own', () => {
    const byCode = new Map(rows.map((row) => [row.employeeCode.toUpperCase(), row]));
    for (const row of rows) {
      const hr = byCode.get(row.assignedHrEmployeeCode.toUpperCase())!;
      expect(rolesOf(hr).some((role) => role === 'HR' || role === 'HRVP')).toBe(true);
      expect(hr.managerEmployeeCode).toBeTruthy();
    }
  });

  it('keeps unique employee identities and corporate emails', () => {
    expect(new Set(rows.map((row) => row.employeeCode.toUpperCase())).size).toBe(rows.length);
    expect(new Set(rows.map((row) => row.email.toLowerCase())).size).toBe(rows.length);
  });

  it('grants no portal role the import may not grant', () => {
    for (const row of rows) {
      for (const role of rolesOf(row)) expect(IMPORTABLE_ROLES).toContain(role);
    }
  });
});
