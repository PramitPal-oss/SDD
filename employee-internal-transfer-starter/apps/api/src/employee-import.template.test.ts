import ExcelJS from "exceljs";
import { generateEmployeeImportTemplate } from "./features/employee-import/employee-import.template.js";
import { EMPLOYEE_IMPORT_HEADERS } from "./features/employee-import/employee-import.columns.js";
import {
  validateEmployeeRows,
  validateReferences,
} from "./features/employee-import/employee-import.validator.js";
import { XlsxEmployeeFileParser } from "./features/employee-import/employee-file.parser.js";
import type { ResolvedReferences } from "./features/employee-import/employee-import.types.js";

const expectedHeaders = [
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
];

describe("employee-data-import.T10 template generator", () => {
  it("creates a data-only workbook with exact headers and fictional example values", async () => {
    const buffer = await generateEmployeeImportTemplate();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.getRow(1).values).toEqual([undefined, ...expectedHeaders]);
    expect(expectedHeaders).toEqual([...EMPLOYEE_IMPORT_HEADERS]);
    expect(sheet.getCell("A2").text).toBe("SAMPLE999");
    expect(sheet.getCell("D2").text).toBe("sample.authority@example.com");
    expect(
      sheet
        .getRow(2)
        .eachCell((cell) =>
          expect(cell.type).not.toBe(ExcelJS.ValueType.Formula),
        ),
    ).toBeUndefined();
    const references = workbook.getWorksheet("Reference Data");
    expect(references?.getColumn(1).values).toEqual(
      expect.arrayContaining(["ENG", "HR", "FIN", "RND"]),
    );
    expect(references?.getColumn(3).values).toEqual(
      expect.arrayContaining(["BLR", "KOL"]),
    );
    expect(references?.getColumn(5).values).toEqual(
      expect.arrayContaining(["SOFTWARE_ENGINEER", "MANAGER", "HR_BUSINESS_PARTNER"]),
    );
  });

  /*
   * employee-organisation-mapping.UT10 — the template the portal hands out must be a workbook the
   * portal accepts. The example rows are parsed and validated with the real parser and validator.
   */
  it("produces example rows that pass the import's own validation", async () => {
    const buffer = await generateEmployeeImportTemplate();
    const rows = await new XlsxEmployeeFileParser(100).parse(buffer);
    expect(validateEmployeeRows(rows)).toEqual([]);

    const refs: ResolvedReferences = {
      departments: new Map([["OPS", "d1"], ["HR", "d2"], ["ENG", "d3"]]),
      locations: new Map([["DEL", "l1"], ["BLR", "l2"]]),
      jobPositions: new Map([
        ["CHIEF_RESOURCING_OFFICER", "j1"],
        ["HR_VICE_PRESIDENT", "j2"],
        ["HR_BUSINESS_PARTNER", "j3"],
        ["MANAGER", "j4"],
        ["SOFTWARE_ENGINEER", "j5"],
      ]),
      existingEmployees: new Map(),
      existingEmployeeCodes: new Set(),
      existingEmails: new Set(),
      existingPortalUserIds: new Set(),
      existingHrAssignments: [],
      roleIds: new Map([
        ["EMPLOYEE", "r1"], ["MANAGER", "r2"], ["HR", "r3"], ["HRVP", "r4"], ["CRO", "r5"],
      ]),
    };
    expect(validateReferences(rows, refs)).toEqual([]);
  });

  it("documents the organisational mapping column rules", async () => {
    const buffer = await generateEmployeeImportTemplate();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    const notes = workbook.getWorksheet("Column Rules");
    expect(notes?.getColumn(1).values).toEqual(
      expect.arrayContaining(["Assigned HR Employee ID", "Portal Roles"]),
    );
  });
});
