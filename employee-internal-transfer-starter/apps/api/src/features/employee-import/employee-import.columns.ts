import type { ParsedEmployeeRow } from "./employee-import.types.js";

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
};
