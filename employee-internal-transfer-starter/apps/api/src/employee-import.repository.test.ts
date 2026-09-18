import { jest } from "@jest/globals";
import type { Pool } from "pg";
import { PostgresEmployeeImportRepository } from "./features/employee-import/employee-import.repository.js";
import type {
  ParsedEmployeeRow,
  ResolvedReferences,
} from "./features/employee-import/employee-import.types.js";

const row: ParsedEmployeeRow = {
  rowNumber: 2,
  employeeCode: "EMP001",
  firstName: "A",
  lastName: "R",
  email: "a@example.com",
  managerEmployeeCode: null,
  departmentCode: "ENG",
  locationCode: "BLR",
  jobPositionCode: "ENGINEER",
  employmentStatus: "ACTIVE",
  assignedHrEmployeeCode: "HR001",
  assignedHrvpEmployeeCode: "VP001",
  portalRoles: "EMPLOYEE;MANAGER",
  portalUserId: "",
};

const refs: ResolvedReferences = {
  departments: new Map([["ENG", "d1"]]),
  locations: new Map([["BLR", "l1"]]),
  jobPositions: new Map([["ENGINEER", "j1"]]),
  existingEmployees: new Map([
    ["HR001", { id: "hr-1", employeeCode: "HR001", roles: ["HR"] }],
    ["VP001", { id: "vp-1", employeeCode: "VP001", roles: ["HRVP"] }],
  ]),
  existingEmployeeCodes: new Set(),
  existingEmails: new Set(),
  existingPortalUserIds: new Set(),
  existingHrAssignments: [],
  roleIds: new Map([["EMPLOYEE", "r1"], ["MANAGER", "r2"], ["HR", "r3"], ["HRVP", "r4"], ["CRO", "r5"]]),
};

function poolWith(query: (sql: string, params?: unknown[]) => Promise<unknown>) {
  const release = jest.fn();
  const pool = {
    connect: jest.fn<() => Promise<unknown>>().mockResolvedValue({ query, release }),
  } as unknown as Pool;
  return { pool, release };
}

describe("employee-data-import.T01/T05 PostgreSQL transaction", () => {
  it("rolls back the complete import and releases the client when a dependent write fails", async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.startsWith("INSERT INTO employees")) return { rows: [{ id: "e1" }] };
      if (sql.startsWith("INSERT INTO employee_roles")) throw new Error("role write failed");
      return { rows: [] };
    });
    const { pool, release } = poolWith(query);
    await expect(
      new PostgresEmployeeImportRepository(pool).persistImport([row], refs),
    ).rejects.toThrow("role write failed");
    expect(query).toHaveBeenCalledWith("ROLLBACK");
    expect(query).not.toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalled();
  });

  // employee-organisation-mapping.UT07 — every declared portal role is granted, not just EMPLOYEE.
  it("grants every portal role the row declares", async () => {
    const roleWrites: unknown[][] = [];
    const query = jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith("INSERT INTO employees")) return { rows: [{ id: "e1" }] };
      if (sql.startsWith("INSERT INTO employee_roles")) roleWrites.push(params ?? []);
      return { rows: [] };
    });
    const { pool } = poolWith(query);
    await new PostgresEmployeeImportRepository(pool).persistImport([row], refs);
    expect(roleWrites).toEqual([["e1", "r1"], ["e1", "r2"]]);
    expect(query).toHaveBeenCalledWith("COMMIT");
  });

  /*
   * employee-organisation-mapping.UT08 — the Assigned HR column describes a department/location
   * mapping, so it is written once per scope into department_hr_assignments and never duplicated
   * onto the employee rows.
   */
  it("writes one HR mapping per department and location, and one HRVP mapping per department", async () => {
    const assignmentWrites: Array<{ sql: string; params: unknown[] }> = [];
    const query = jest.fn(async (sql: string, params?: unknown[]) => {
      if (sql.startsWith("INSERT INTO employees")) return { rows: [{ id: `e${assignmentWrites.length}` }] };
      if (sql.includes("department_hr_assignments")) assignmentWrites.push({ sql, params: params ?? [] });
      return { rows: [] };
    });
    const { pool } = poolWith(query);
    const second: ParsedEmployeeRow = { ...row, rowNumber: 3, employeeCode: "EMP002", email: "b@example.com" };
    await new PostgresEmployeeImportRepository(pool).persistImport([row, second], refs);

    const hrWrites = assignmentWrites.filter((write) => write.sql.includes("'HR'"));
    const hrvpWrites = assignmentWrites.filter((write) => write.sql.includes("'HRVP'"));
    expect(hrWrites).toHaveLength(1);
    expect(hrWrites[0].params).toEqual(["d1", "l1", "hr-1"]);
    expect(hrvpWrites).toHaveLength(1);
    expect(hrvpWrites[0].params).toEqual(["d1", "vp-1"]);
  });

  it("writes no employee column for the assigned HR", async () => {
    const employeeInserts: string[] = [];
    const query = jest.fn(async (sql: string) => {
      if (sql.startsWith("INSERT INTO employees")) {
        employeeInserts.push(sql);
        return { rows: [{ id: "e1" }] };
      }
      return { rows: [] };
    });
    const { pool } = poolWith(query);
    await new PostgresEmployeeImportRepository(pool).persistImport([row], refs);
    expect(employeeInserts[0]).not.toMatch(/hr_employee_id|hrvp/i);
  });
});
