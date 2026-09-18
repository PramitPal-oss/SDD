import type { ParsedEmployeeRow } from "./employee-import.types.js";

/**
 * The canonical employee import columns.
 *
 * One definition serves the parser, the validator and the downloadable template, so a workbook the
 * portal hands out can never disagree with the workbook the portal accepts.
 *
 * The final four columns were added by the organisational-mapping revision: an imported employee
 * must carry enough information to establish Employee -> Location -> Department -> Role ->
 * Reporting Manager -> Assigned HR / HRVP, the portal roles that decide which approval route that
 * employee's own transfer follows, and the portal user identifier BRD §11.1 requires as employee
 * master data.
 *
 * `Portal User ID` may be left blank, in which case it is derived from the corporate email. Without
 * it an imported employee holds roles but has no portal identity, so they can never sign in and the
 * import produces employees nobody can act as.
 */
export const EMPLOYEE_IMPORT_HEADERS = [
  "Employee ID",
  "First Name",
  "Last Name",
  "Email",
  "Manager Employee ID",
  "Department / Business Unit",
  "Location",
  "Role / Job Position",
  "Employment Status",
  "Assigned HR Employee ID",
  "Assigned HRVP Employee ID",
  "Portal Roles",
  "Portal User ID",
] as const;

export const EMPLOYEE_IMPORT_FIELD_BY_HEADER: Record<
  (typeof EMPLOYEE_IMPORT_HEADERS)[number],
  keyof Omit<ParsedEmployeeRow, "rowNumber">
> = {
  "Employee ID": "employeeCode",
  "First Name": "firstName",
  "Last Name": "lastName",
  Email: "email",
  "Manager Employee ID": "managerEmployeeCode",
  "Department / Business Unit": "departmentCode",
  Location: "locationCode",
  "Role / Job Position": "jobPositionCode",
  "Employment Status": "employmentStatus",
  "Assigned HR Employee ID": "assignedHrEmployeeCode",
  "Assigned HRVP Employee ID": "assignedHrvpEmployeeCode",
  "Portal Roles": "portalRoles",
  "Portal User ID": "portalUserId",
};
