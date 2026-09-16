import { validateEmployeeRows } from "./features/employee-import/employee-import.validator.js";

const validRow = {
  rowNumber: 2,
  employeeCode: "EMP001",
  firstName: "Asha",
  lastName: "Rao",
  email: "asha.rao@example.com",
  managerEmployeeCode: null,
  departmentCode: "ENG",
  locationCode: "BLR",
  jobPositionCode: "ENGINEER",
  employmentStatus: "ACTIVE",
} as const;

describe("employee-data-import.T03 row validation", () => {
  it("accepts a valid employee row", () => {
    expect(validateEmployeeRows([validRow])).toEqual([]);
  });

  it("reports required values with row and field information", () => {
    const errors = validateEmployeeRows([{ ...validRow, email: "" }]);
    expect(errors).toContainEqual(
      expect.objectContaining({
        row: 2,
        field: "email",
        code: "REQUIRED_FIELD",
      }),
    );
  });

  it("reports invalid email and employment status", () => {
    const errors = validateEmployeeRows([
      { ...validRow, email: "not-email", employmentStatus: "UNKNOWN" },
    ]);
    expect(errors.map((error) => error.code)).toEqual(
      expect.arrayContaining(["INVALID_EMAIL", "INVALID_EMPLOYMENT_STATUS"]),
    );
  });

  it("detects duplicate employee IDs and emails case-insensitively", () => {
    const errors = validateEmployeeRows([
      validRow,
      {
        ...validRow,
        rowNumber: 3,
        employeeCode: "emp001",
        email: "ASHA.RAO@example.com",
      },
    ]);
    expect(errors.map((error) => error.code)).toEqual(
      expect.arrayContaining(["DUPLICATE_EMPLOYEE_ID", "DUPLICATE_EMAIL"]),
    );
  });
});
