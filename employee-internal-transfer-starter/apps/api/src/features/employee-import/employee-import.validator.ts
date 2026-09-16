import { EMPLOYMENT_STATUSES, type ImportValidationError, type ParsedEmployeeRow, type ResolvedReferences } from './employee-import.types.js';

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const employeeCodePattern = /^[A-Za-z0-9][A-Za-z0-9_-]{0,49}$/;

function error(row: ParsedEmployeeRow, field: string, code: string, message: string): ImportValidationError {
  return { row: row.rowNumber, field, code, message };
}

export function validateEmployeeRows(rows: readonly ParsedEmployeeRow[]): ImportValidationError[] {
  const errors: ImportValidationError[] = [];
  const employeeCodes = new Map<string, number>();
  const emails = new Map<string, number>();

  for (const row of rows) {
    const required: Array<[keyof ParsedEmployeeRow, string]> = [
      ['employeeCode', 'employeeCode'], ['firstName', 'firstName'], ['lastName', 'lastName'],
      ['email', 'email'], ['departmentCode', 'department'], ['locationCode', 'location'],
      ['jobPositionCode', 'jobPosition'], ['employmentStatus', 'employmentStatus']
    ];
    for (const [key, field] of required) {
      if (!String(row[key] ?? '').trim()) errors.push(error(row, field, 'REQUIRED_FIELD', `${field} is required`));
    }
    if (row.employeeCode && !employeeCodePattern.test(row.employeeCode)) errors.push(error(row, 'employeeCode', 'INVALID_EMPLOYEE_ID', 'Employee ID format is invalid'));
    if (row.email && !emailPattern.test(row.email)) errors.push(error(row, 'email', 'INVALID_EMAIL', 'Corporate email format is invalid'));
    if (row.employmentStatus && !EMPLOYMENT_STATUSES.includes(row.employmentStatus.toUpperCase() as (typeof EMPLOYMENT_STATUSES)[number])) errors.push(error(row, 'employmentStatus', 'INVALID_EMPLOYMENT_STATUS', 'Employment status is not supported'));

    const employeeKey = row.employeeCode.toUpperCase();
    const emailKey = row.email.toLowerCase();
    if (employeeKey) {
      if (employeeCodes.has(employeeKey)) errors.push(error(row, 'employeeCode', 'DUPLICATE_EMPLOYEE_ID', 'Employee ID is duplicated in the workbook'));
      else employeeCodes.set(employeeKey, row.rowNumber);
    }
    if (emailKey) {
      if (emails.has(emailKey)) errors.push(error(row, 'email', 'DUPLICATE_EMAIL', 'Corporate email is duplicated in the workbook'));
      else emails.set(emailKey, row.rowNumber);
    }
  }
  return errors;
}

export function validateReferences(rows: readonly ParsedEmployeeRow[], refs: ResolvedReferences): ImportValidationError[] {
  const errors: ImportValidationError[] = [];
  const uploadedCodes = new Set(rows.map((row) => row.employeeCode.toUpperCase()));
  for (const row of rows) {
    const code = row.employeeCode.toUpperCase();
    if (!refs.departments.has(row.departmentCode.toUpperCase())) errors.push(error(row, 'department', 'UNKNOWN_DEPARTMENT', 'Department is not recognised'));
    if (!refs.locations.has(row.locationCode.toUpperCase())) errors.push(error(row, 'location', 'UNKNOWN_LOCATION', 'Location is not recognised'));
    if (!refs.jobPositions.has(row.jobPositionCode.toUpperCase())) errors.push(error(row, 'jobPosition', 'UNKNOWN_JOB_POSITION', 'Job position is not recognised'));
    if (refs.existingEmployeeCodes.has(code)) errors.push(error(row, 'employeeCode', 'EMPLOYEE_ALREADY_EXISTS', 'Employee ID already exists'));
    if (refs.existingEmails.has(row.email.toLowerCase())) errors.push(error(row, 'email', 'EMAIL_ALREADY_EXISTS', 'Corporate email already exists'));
    if (row.managerEmployeeCode) {
      const manager = row.managerEmployeeCode.toUpperCase();
      if (manager === code) errors.push(error(row, 'managerEmployeeCode', 'SELF_MANAGER', 'Employee cannot be their own manager'));
      else if (!uploadedCodes.has(manager) && !refs.existingManagers.has(manager)) errors.push(error(row, 'managerEmployeeCode', 'UNKNOWN_MANAGER', 'Manager Employee ID cannot be resolved'));
    }
  }
  if (!refs.employeeRoleId) errors.push({ row: 0, field: 'role', code: 'UNKNOWN_ROLE', message: 'Default employee portal role is not configured' });
  return errors;
}
