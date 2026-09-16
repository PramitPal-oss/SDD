import ExcelJS from "exceljs";
import { XlsxEmployeeFileParser } from "./features/employee-import/employee-file.parser.js";

const headers = [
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

async function workbookBuffer(
  rows: unknown[][],
  customHeaders = headers,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet("Employees");
  sheet.addRow(customHeaders);
  rows.forEach((row) => sheet.addRow(row));
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

describe("employee-data-import.T02 workbook parser", () => {
  it("parses approved headers and employee rows", async () => {
    const buffer = await workbookBuffer([
      [
        "EMP001",
        "Asha",
        "Rao",
        "asha@example.com",
        "",
        "ENG",
        "BLR",
        "ENGINEER",
        "ACTIVE",
      ],
    ]);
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
      [
        "EMP001",
        "A",
        "R",
        "a@example.com",
        "",
        "ENG",
        "BLR",
        "ENGINEER",
        "ACTIVE",
      ],
      [
        "EMP002",
        "B",
        "R",
        "b@example.com",
        "",
        "ENG",
        "BLR",
        "ENGINEER",
        "ACTIVE",
      ],
    ]);
    await expect(
      new XlsxEmployeeFileParser(1).parse(twoRows),
    ).rejects.toMatchObject({ code: "ROW_LIMIT_EXCEEDED" });
  });
});
