import {
  validateEmployeeRows,
  validateReferences,
} from "./features/employee-import/employee-import.validator.js";
import type {
  ParsedEmployeeRow,
  ResolvedReferences,
} from "./features/employee-import/employee-import.types.js";

const validRow: ParsedEmployeeRow = {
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
  assignedHrEmployeeCode: "HR001",
  assignedHrvpEmployeeCode: null,
  portalRoles: "",
  portalUserId: "",
};

function references(overrides: Partial<ResolvedReferences> = {}): ResolvedReferences {
  return {
    departments: new Map([["ENG", "d1"], ["HR", "d2"]]),
    locations: new Map([["BLR", "l1"], ["KOL", "l2"]]),
    jobPositions: new Map([["ENGINEER", "j1"], ["HR_BUSINESS_PARTNER", "j2"]]),
    existingEmployees: new Map([
      ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["EMPLOYEE", "HR"] }],
    ]),
    existingEmployeeCodes: new Set(),
    existingEmails: new Set(),
    existingPortalUserIds: new Set(),
    existingHrAssignments: [],
    roleIds: new Map([["EMPLOYEE", "r1"], ["MANAGER", "r2"], ["HR", "r3"], ["HRVP", "r4"], ["CRO", "r5"]]),
    ...overrides,
  };
}

const codes = (errors: Array<{ code: string }>) => errors.map((error) => error.code);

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
    expect(codes(errors)).toEqual(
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
    expect(codes(errors)).toEqual(
      expect.arrayContaining(["DUPLICATE_EMPLOYEE_ID", "DUPLICATE_EMAIL"]),
    );
  });

  // employee-organisation-mapping.UT02 — every employee carries an Assigned HR.
  it("requires an Assigned HR Employee ID", () => {
    const errors = validateEmployeeRows([{ ...validRow, assignedHrEmployeeCode: "" }]);
    expect(errors).toContainEqual(
      expect.objectContaining({ field: "assignedHrEmployeeCode", code: "REQUIRED_FIELD" }),
    );
  });

  // employee-organisation-mapping.UT03 — an HR user is themselves mapped into the organisation.
  it("requires an HR or HRVP user to have a reporting manager", () => {
    const errors = validateEmployeeRows([
      { ...validRow, portalRoles: "EMPLOYEE;HR", managerEmployeeCode: null },
    ]);
    expect(codes(errors)).toContain("HR_USER_REQUIRES_MANAGER");

    expect(
      codes(validateEmployeeRows([
        { ...validRow, portalRoles: "EMPLOYEE;HR", managerEmployeeCode: "VP001" },
      ])),
    ).not.toContain("HR_USER_REQUIRES_MANAGER");
  });

  it("refuses to grant a portal role the import may not grant", () => {
    expect(codes(validateEmployeeRows([{ ...validRow, portalRoles: "SUPER_ADMIN" }])))
      .toContain("ROLE_NOT_IMPORTABLE");
    expect(codes(validateEmployeeRows([{ ...validRow, portalRoles: "EMPLOYEE;CRO" }])))
      .not.toContain("ROLE_NOT_IMPORTABLE");
  });
});

describe("employee-data-import.T04 organisational reference validation", () => {
  it("accepts a relationally consistent workbook", () => {
    expect(validateReferences([validRow], references())).toEqual([]);
  });

  it("reports unknown organisational references", () => {
    const errors = validateReferences(
      [{ ...validRow, departmentCode: "NOPE", locationCode: "NOWHERE", jobPositionCode: "NONE" }],
      references(),
    );
    expect(codes(errors)).toEqual(
      expect.arrayContaining(["UNKNOWN_DEPARTMENT", "UNKNOWN_LOCATION", "UNKNOWN_JOB_POSITION"]),
    );
  });

  it("reports a manager that cannot be resolved and refuses a self-managing employee", () => {
    expect(codes(validateReferences([{ ...validRow, managerEmployeeCode: "GHOST" }], references())))
      .toContain("UNKNOWN_MANAGER");
    expect(codes(validateReferences([{ ...validRow, managerEmployeeCode: "EMP001" }], references())))
      .toContain("SELF_MANAGER");
  });

  // employee-organisation-mapping.UT04 — a referenced HR must exist and actually be HR.
  it("reports an Assigned HR that cannot be resolved or does not hold an HR role", () => {
    expect(codes(validateReferences([{ ...validRow, assignedHrEmployeeCode: "GHOST" }], references())))
      .toContain("UNKNOWN_HR");

    const plainEmployee = references({
      existingEmployees: new Map([
        ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["EMPLOYEE"] }],
      ]),
    });
    expect(codes(validateReferences([validRow], plainEmployee))).toContain("HR_ROLE_REQUIRED");
  });

  it("resolves an Assigned HR declared elsewhere in the same workbook", () => {
    const hrRow: ParsedEmployeeRow = {
      ...validRow,
      rowNumber: 3,
      employeeCode: "HR900",
      email: "hr900@example.com",
      managerEmployeeCode: "HR001",
      portalRoles: "EMPLOYEE;HR",
      assignedHrEmployeeCode: "HR900",
      departmentCode: "HR",
      locationCode: "BLR",
      jobPositionCode: "HR_BUSINESS_PARTNER",
    };
    const employeeRow = { ...validRow, assignedHrEmployeeCode: "HR900" };
    // HR001 exists in PostgreSQL and is only referenced as the HR user's own reporting manager.
    expect(validateReferences([employeeRow, hrRow], references())).toEqual([]);
  });

  it("reports an Assigned HRVP that does not hold the HRVP role", () => {
    expect(
      codes(validateReferences([{ ...validRow, assignedHrvpEmployeeCode: "HR001" }], references())),
    ).toContain("HRVP_ROLE_REQUIRED");
  });

  // employee-organisation-mapping.UT05 — the workbook describes one HR per department and location.
  it("refuses two different Assigned HR users for the same department and location", () => {
    const second: ParsedEmployeeRow = {
      ...validRow,
      rowNumber: 3,
      employeeCode: "EMP002",
      email: "emp002@example.com",
      assignedHrEmployeeCode: "HR002",
    };
    const refs = references({
      existingEmployees: new Map([
        ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
        ["HR002", { id: "hr-2", employeeCode: "HR002", roles: ["HR"] }],
      ]),
    });
    expect(codes(validateReferences([validRow, second], refs))).toContain("CONFLICTING_HR_ASSIGNMENT");
  });

  it("allows a different Assigned HR for the same department in another location", () => {
    const otherLocation: ParsedEmployeeRow = {
      ...validRow,
      rowNumber: 3,
      employeeCode: "EMP002",
      email: "emp002@example.com",
      locationCode: "KOL",
      assignedHrEmployeeCode: "HR002",
    };
    const refs = references({
      existingEmployees: new Map([
        ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
        ["HR002", { id: "hr-2", employeeCode: "HR002", roles: ["HR"] }],
      ]),
    });
    expect(codes(validateReferences([validRow, otherLocation], refs)))
      .not.toContain("CONFLICTING_HR_ASSIGNMENT");
  });

  it("refuses a workbook that contradicts a stored department and location HR mapping", () => {
    const refs = references({
      existingEmployees: new Map([
        ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
      ]),
      existingHrAssignments: [
        { departmentCode: "ENG", locationCode: "BLR", assignmentType: "HR", employeeCode: "HR009" },
      ],
    });
    expect(codes(validateReferences([validRow], refs))).toContain("HR_ASSIGNMENT_CONFLICT");
  });

  it("refuses two different Assigned HRVP users for the same department", () => {
    const refs = references({
      existingEmployees: new Map([
        ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
        ["VP001", { id: "vp-1", employeeCode: "VP001", roles: ["HRVP"] }],
        ["VP002", { id: "vp-2", employeeCode: "VP002", roles: ["HRVP"] }],
      ]),
    });
    const rows = [
      { ...validRow, assignedHrvpEmployeeCode: "VP001" },
      { ...validRow, rowNumber: 3, employeeCode: "EMP002", email: "e2@example.com", assignedHrvpEmployeeCode: "VP002" },
    ];
    expect(codes(validateReferences(rows, refs))).toContain("CONFLICTING_HRVP_ASSIGNMENT");
  });

  // employee-organisation-mapping.UT06 — a reporting line that loops is refused.
  it("refuses a circular reporting line inside the workbook", () => {
    const a: ParsedEmployeeRow = { ...validRow, employeeCode: "A", email: "a@example.com", managerEmployeeCode: "B" };
    const b: ParsedEmployeeRow = { ...validRow, rowNumber: 3, employeeCode: "B", email: "b@example.com", managerEmployeeCode: "A" };
    expect(codes(validateReferences([a, b], references()))).toContain("CIRCULAR_MANAGEMENT");
  });

  it("reports an identity that already exists in the portal", () => {
    const refs = references({
      existingEmployeeCodes: new Set(["EMP001"]),
      existingEmails: new Set(["asha.rao@example.com"]),
    });
    expect(codes(validateReferences([validRow], refs))).toEqual(
      expect.arrayContaining(["EMPLOYEE_ALREADY_EXISTS", "EMAIL_ALREADY_EXISTS"]),
    );
  });
});
