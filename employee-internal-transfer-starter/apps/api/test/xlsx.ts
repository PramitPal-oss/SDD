import ExcelJS from 'exceljs';
import { COLUMNS } from '../src/modules/employees/import.columns.js';

export type Cells = Partial<Record<(typeof COLUMNS)[number], string | number>>;

/** Builds an employee workbook in memory from rows keyed by column heading. */
export async function workbook(rows: Cells[]): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Employees');
  sheet.addRow([...COLUMNS]);
  for (const r of rows) sheet.addRow(COLUMNS.map((c) => r[c] ?? ''));
  return Buffer.from(await wb.xlsx.writeBuffer());
}

const base = { Department: 'Data Labs', Location: 'Bengaluru', Role: 'Software Engineer', 'Total Experience': 5, 'Employment Status': 'ACTIVE' } as const;

/** A small valid organisation: one HR Vice President, one HR, one manager, two employees (one on the Bench). */
export const goodRows = (): Cells[] => [
  { ...base, 'Employee Code': 'V1', 'First Name': 'Vera', 'Last Name': 'Vice', Email: 'v1@example.com', Department: 'Human Resources', Role: 'HR Vice President', 'HR Vice President': 'V1' },
  { ...base, 'Employee Code': 'H1', 'First Name': 'Hari', 'Last Name': 'Hr', Email: 'h1@example.com', Department: 'Human Resources', Role: 'HR Business Partner', 'Reporting Manager': 'V1', 'Assigned HR': 'V1', 'HR Vice President': 'V1' },
  { ...base, 'Employee Code': 'M1', 'First Name': 'Mina', 'Last Name': 'Manager', Email: 'm1@example.com', 'Reporting Manager': 'V1', 'Assigned HR': 'H1', 'HR Vice President': 'V1', Skills: 'Java; Project Management' },
  { ...base, 'Employee Code': 'E1', 'First Name': 'Eli', 'Last Name': 'Employee', Email: 'e1@example.com', 'Reporting Manager': 'M1', 'Assigned HR': 'H1', 'HR Vice President': 'V1', Skills: 'java; SQL', 'Portal Roles': 'CTO' },
  { ...base, 'Employee Code': 'B1', 'First Name': 'Bea', 'Last Name': 'Bench', Email: 'b1@example.com', 'Assigned HR': 'H1', 'HR Vice President': 'V1', Skills: 'Python' }
];
