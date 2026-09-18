import { EmployeeImportError } from "./features/employee-import/employee-import.errors.js";
import { jest } from "@jest/globals";
import { EmployeeImportService } from "./features/employee-import/employee-import.service.js";
import type {
  EmployeeFileParser,
  EmployeeImportDependencies,
  EmployeeImportRepository,
  ParsedEmployeeRow,
  ResolvedReferences,
} from "./features/employee-import/employee-import.types.js";

const row: ParsedEmployeeRow = {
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

const resolved: ResolvedReferences = {
  departments: new Map([["ENG", "d1"]]),
  locations: new Map([["BLR", "l1"]]),
  jobPositions: new Map([["ENGINEER", "j1"]]),
  existingEmployees: new Map([
    ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
    ["MGR001", { id: "mgr-1", employeeCode: "MGR001", roles: ["MANAGER"] }],
  ]),
  existingEmployeeCodes: new Set(),
  existingEmails: new Set(),
  existingPortalUserIds: new Set(),
  existingHrAssignments: [],
  roleIds: new Map([["EMPLOYEE", "r1"], ["MANAGER", "r2"], ["HR", "r3"], ["HRVP", "r4"], ["CRO", "r5"]]),
};

function dependencies(
  overrides: Partial<EmployeeImportDependencies> = {},
): EmployeeImportDependencies {
  return {
    parser: {
      parse: jest.fn<EmployeeFileParser["parse"]>().mockResolvedValue([row]),
    },
    repository: {
      resolveReferences: jest
        .fn<EmployeeImportRepository["resolveReferences"]>()
        .mockResolvedValue(resolved),
      persistImport: jest
        .fn<EmployeeImportRepository["persistImport"]>()
        .mockResolvedValue(1),
    },
    audit: { record: jest.fn<EmployeeImportDependencies["audit"]["record"]>() },
    ...overrides,
  };
}

describe("employee-data-import.T04-T08 service", () => {
  it("validates references before atomically persisting all rows", async () => {
    const deps = dependencies();
    const result = await new EmployeeImportService(deps).import(
      Buffer.from("xlsx"),
      "admin-1",
    );
    expect(result).toEqual({ totalRows: 1, importedRows: 1, failedRows: 0 });
    expect(deps.repository.persistImport).toHaveBeenCalledTimes(1);
  });

  it("rejects unknown references without persistence", async () => {
    const deps = dependencies();
    (
      deps.repository.resolveReferences as jest.MockedFunction<
        EmployeeImportRepository["resolveReferences"]
      >
    ).mockResolvedValue({
      ...resolved,
      departments: new Map(),
      locations: new Map(),
      jobPositions: new Map(),
    });
    await expect(
      new EmployeeImportService(deps).import(Buffer.from("xlsx"), "admin-1"),
    ).rejects.toMatchObject({
      status: 422,
      errors: expect.arrayContaining([
        expect.objectContaining({ code: "UNKNOWN_DEPARTMENT" }),
      ]),
    });
    expect(deps.repository.persistImport).not.toHaveBeenCalled();
    expect(deps.audit.record).toHaveBeenLastCalledWith(
      expect.objectContaining({ totalRows: 1, failedRows: 1 }),
    );
  });

  // employee-organisation-mapping.UT09 — an unresolvable HR reference stops the whole upload.
  it("rejects an unresolvable Assigned HR without persistence", async () => {
    const deps = dependencies();
    (
      deps.repository.resolveReferences as jest.MockedFunction<
        EmployeeImportRepository["resolveReferences"]
      >
    ).mockResolvedValue({ ...resolved, existingEmployees: new Map() });
    await expect(
      new EmployeeImportService(deps).import(Buffer.from("xlsx"), "admin-1"),
    ).rejects.toMatchObject({
      status: 422,
      errors: expect.arrayContaining([expect.objectContaining({ code: "UNKNOWN_HR" })]),
    });
    expect(deps.repository.persistImport).not.toHaveBeenCalled();
  });

  it("resolves a manager from the same workbook regardless of row order", async () => {
    const manager = {
      ...row,
      employeeCode: "MGR001",
      email: "manager@example.com",
    };
    const report = {
      ...row,
      employeeCode: "EMP002",
      email: "report@example.com",
      managerEmployeeCode: "MGR001",
    };
    const deps = dependencies();
    (
      deps.parser.parse as jest.MockedFunction<EmployeeFileParser["parse"]>
    ).mockResolvedValue([report, manager]);
    (
      deps.repository.persistImport as jest.MockedFunction<
        EmployeeImportRepository["persistImport"]
      >
    ).mockResolvedValue(2);
    await expect(
      new EmployeeImportService(deps).import(Buffer.from("xlsx"), "admin-1"),
    ).resolves.toMatchObject({ importedRows: 2 });
  });

  it("returns a safe error when persistence fails and records no PII in audit events", async () => {
    const deps = dependencies();
    (
      deps.repository.persistImport as jest.MockedFunction<
        EmployeeImportRepository["persistImport"]
      >
    ).mockRejectedValue(new Error(`database failed for ${row.email}`));
    await expect(
      new EmployeeImportService(deps).import(Buffer.from("xlsx"), "admin-1"),
    ).rejects.toEqual(expect.any(EmployeeImportError));
    const serializedEvents = JSON.stringify(
      (
        deps.audit.record as jest.MockedFunction<
          EmployeeImportDependencies["audit"]["record"]
        >
      ).mock.calls,
    );
    expect(serializedEvents).not.toContain(row.email);
  });
});
