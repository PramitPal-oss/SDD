import ExcelJS from "exceljs";
import { EmployeeImportError } from "./employee-import.errors.js";
import type { ParsedEmployeeRow } from "./employee-import.types.js";
import {
  EMPLOYEE_IMPORT_FIELD_BY_HEADER,
  EMPLOYEE_IMPORT_HEADERS,
} from "./employee-import.columns.js";

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") {
    if ("text" in value) return String(value.text).trim();
    if ("result" in value) return String(value.result ?? "").trim();
  }
  return String(value).trim();
}

export class XlsxEmployeeFileParser {
  constructor(private readonly maxRows: number) {}

  async parse(buffer: Buffer): Promise<ParsedEmployeeRow[]> {
    const workbook = new ExcelJS.Workbook();
    try {
      await workbook.xlsx.load(buffer as unknown as ExcelJS.Buffer);
    } catch {
      throw new EmployeeImportError(
        400,
        "UNREADABLE_WORKBOOK",
        "The workbook could not be read.",
      );
    }
    const sheet = workbook.worksheets[0];
    if (!sheet)
      throw new EmployeeImportError(
        400,
        "EMPTY_WORKBOOK",
        "The workbook does not contain a worksheet.",
      );
    const headers = new Map<string, number>();
    sheet
      .getRow(1)
      .eachCell((cell, column) => headers.set(cellText(cell.value), column));
    const missing = EMPLOYEE_IMPORT_HEADERS.filter(
      (header) => !headers.has(header),
    );
    if (missing.length) {
      throw new EmployeeImportError(
        400,
        "MISSING_HEADERS",
        `Missing required columns: ${missing.join(", ")}`,
      );
    }
    const rows: ParsedEmployeeRow[] = [];
    for (let rowNumber = 2; rowNumber <= sheet.actualRowCount; rowNumber += 1) {
      const source = sheet.getRow(rowNumber);
      const values = {} as Record<
        keyof Omit<ParsedEmployeeRow, "rowNumber">,
        string
      >;
      for (const header of EMPLOYEE_IMPORT_HEADERS)
        values[EMPLOYEE_IMPORT_FIELD_BY_HEADER[header]] = cellText(
          source.getCell(headers.get(header)!).value,
        );
      if (Object.values(values).every((value) => !value)) continue;
      rows.push({
        ...values,
        rowNumber,
        // A blank manager is a legitimate top-level employee; a blank HRVP means the department has
        // no HR Vice President mapped. A blank Assigned HR is an error, caught by the validator.
        managerEmployeeCode: values.managerEmployeeCode || null,
        assignedHrvpEmployeeCode: values.assignedHrvpEmployeeCode || null,
      });
    }
    if (!rows.length)
      throw new EmployeeImportError(
        400,
        "EMPTY_WORKBOOK",
        "The workbook does not contain employee rows.",
      );
    if (rows.length > this.maxRows)
      throw new EmployeeImportError(
        400,
        "ROW_LIMIT_EXCEEDED",
        `The workbook exceeds the configured limit of ${this.maxRows} rows.`,
        [],
        rows.length,
      );
    return rows;
  }
}
