import ExcelJS from "exceljs";
import { XlsxEmployeeFileParser } from "./features/employee-import/employee-file.parser.js";
import { EMPLOYEE_IMPORT_HEADERS } from "./features/employee-import/employee-import.columns.js";

const headers = [...EMPLOYEE_IMPORT_HEADERS];

//  ID       First  Last  Email              Manager Dept   Loc    Position     Status    HR        HRVP  Roles
const row = (code: string, email: string, overrides: Partial<Record<number, string>> = {}) => {
  const values = [code, "Asha", "Rao", email, "", "ENG", "BLR", "ENGINEER", "ACTIVE", "HR001", "", "", ""];
  for (const [index, value] of Object.entries(overrides)) values[Number(index)] = value;
  return values;
};

async function workbookBuffer(
  rows: unknown[][],
  customHeaders = headers,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Employees");
  sheet.addRow(customHeaders);
  rows.forEach((entry) => sheet.addRow(entry));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("employee-data-import.T02 workbook parser", () => {
  it("parses approved headers and employee rows", async () => {
    const buffer = await workbookBuffer([row("EMP001", "asha@example.com")]);
    await expect(
      new XlsxEmployeeFileParser(10).parse(buffer),
    ).resolves.toContainEqual(
      expect.objectContaining({
        rowNumber: 2,
        employeeCode: "EMP001",
        managerEmployeeCode: null,
      }),
    );
  });

  // employee-organisation-mapping.UT01 — the organisational columns reach the domain.
  it("parses the organisational mapping columns", async () => {
    const buffer = await workbookBuffer([
      row("EMP001", "asha@example.com", { 4: "MGR001", 9: "HR001", 10: "VP001", 11: "EMPLOYEE;MANAGER" }),
    ]);
    await expect(
      new XlsxEmployeeFileParser(10).parse(buffer),
    ).resolves.toContainEqual(
      expect.objectContaining({
        managerEmployeeCode: "MGR001",
        assignedHrEmployeeCode: "HR001",
        assignedHrvpEmployeeCode: "VP001",
        portalRoles: "EMPLOYEE;MANAGER",
      }),
    );
  });

  it("treats a blank HRVP cell as no mapped HR Vice President", async () => {
    const [parsed] = await new XlsxEmployeeFileParser(10).parse(
      await workbookBuffer([row("EMP001", "asha@example.com")]),
    );
    expect(parsed.assignedHrvpEmployeeCode).toBeNull();
  });

  it("rejects a workbook missing an organisational mapping column", async () => {
    await expect(
      new XlsxEmployeeFileParser(10).parse(
        await workbookBuffer([], headers.filter((header) => header !== "Assigned HR Employee ID")),
      ),
    ).rejects.toMatchObject({ code: "MISSING_HEADERS" });
  });

  it("rejects missing mandatory headers, empty data, corrupt content, and row-limit violations", async () => {
    await expect(
      new XlsxEmployeeFileParser(10).parse(
        await workbookBuffer([], headers.slice(1)),
      ),
    ).rejects.toMatchObject({ code: "MISSING_HEADERS" });
    await expect(
      new XlsxEmployeeFileParser(10).parse(await workbookBuffer([])),
    ).rejects.toMatchObject({ code: "EMPTY_WORKBOOK" });
    await expect(
      new XlsxEmployeeFileParser(10).parse(Buffer.from("not-an-xlsx")),
    ).rejects.toMatchObject({ code: "UNREADABLE_WORKBOOK" });
    const twoRows = await workbookBuffer([
      row("EMP001", "a@example.com"),
      row("EMP002", "b@example.com"),
    ]);
    await expect(
      new XlsxEmployeeFileParser(1).parse(twoRows),
    ).rejects.toMatchObject({ code: "ROW_LIMIT_EXCEEDED" });
  });
});
