import { jest } from "@jest/globals";
import type { Pool } from "pg";
import { PostgresEmployeeImportRepository } from "./features/employee-import/employee-import.repository.js";
import type {
  ParsedEmployeeRow,
  ResolvedReferences,
} from "./features/employee-import/employee-import.types.js";

describe("employee-data-import.T01/T05 PostgreSQL transaction", () => {
  it("rolls back the complete import and releases the client when a dependent write fails", async () => {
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
    };
    const refs: ResolvedReferences = {
      departments: new Map([["ENG", "d1"]]),
      locations: new Map([["BLR", "l1"]]),
      jobPositions: new Map([["ENGINEER", "j1"]]),
      existingManagers: new Map(),
      existingEmployeeCodes: new Set(),
      existingEmails: new Set(),
      employeeRoleId: "r1",
    };
    const query = jest.fn(async (sql: string) => {
      if (sql.startsWith("INSERT INTO employees"))
        return { rows: [{ id: "e1" }] };
      if (sql.startsWith("INSERT INTO employee_roles"))
        throw new Error("role write failed");
      return { rows: [] };
    });
    const release = jest.fn();
    const pool = {
      connect: jest
        .fn<() => Promise<unknown>>()
        .mockResolvedValue({ query, release }),
    } as unknown as Pool;
    await expect(
      new PostgresEmployeeImportRepository(pool).persistImport([row], refs),
    ).rejects.toThrow("role write failed");
    expect(query).toHaveBeenCalledWith("ROLLBACK");
    expect(query).not.toHaveBeenCalledWith("COMMIT");
    expect(release).toHaveBeenCalled();
  });
});
