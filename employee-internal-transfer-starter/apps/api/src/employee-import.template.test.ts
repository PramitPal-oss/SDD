import ExcelJS from "exceljs";
import { generateEmployeeImportTemplate } from "./features/employee-import/employee-import.template.js";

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
];

describe("employee-data-import.T10 template generator", () => {
  it("creates a data-only workbook with exact headers and fictional example values", async () => {
    const buffer = await generateEmployeeImportTemplate();
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    const sheet = workbook.worksheets[0];
    expect(sheet.getRow(1).values).toEqual([undefined, ...expectedHeaders]);
    expect(sheet.getCell("A2").text).toBe("SAMPLE001");
    expect(sheet.getCell("D2").text).toBe("sample.employee@example.com");
    expect(
      sheet
        .getRow(2)
        .eachCell((cell) =>
          expect(cell.type).not.toBe(ExcelJS.ValueType.Formula),
        ),
    ).toBeUndefined();
    const references = workbook.getWorksheet("Reference Data");
    expect(references?.getColumn(1).values).toEqual(
      expect.arrayContaining(["ENG", "HR", "FIN"]),
    );
    expect(references?.getColumn(3).values).toEqual(
      expect.arrayContaining(["BLR", "KOL"]),
    );
    expect(references?.getColumn(5).values).toEqual(
      expect.arrayContaining(["SOFTWARE_ENGINEER", "MANAGER"]),
    );
  });
});
