/**
 * Generates the 500-record sample employee import workbook.
 *
 *   npm run sample:employees -w apps/api
 *
 * The workbook is written to `sample-data/employee-import-sample-500.xlsx` and then read back and
 * validated with the *production* parser and validator, so a generated file that the import would
 * reject fails this script instead of failing an administrator. Nothing here touches a database.
 *
 * The organisation it describes:
 *
 *   Chief Resourcing Officer (x2)              organisation-level authority; approves escalations
 *     ├── HR Vice President (x2)               departmental HR escalation and fallback approver
 *     │     └── HR Business Partner (x25)      one per department + location scope
 *     └── Department Head (x12)                one per department
 *           └── Location Manager (x25)         one per department + location scope
 *                 └── Individual contributors  the remainder
 *
 * Every row names the HR mapped to its own department and location, so the workbook describes a
 * consistent department -> HR mapping rather than a per-employee HR column. Every referenced
 * manager and HR user appears in the same workbook with a complete organisational mapping, and no
 * reporting line loops.
 */

import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { EMPLOYEE_IMPORT_HEADERS } from '../src/features/employee-import/employee-import.columns.js';
import { XlsxEmployeeFileParser } from '../src/features/employee-import/employee-file.parser.js';
import {
  validateEmployeeRows,
  validateReferences
} from '../src/features/employee-import/employee-import.validator.js';
import {
  IMPORTABLE_ROLES,
  type ResolvedReferences
} from '../src/features/employee-import/employee-import.types.js';

const TOTAL_EMPLOYEES = 500;

// Reference data as seeded by migrations 002 and 011. A code absent from these lists would be
// rejected by the import, so the generator may only use them.
const DEPARTMENTS = [
  'ENG', 'RND', 'QA', 'PROD', 'CS', 'HR', 'FIN', 'OPS', 'SALES', 'MKT', 'IT', 'LEGAL'
] as const;
type Department = (typeof DEPARTMENTS)[number];

const LOCATIONS_BY_DEPARTMENT: Record<Department, string[]> = {
  ENG: ['BLR', 'KOL', 'HYD'],
  RND: ['KOL', 'BLR'],
  QA: ['HYD', 'PUNE'],
  PROD: ['BLR', 'DEL'],
  CS: ['CHN', 'NOIDA'],
  HR: ['BLR', 'KOL'],
  FIN: ['MUM', 'AHM'],
  OPS: ['DEL', 'MUM'],
  SALES: ['DEL', 'MUM', 'CHN'],
  MKT: ['MUM', 'BLR'],
  IT: ['BLR', 'PUNE'],
  LEGAL: ['DEL']
};

const IC_POSITIONS: Record<Department, string[]> = {
  ENG: ['SOFTWARE_ENGINEER', 'SENIOR_ENGINEER', 'LEAD_ENGINEER'],
  RND: ['SOFTWARE_ENGINEER', 'SENIOR_ENGINEER', 'ANALYST'],
  QA: ['QA_ENGINEER', 'SENIOR_ENGINEER'],
  PROD: ['PRODUCT_MANAGER', 'ANALYST'],
  CS: ['SUPPORT_ENGINEER', 'ANALYST'],
  HR: ['HR_EXECUTIVE'],
  FIN: ['FINANCE_ANALYST', 'ACCOUNTANT'],
  OPS: ['OPERATIONS_EXECUTIVE', 'ANALYST'],
  SALES: ['SALES_EXECUTIVE'],
  MKT: ['ANALYST'],
  IT: ['SUPPORT_ENGINEER', 'SOFTWARE_ENGINEER'],
  LEGAL: ['LEGAL_COUNSEL']
};

// HRVP #1 covers the product-facing departments, HRVP #2 the corporate ones.
const HRVP_BY_DEPARTMENT: Record<Department, 1 | 2> = {
  ENG: 1, RND: 1, QA: 1, PROD: 1, CS: 1, HR: 1,
  FIN: 2, OPS: 2, SALES: 2, MKT: 2, IT: 2, LEGAL: 2
};

const FIRST_NAMES = [
  'Aarav', 'Aditi', 'Aditya', 'Akash', 'Ananya', 'Ankita', 'Arjun', 'Bhavna', 'Chetan', 'Deepa',
  'Devika', 'Farhan', 'Gaurav', 'Harsha', 'Indira', 'Ishaan', 'Jaya', 'Kabir', 'Kavya', 'Kiran',
  'Lakshmi', 'Manish', 'Meera', 'Mohit', 'Naina', 'Nikhil', 'Nisha', 'Omkar', 'Pallavi', 'Pramit',
  'Priya', 'Rahul', 'Rajesh', 'Ravi', 'Rhea', 'Rohan', 'Sanjana', 'Sarika', 'Shreya', 'Siddharth',
  'Sneha', 'Sumit', 'Tanvi', 'Uday', 'Varun', 'Vidya', 'Vikram', 'Yash', 'Zoya', 'Neel'
];

const LAST_NAMES = [
  'Agarwal', 'Banerjee', 'Bhattacharya', 'Chatterjee', 'Chopra', 'Das', 'Desai', 'Dutta', 'Ghosh',
  'Gupta', 'Iyer', 'Jain', 'Joshi', 'Kapoor', 'Khanna', 'Kulkarni', 'Kumar', 'Menon', 'Mehta',
  'Mishra', 'Mukherjee', 'Nair', 'Nayak', 'Pal', 'Patel', 'Pillai', 'Rao', 'Reddy', 'Saha',
  'Sharma', 'Shetty', 'Singh', 'Sinha', 'Subramanian', 'Verma'
];

type Row = {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  managerEmployeeCode: string;
  departmentCode: string;
  locationCode: string;
  jobPositionCode: string;
  employmentStatus: string;
  assignedHrEmployeeCode: string;
  assignedHrvpEmployeeCode: string;
  portalRoles: string;
  portalUserId: string;
};

let nextIndex = 0;
const code = (index: number) => `EMP${String(index).padStart(4, '0')}`;

function identity(): {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  portalUserId: string;
} {
  nextIndex += 1;
  const employeeCode = code(nextIndex);
  /*
   * Walk the first names fastest and advance the surname once per full pass, so all 500 employees
   * get a distinct full name: 50 first names x 35 surnames is 1,750 combinations and the first 500
   * are used in order. A naive `index % length` on both lists repeats a name every 350 rows, which
   * put ten identical "Aarav Agarwal" entries on the sign-in screen with nothing to tell them apart.
   */
  const firstName = FIRST_NAMES[(nextIndex - 1) % FIRST_NAMES.length];
  const lastName = LAST_NAMES[Math.floor((nextIndex - 1) / FIRST_NAMES.length) % LAST_NAMES.length];
  // The numeric suffix keeps the identifier unique even if the name lists ever shrink.
  const handle = `${firstName}.${lastName}.${nextIndex}`.toLowerCase();
  return {
    employeeCode,
    firstName,
    lastName,
    email: `${handle}@example.com`,
    // Explicit rather than derived, so every one of the 500 employees can be found by name on the
    // sign-in screen. Without a portal user identifier an imported employee can never sign in.
    portalUserId: handle
  };
}

// Statuses vary so the dataset exercises eligibility rules; every leader stays ACTIVE so that no
// approval chain depends on an inactive employee.
const icStatus = (index: number) =>
  index % 37 === 0 ? 'ON_LEAVE' : index % 53 === 0 ? 'INACTIVE' : 'ACTIVE';

function build(): Row[] {
  const rows: Row[] = [];
  const scopes = DEPARTMENTS.flatMap((department) =>
    LOCATIONS_BY_DEPARTMENT[department].map((location) => ({ department, location }))
  );

  // --- Organisation-level authorities -------------------------------------------------
  const croPrimary = identity();
  const croSecondary = identity();

  // --- HR Vice Presidents -------------------------------------------------------------
  const hrvp1 = identity();
  const hrvp2 = identity();
  const hrvpCodeFor = (department: Department) =>
    HRVP_BY_DEPARTMENT[department] === 1 ? hrvp1.employeeCode : hrvp2.employeeCode;

  // --- HR Business Partners, one per department + location scope -----------------------
  const hrByScope = new Map<string, string>();
  const hrPartners = scopes.map(({ department, location }) => {
    const partner = identity();
    hrByScope.set(`${department}|${location}`, partner.employeeCode);
    return { ...partner, department, location };
  });
  const hrCodeFor = (department: string, location: string) =>
    hrByScope.get(`${department}|${location}`)!;

  // --- Department heads ---------------------------------------------------------------
  const departmentHeads = DEPARTMENTS.map((department) => {
    const head = identity();
    return { ...head, department, location: LOCATIONS_BY_DEPARTMENT[department][0] };
  });
  const headCodeFor = (department: string) =>
    departmentHeads.find((head) => head.department === department)!.employeeCode;

  // --- Location managers, one per scope ------------------------------------------------
  const managerByScope = new Map<string, string>();
  const locationManagers = scopes.map(({ department, location }) => {
    const manager = identity();
    managerByScope.set(`${department}|${location}`, manager.employeeCode);
    return { ...manager, department, location };
  });

  const mapping = (department: string, location: string) => ({
    departmentCode: department,
    locationCode: location,
    assignedHrEmployeeCode: hrCodeFor(department, location),
    assignedHrvpEmployeeCode: hrvpCodeFor(department as Department)
  });

  rows.push({
    ...croPrimary,
    // The topmost authority has no reporting manager, which is a legitimate top-level employee.
    managerEmployeeCode: '',
    jobPositionCode: 'CHIEF_RESOURCING_OFFICER',
    employmentStatus: 'ACTIVE',
    portalRoles: 'CRO',
    ...mapping('OPS', 'DEL')
  });

  rows.push({
    ...croSecondary,
    managerEmployeeCode: croPrimary.employeeCode,
    jobPositionCode: 'CHIEF_RESOURCING_OFFICER',
    employmentStatus: 'ACTIVE',
    portalRoles: 'CRO',
    ...mapping('OPS', 'MUM')
  });

  rows.push({
    ...hrvp1,
    managerEmployeeCode: croPrimary.employeeCode,
    jobPositionCode: 'HR_VICE_PRESIDENT',
    employmentStatus: 'ACTIVE',
    portalRoles: 'EMPLOYEE;HRVP',
    ...mapping('HR', 'BLR')
  });

  rows.push({
    ...hrvp2,
    managerEmployeeCode: hrvp1.employeeCode,
    jobPositionCode: 'HR_VICE_PRESIDENT',
    employmentStatus: 'ACTIVE',
    portalRoles: 'EMPLOYEE;HRVP',
    ...mapping('HR', 'KOL')
  });

  for (const partner of hrPartners) {
    rows.push({
      ...partner,
      // An HR user reports to the HR Vice President of the department they serve, never to the
      // department's own management line, so an HR approval is never a subordinate reviewing a boss.
      managerEmployeeCode: hrvpCodeFor(partner.department),
      jobPositionCode: 'HR_BUSINESS_PARTNER',
      employmentStatus: 'ACTIVE',
      portalRoles: 'EMPLOYEE;HR',
      ...mapping(partner.department, partner.location)
    });
  }

  for (const head of departmentHeads) {
    rows.push({
      ...head,
      managerEmployeeCode: croPrimary.employeeCode,
      jobPositionCode: 'SENIOR_MANAGER',
      employmentStatus: 'ACTIVE',
      portalRoles: 'EMPLOYEE;MANAGER',
      ...mapping(head.department, head.location)
    });
  }

  for (const manager of locationManagers) {
    rows.push({
      ...manager,
      managerEmployeeCode: headCodeFor(manager.department),
      jobPositionCode: 'MANAGER',
      employmentStatus: 'ACTIVE',
      portalRoles: 'EMPLOYEE;MANAGER',
      ...mapping(manager.department, manager.location)
    });
  }

  // --- Individual contributors, distributed round-robin across every scope --------------
  let scopeIndex = 0;
  while (rows.length < TOTAL_EMPLOYEES) {
    const { department, location } = scopes[scopeIndex % scopes.length];
    const positions = IC_POSITIONS[department];
    const contributor = identity();
    rows.push({
      ...contributor,
      managerEmployeeCode: managerByScope.get(`${department}|${location}`)!,
      jobPositionCode: positions[scopeIndex % positions.length],
      employmentStatus: icStatus(rows.length),
      portalRoles: 'EMPLOYEE',
      ...mapping(department, location)
    });
    scopeIndex += 1;
  }

  return rows;
}

async function workbookFor(rows: Row[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Employee Internal Transfer Portal';
  workbook.created = new Date(0);
  const sheet = workbook.addWorksheet('Employees', { views: [{ state: 'frozen', ySplit: 1 }] });
  sheet.addRow([...EMPLOYEE_IMPORT_HEADERS]);

  for (const row of rows) {
    sheet.addRow([
      row.employeeCode, row.firstName, row.lastName, row.email, row.managerEmployeeCode,
      row.departmentCode, row.locationCode, row.jobPositionCode, row.employmentStatus,
      row.assignedHrEmployeeCode, row.assignedHrvpEmployeeCode, row.portalRoles, row.portalUserId
    ]);
  }

  const header = sheet.getRow(1);
  header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1D4ED8' } };
  header.alignment = { vertical: 'middle', horizontal: 'center' };
  header.height = 24;
  sheet.columns.forEach((column, index) => {
    column.width = Math.max(18, EMPLOYEE_IMPORT_HEADERS[index].length + 2);
  });

  return Buffer.from(await workbook.xlsx.writeBuffer());
}

/** References as a freshly migrated database would resolve them: reference data, no employees. */
function referencesFor(rows: Row[]): ResolvedReferences {
  const asMap = (codes: Iterable<string>) =>
    new Map([...new Set(codes)].map((value, index) => [value, `id-${index}`]));
  return {
    departments: asMap(rows.map((row) => row.departmentCode)),
    locations: asMap(rows.map((row) => row.locationCode)),
    jobPositions: asMap(rows.map((row) => row.jobPositionCode)),
    existingEmployees: new Map(),
    existingEmployeeCodes: new Set(),
    existingEmails: new Set(),
    existingPortalUserIds: new Set(),
    existingHrAssignments: [],
    roleIds: asMap(IMPORTABLE_ROLES)
  };
}

async function main() {
  const rows = build();
  if (rows.length !== TOTAL_EMPLOYEES) {
    throw new Error(`Expected ${TOTAL_EMPLOYEES} employees, generated ${rows.length}`);
  }

  const buffer = await workbookFor(rows);

  // Round-trip through the real parser and validator. This is the guarantee of consistency.
  const parsed = await new XlsxEmployeeFileParser(TOTAL_EMPLOYEES).parse(buffer);
  if (parsed.length !== TOTAL_EMPLOYEES) {
    throw new Error(`Parser read ${parsed.length} rows, expected ${TOTAL_EMPLOYEES}`);
  }
  const errors = [
    ...validateEmployeeRows(parsed),
    ...validateReferences(parsed, referencesFor(rows))
  ];
  if (errors.length > 0) {
    console.error(errors.slice(0, 20));
    throw new Error(`Generated workbook failed import validation with ${errors.length} error(s)`);
  }

  const output = resolve(
    dirname(fileURLToPath(import.meta.url)),
    '../../../sample-data/employee-import-sample-500.xlsx'
  );
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, buffer);

  const distinctNames = new Set(rows.map((row) => `${row.firstName} ${row.lastName}`)).size;
  if (distinctNames !== rows.length) {
    throw new Error(`Expected ${rows.length} distinct employee names, generated ${distinctNames}`);
  }

  const roleCount = (role: string) =>
    rows.filter((row) => row.portalRoles.split(';').includes(role)).length;
  console.info('sample employee workbook written', {
    output,
    employees: rows.length,
    departments: new Set(rows.map((row) => row.departmentCode)).size,
    locations: new Set(rows.map((row) => row.locationCode)).size,
    jobPositions: new Set(rows.map((row) => row.jobPositionCode)).size,
    hrScopes: new Set(rows.map((row) => `${row.departmentCode}|${row.locationCode}`)).size,
    portalUsers: new Set(rows.map((row) => row.portalUserId)).size,
    distinctNames,
    managers: roleCount('MANAGER'),
    hr: roleCount('HR'),
    hrvp: roleCount('HRVP'),
    cro: roleCount('CRO'),
    validationErrors: 0
  });
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
