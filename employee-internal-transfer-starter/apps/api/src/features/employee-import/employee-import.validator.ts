import {
  EMPLOYMENT_STATUSES,
  HR_ROLES,
  IMPORTABLE_ROLES,
  parsePortalRoles,
  resolvePortalUserId,
  type ImportValidationError,
  type ParsedEmployeeRow,
  type ResolvedReferences
} from './employee-import.types.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const employeeCodePattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/;
// A portal identifier travels in a cookie-scoped session lookup and a sign-in payload, so it is
// bounded and may not contain whitespace. The column width in PostgreSQL is 150.
const portalUserIdPattern = /^\S{1,150}$/;

function error(row: ParsedEmployeeRow, field: string, code: string, message: string): ImportValidationError {
  return { row: row.rowNumber, field, code, message };
}

const upper = (value: string | null | undefined) => (value ?? '').trim().toUpperCase();

export function validateEmployeeRows(rows: readonly ParsedEmployeeRow[]): ImportValidationError[] {
  const errors: ImportValidationError[] = [];
  const employeeCodes = new Map<string, number>();
  const emails = new Map<string, number>();
  const portalUserIds = new Map<string, number>();

  for (const row of rows) {
    const required: Array<[keyof ParsedEmployeeRow, string]> = [
      ['employeeCode', 'employeeCode'], ['firstName', 'firstName'], ['lastName', 'lastName'],
      ['email', 'email'], ['departmentCode', 'department'], ['locationCode', 'location'],
      ['jobPositionCode', 'jobPosition'], ['employmentStatus', 'employmentStatus'],
      // Every employee must have an Assigned HR: it is the relationship the approval workflow and
      // the employee-data access rules both depend on.
      ['assignedHrEmployeeCode', 'assignedHrEmployeeCode']
    ];
    for (const [key, field] of required) {
      if (!String(row[key] ?? '').trim()) errors.push(error(row, field, 'REQUIRED_FIELD', `${field} is required`));
    }
    if (row.employeeCode && !employeeCodePattern.test(row.employeeCode)) errors.push(error(row, 'employeeCode', 'INVALID_EMPLOYEE_ID', 'Employee ID format is invalid'));
    if (row.email && !emailPattern.test(row.email)) errors.push(error(row, 'email', 'INVALID_EMAIL', 'Corporate email format is invalid'));
    if (row.employmentStatus && !EMPLOYMENT_STATUSES.includes(upper(row.employmentStatus) as (typeof EMPLOYMENT_STATUSES)[number])) errors.push(error(row, 'employmentStatus', 'INVALID_EMPLOYMENT_STATUS', 'Employment status is not supported'));

    const roles = parsePortalRoles(row.portalRoles);
    for (const role of roles) {
      if (!IMPORTABLE_ROLES.includes(role as (typeof IMPORTABLE_ROLES)[number])) {
        errors.push(error(row, 'portalRoles', 'ROLE_NOT_IMPORTABLE', `Portal role ${role} cannot be granted through employee import`));
      }
    }
    // An HR user is themselves an employee of a department and a location with a reporting line.
    if (roles.some((role) => HR_ROLES.includes(role)) && !row.managerEmployeeCode) {
      errors.push(error(row, 'managerEmployeeCode', 'HR_USER_REQUIRES_MANAGER', 'An HR or HRVP user must have a reporting manager'));
    }

    const employeeKey = upper(row.employeeCode);
    const emailKey = row.email.toLowerCase();
    if (employeeKey) {
      if (employeeCodes.has(employeeKey)) errors.push(error(row, 'employeeCode', 'DUPLICATE_EMPLOYEE_ID', 'Employee ID is duplicated in the workbook'));
      else employeeCodes.set(employeeKey, row.rowNumber);
    }
    if (emailKey) {
      if (emails.has(emailKey)) errors.push(error(row, 'email', 'DUPLICATE_EMAIL', 'Corporate email is duplicated in the workbook'));
      else emails.set(emailKey, row.rowNumber);
    }

    // The portal identity every imported employee signs in as. Blank derives from the email, so
    // this is validated after the email rather than as a plain required field.
    const portalUserId = resolvePortalUserId(row);
    if (portalUserId && !portalUserIdPattern.test(portalUserId)) {
      errors.push(error(row, 'portalUserId', 'INVALID_PORTAL_USER_ID', 'Portal User ID must be 1 to 150 characters with no spaces'));
    }
    const portalKey = portalUserId.toLowerCase();
    if (portalKey) {
      if (portalUserIds.has(portalKey)) errors.push(error(row, 'portalUserId', 'DUPLICATE_PORTAL_USER_ID', 'Portal User ID is duplicated in the workbook'));
      else portalUserIds.set(portalKey, row.rowNumber);
    }
  }
  return errors;
}

/**
 * Validates every reference a row makes against organisational master data, against the rest of the
 * workbook, and against the mappings already held in PostgreSQL.
 *
 * The organisational rules enforced here are the ones that make the imported dataset relationally
 * consistent rather than merely well-formed: a referenced manager or HR user exists and has a valid
 * organisational mapping, an HR reference actually holds an HR role, the reporting lines contain no
 * cycle, and two employees of the same department and location never name different HR users.
 */
export function validateReferences(
  rows: readonly ParsedEmployeeRow[],
  refs: ResolvedReferences
): ImportValidationError[] {
  const errors: ImportValidationError[] = [];
  const rowsByCode = new Map(rows.map((row) => [upper(row.employeeCode), row]));
  const rolesByCode = new Map(rows.map((row) => [upper(row.employeeCode), parsePortalRoles(row.portalRoles)]));

  const knownEmployee = (code: string) => rowsByCode.has(code) || refs.existingEmployees.has(code);
  const rolesOf = (code: string): string[] =>
    rolesByCode.get(code) ?? refs.existingEmployees.get(code)?.roles ?? [];

  for (const row of rows) {
    const code = upper(row.employeeCode);
    if (!refs.departments.has(upper(row.departmentCode))) errors.push(error(row, 'department', 'UNKNOWN_DEPARTMENT', 'Department is not recognised'));
    if (!refs.locations.has(upper(row.locationCode))) errors.push(error(row, 'location', 'UNKNOWN_LOCATION', 'Location is not recognised'));
    if (!refs.jobPositions.has(upper(row.jobPositionCode))) errors.push(error(row, 'jobPosition', 'UNKNOWN_JOB_POSITION', 'Job position is not recognised'));
    if (refs.existingEmployeeCodes.has(code)) errors.push(error(row, 'employeeCode', 'EMPLOYEE_ALREADY_EXISTS', 'Employee ID already exists'));
    if (refs.existingEmails.has(row.email.toLowerCase())) errors.push(error(row, 'email', 'EMAIL_ALREADY_EXISTS', 'Corporate email already exists'));
    if (refs.existingPortalUserIds.has(resolvePortalUserId(row).toLowerCase())) {
      errors.push(error(row, 'portalUserId', 'PORTAL_USER_ID_ALREADY_EXISTS', 'Portal User ID already belongs to another employee'));
    }

    if (row.managerEmployeeCode) {
      const manager = upper(row.managerEmployeeCode);
      if (manager === code) errors.push(error(row, 'managerEmployeeCode', 'SELF_MANAGER', 'Employee cannot be their own manager'));
      else if (!knownEmployee(manager)) errors.push(error(row, 'managerEmployeeCode', 'UNKNOWN_MANAGER', 'Manager Employee ID cannot be resolved'));
    }

    const hr = upper(row.assignedHrEmployeeCode);
    if (hr) {
      if (!knownEmployee(hr)) {
        errors.push(error(row, 'assignedHrEmployeeCode', 'UNKNOWN_HR', 'Assigned HR Employee ID cannot be resolved'));
      } else if (!rolesOf(hr).some((role) => HR_ROLES.includes(role))) {
        errors.push(error(row, 'assignedHrEmployeeCode', 'HR_ROLE_REQUIRED', 'Assigned HR must hold the HR or HRVP portal role'));
      }
    }

    const hrvp = upper(row.assignedHrvpEmployeeCode);
    if (hrvp) {
      if (!knownEmployee(hrvp)) {
        errors.push(error(row, 'assignedHrvpEmployeeCode', 'UNKNOWN_HRVP', 'Assigned HRVP Employee ID cannot be resolved'));
      } else if (!rolesOf(hrvp).includes('HRVP')) {
        errors.push(error(row, 'assignedHrvpEmployeeCode', 'HRVP_ROLE_REQUIRED', 'Assigned HRVP must hold the HRVP portal role'));
      }
    }
  }

  errors.push(...validateReportingCycles(rows, refs));
  errors.push(...validateHrAssignmentConsistency(rows, refs));

  for (const role of new Set(rows.flatMap((row) => parsePortalRoles(row.portalRoles)))) {
    if (IMPORTABLE_ROLES.includes(role as (typeof IMPORTABLE_ROLES)[number]) && !refs.roleIds.has(role)) {
      errors.push({ row: 0, field: 'portalRoles', code: 'UNKNOWN_ROLE', message: `Portal role ${role} is not configured` });
    }
  }
  return errors;
}

/**
 * A reporting line that loops back on itself would make the management chain — and therefore the
 * manager approval stage and the employee-access rules — non-terminating. Managers already in
 * PostgreSQL end the walk, because their own chains were validated when they were imported.
 */
function validateReportingCycles(
  rows: readonly ParsedEmployeeRow[],
  refs: ResolvedReferences
): ImportValidationError[] {
  const rowsByCode = new Map(rows.map((row) => [upper(row.employeeCode), row]));
  const errors: ImportValidationError[] = [];

  for (const row of rows) {
    const seen = new Set<string>([upper(row.employeeCode)]);
    let current = upper(row.managerEmployeeCode);
    while (current && rowsByCode.has(current)) {
      if (seen.has(current)) {
        errors.push(error(row, 'managerEmployeeCode', 'CIRCULAR_MANAGEMENT', 'Reporting line forms a cycle'));
        break;
      }
      seen.add(current);
      current = upper(rowsByCode.get(current)!.managerEmployeeCode);
      if (!current || refs.existingEmployees.has(current)) break;
    }
  }
  return errors;
}

/**
 * Employees of the same department and location share one Assigned HR, and a department has one
 * HRVP. The workbook therefore describes a department -> HR mapping; two rows that describe it
 * differently, or a row that contradicts the mapping already stored, are rejected rather than
 * silently resolved in favour of whichever row was processed last.
 */
function validateHrAssignmentConsistency(
  rows: readonly ParsedEmployeeRow[],
  refs: ResolvedReferences
): ImportValidationError[] {
  const errors: ImportValidationError[] = [];
  const hrByScope = new Map<string, string>();
  const hrvpByDepartment = new Map<string, string>();

  const existingHr = new Map(
    refs.existingHrAssignments
      .filter((assignment) => assignment.assignmentType === 'HR' && assignment.locationCode)
      .map((assignment) => [`${assignment.departmentCode}|${assignment.locationCode}`, assignment.employeeCode])
  );
  const existingHrvp = new Map(
    refs.existingHrAssignments
      .filter((assignment) => assignment.assignmentType === 'HRVP')
      .map((assignment) => [assignment.departmentCode, assignment.employeeCode])
  );

  for (const row of rows) {
    const department = upper(row.departmentCode);
    const scope = `${department}|${upper(row.locationCode)}`;
    const hr = upper(row.assignedHrEmployeeCode);
    const hrvp = upper(row.assignedHrvpEmployeeCode);

    if (hr) {
      const declared = hrByScope.get(scope);
      if (declared && declared !== hr) {
        errors.push(error(row, 'assignedHrEmployeeCode', 'CONFLICTING_HR_ASSIGNMENT',
          'Employees in the same department and location must have the same Assigned HR'));
      } else if (!declared) {
        hrByScope.set(scope, hr);
      }
      const stored = existingHr.get(scope);
      if (stored && stored !== hr) {
        errors.push(error(row, 'assignedHrEmployeeCode', 'HR_ASSIGNMENT_CONFLICT',
          'A different Assigned HR is already mapped to this department and location'));
      }
    }

    if (hrvp) {
      const declared = hrvpByDepartment.get(department);
      if (declared && declared !== hrvp) {
        errors.push(error(row, 'assignedHrvpEmployeeCode', 'CONFLICTING_HRVP_ASSIGNMENT',
          'Employees in the same department must have the same Assigned HRVP'));
      } else if (!declared) {
        hrvpByDepartment.set(department, hrvp);
      }
      const stored = existingHrvp.get(department);
      if (stored && stored !== hrvp) {
        errors.push(error(row, 'assignedHrvpEmployeeCode', 'HRVP_ASSIGNMENT_CONFLICT',
          'A different Assigned HRVP is already mapped to this department'));
      }
    }
  }
  return errors;
}
