import ExcelJS from 'exceljs';
import { q } from '../../db/pool.js';
import { COLUMNS } from './import.columns.js';

/** The template is built from the live master list and reference data, so a valid file is easy to prepare. */
export async function buildTemplate(): Promise<Buffer> {
  const [skills, departments, locations, roles] = await Promise.all([
    q('SELECT name FROM skills WHERE NOT retired ORDER BY name_key'),
    q('SELECT name FROM departments ORDER BY name'),
    q('SELECT name FROM locations ORDER BY name'),
    q('SELECT name FROM job_roles ORDER BY name')
  ]);
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Employees');
  sheet.addRow([...COLUMNS]).font = { bold: true };
  sheet.addRow(['E100', 'Asha', 'Rao', 'asha.rao@example.com', 'Data Labs', 'Bengaluru', 'Software Engineer', 'E050', 'E010', 'E001',
    'Java; SQL', 4.5, 'ACTIVE', 'user-e100', '']);
  COLUMNS.forEach((_, i) => { sheet.getColumn(i + 1).width = 22; });

  const ref = wb.addWorksheet('Reference');
  ref.addRow(['Department', 'Location', 'Role', 'Skill (use names exactly; separate several with ;)']).font = { bold: true };
  const longest = Math.max(skills.length, departments.length, locations.length, roles.length);
  for (let i = 0; i < longest; i++) ref.addRow([departments[i]?.name ?? '', locations[i]?.name ?? '', roles[i]?.name ?? '', skills[i]?.name ?? '']);
  ref.columns.forEach((c) => { c.width = 30; });

  const list = (col: string, count: number) => ({ type: 'list' as const, allowBlank: true, formulae: [`Reference!$${col}$2:$${col}$${Math.max(count + 1, 2)}`] });
  for (let r = 2; r <= 1000; r++) {
    sheet.getCell(`E${r}`).dataValidation = list('A', departments.length);
    sheet.getCell(`F${r}`).dataValidation = list('B', locations.length);
    sheet.getCell(`G${r}`).dataValidation = list('C', roles.length);
    sheet.getCell(`M${r}`).dataValidation = { type: 'list', allowBlank: true, formulae: ['"ACTIVE,SERVING_NOTICE,INACTIVE"'] };
  }
  return Buffer.from(await wb.xlsx.writeBuffer());
}
