import ExcelJS from 'exceljs';
import { AppError } from '../../lib/errors.js';
import { COLUMNS, type Column, type RawRow } from './import.columns.js';

function cellText(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') {
    if ('result' in value && value.result !== undefined) return cellText(value.result as ExcelJS.CellValue);
    if ('richText' in value) return value.richText.map((part) => part.text).join('').trim();
    if ('text' in value) return String(value.text).trim();
    if (value instanceof Date) return value.toISOString().slice(0, 10);
    return '';
  }
  return String(value).trim();
}

/** Reads the first sheet of the workbook into rows keyed by column heading. It applies no business rules. */
export async function parseWorkbook(buffer: Buffer, maxRows: number): Promise<RawRow[]> {
  const workbook = new ExcelJS.Workbook();
  try {
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  } catch {
    throw new AppError(400, 'VALIDATION_ERROR', 'The file is not a valid .xlsx workbook.', [{ field: 'file', message: 'Upload an Excel .xlsx file.' }]);
  }
  const sheet = workbook.getWorksheet('Employees') ?? workbook.worksheets[0];
  if (!sheet) throw new AppError(400, 'VALIDATION_ERROR', 'The workbook has no sheets.', [{ field: 'file', message: 'The workbook is empty.' }]);

  const headers = new Map<string, number>();
  sheet.getRow(1).eachCell((cell, col) => headers.set(cellText(cell.value).toLowerCase(), col));
  const missing = COLUMNS.filter((c) => !headers.has(c.toLowerCase()));
  if (missing.length) {
    throw new AppError(422, 'IMPORT_VALIDATION_FAILED', 'The workbook headings are not as expected.',
      missing.map((c) => ({ row: 1, field: c, code: 'MISSING_COLUMN', message: `Column "${c}" is missing.` })));
  }

  const rows: RawRow[] = [];
  for (let r = 2; r <= sheet.rowCount; r++) {
    const cells = {} as Record<Column, string>;
    let any = false;
    for (const c of COLUMNS) {
      cells[c] = cellText(sheet.getRow(r).getCell(headers.get(c.toLowerCase())!).value);
      if (cells[c]) any = true;
    }
    if (!any) continue;
    rows.push({ rowNumber: r, cells });
    if (rows.length > maxRows) throw new AppError(422, 'IMPORT_VALIDATION_FAILED', `The file has more than ${maxRows} rows.`, [{ row: 0, field: 'file', code: 'TOO_MANY_ROWS', message: `At most ${maxRows} employees per file.` }]);
  }
  if (!rows.length) throw new AppError(422, 'IMPORT_VALIDATION_FAILED', 'The workbook has no employees.', [{ row: 2, field: 'file', code: 'EMPTY', message: 'Add at least one employee.' }]);
  return rows;
}
