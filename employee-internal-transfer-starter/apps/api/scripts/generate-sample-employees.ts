/**
 * Writes the sample employee workbook used in the demonstration:
 *
 *   npm run sample:employees -w apps/api
 *
 * It describes one small organisation that exercises the whole journey: an HR Vice President, three HR users who
 * each serve some departments, managers with teams, two employees on the Bench, one serving notice, and the four
 * organisation heads. Import it as the Super Administrator after `npm run demo:reset -w apps/api -- --yes`.
 */
import { mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import ExcelJS from 'exceljs';
import { COLUMNS } from '../src/modules/employees/import.columns.js';

type Person = {
  code: string; name: string; dept: string; loc: string; role: string; manager?: string; hr?: string; skills?: string;
  exp: number; status?: string; roles?: string;
};

const VP = 'E010';
const people: Person[] = [
  // Organisation heads (the CEO has no manager, so is shown on the Bench)
  { code: 'E001', name: 'Rohan Bhattacharya', dept: 'CEO Office', loc: 'Bengaluru', role: 'Executive', hr: 'E013', exp: 25, roles: 'CEO' },
  { code: 'E002', name: 'Tanvi Kulkarni', dept: 'CEO Office', loc: 'Bengaluru', role: 'Executive', manager: 'E001', hr: 'E013', exp: 22, roles: 'CTO', skills: 'AWS; Project Management' },
  { code: 'E003', name: 'Imran Qureshi', dept: 'CEO Office', loc: 'Bengaluru', role: 'Executive', manager: 'E001', hr: 'E013', exp: 21, roles: 'HEAD_OPS', skills: 'Project Management' },
  { code: 'E004', name: 'Leela Menon', dept: 'CEO Office', loc: 'Bengaluru', role: 'Executive', manager: 'E001', hr: 'E013', exp: 23, roles: 'HEAD_HR', skills: 'Communication' },
  // HR: Vice President, then three HR users (each serves some departments through the people assigned to them)
  { code: VP, name: 'Sanjana Ghosh', dept: 'Human Resources', loc: 'Bengaluru', role: 'HR Vice President', manager: 'E004', exp: 18, skills: 'Communication' },
  { code: 'E011', name: 'Ankita Dutta', dept: 'Human Resources', loc: 'Bengaluru', role: 'HR Business Partner', manager: VP, hr: VP, exp: 9, skills: 'Communication' },
  { code: 'E012', name: 'Nikhil Rao', dept: 'Human Resources', loc: 'Pune', role: 'HR Business Partner', manager: VP, hr: VP, exp: 8, skills: 'Communication' },
  { code: 'E013', name: 'Divya Menon', dept: 'Human Resources', loc: 'Kolkata', role: 'HR Business Partner', manager: VP, hr: VP, exp: 7, skills: 'Communication' },
  // Data Labs, Bengaluru — HR E011
  { code: 'E020', name: 'Aditya Saha', dept: 'Data Labs', loc: 'Bengaluru', role: 'Engineering Manager', manager: 'E002', hr: 'E011', exp: 14, skills: 'Python; SQL; Project Management' },
  { code: 'E021', name: 'Pramit Pal', dept: 'Data Labs', loc: 'Bengaluru', role: 'Software Engineer', manager: 'E020', hr: 'E011', exp: 5, skills: 'Java; SQL; Docker' },
  { code: 'E022', name: 'Ritika Sen', dept: 'Data Labs', loc: 'Bengaluru', role: 'Data Engineer', manager: 'E020', hr: 'E011', exp: 4, skills: 'Python; SQL; PostgreSQL; AWS' },
  { code: 'E023', name: 'Karan Malhotra', dept: 'Data Labs', loc: 'Bengaluru', role: 'Data Scientist', manager: 'E020', hr: 'E011', exp: 6, skills: 'Python; Machine Learning; Data Analysis' },
  { code: 'E024', name: 'Sneha Iyer', dept: 'Data Labs', loc: 'Bengaluru', role: 'Software Engineer', manager: 'E020', hr: 'E011', exp: 2, skills: 'JavaScript; React' },
  { code: 'E025', name: 'Vikram Joshi', dept: 'Data Labs', loc: 'Bengaluru', role: 'Software Engineer', manager: 'E020', hr: 'E011', exp: 7, skills: 'Java; Node.js', status: 'SERVING_NOTICE' },
  // Emerge, Bengaluru — HR E011
  { code: 'E030', name: 'Kavita Rao', dept: 'Emerge', loc: 'Bengaluru', role: 'Engineering Manager', manager: 'E002', hr: 'E011', exp: 13, skills: 'JavaScript; React; Project Management' },
  { code: 'E031', name: 'Manish Gupta', dept: 'Emerge', loc: 'Bengaluru', role: 'Software Engineer', manager: 'E030', hr: 'E011', exp: 3, skills: 'React; TypeScript; JavaScript' },
  { code: 'E032', name: 'Farah Khan', dept: 'Emerge', loc: 'Bengaluru', role: 'QA Engineer', manager: 'E030', hr: 'E011', exp: 4, skills: 'Testing; JavaScript' },
  { code: 'E033', name: 'Rahul Verma', dept: 'Emerge', loc: 'Bengaluru', role: 'Senior Engineer', manager: 'E030', hr: 'E011', exp: 8, skills: 'Node.js; TypeScript; AWS; Docker' },
  // Insurance and BFS, Pune — HR E012
  { code: 'E040', name: 'Suresh Patil', dept: 'Insurance', loc: 'Pune', role: 'Project Manager', manager: 'E003', hr: 'E012', exp: 15, skills: 'Insurance Domain; Project Management' },
  { code: 'E041', name: 'Pooja Deshmukh', dept: 'Insurance', loc: 'Pune', role: 'Business Analyst', manager: 'E040', hr: 'E012', exp: 5, skills: 'Insurance Domain; Data Analysis; SQL' },
  { code: 'E042', name: 'Amit Kulkarni', dept: 'Insurance', loc: 'Pune', role: 'Software Engineer', manager: 'E040', hr: 'E012', exp: 4, skills: 'Java; SQL; Insurance Domain' },
  { code: 'E050', name: 'Nandini Rao', dept: 'BFS', loc: 'Pune', role: 'Project Manager', manager: 'E003', hr: 'E012', exp: 16, skills: 'Banking Domain; Project Management' },
  { code: 'E051', name: 'Gaurav Singh', dept: 'BFS', loc: 'Pune', role: 'Business Analyst', manager: 'E050', hr: 'E012', exp: 6, skills: 'Banking Domain; Data Analysis; Power BI' },
  { code: 'E052', name: 'Isha Bansal', dept: 'BFS', loc: 'Pune', role: 'Software Engineer', manager: 'E050', hr: 'E012', exp: 3, skills: 'Java; Banking Domain' },
  // Retail & Diverse and Lifescience, Kolkata — HR E013
  { code: 'E060', name: 'Debashish Roy', dept: 'Retail & Diverse', loc: 'Kolkata', role: 'Project Manager', manager: 'E003', hr: 'E013', exp: 14, skills: 'Retail Domain; Project Management' },
  { code: 'E061', name: 'Moumita Das', dept: 'Retail & Diverse', loc: 'Kolkata', role: 'Business Analyst', manager: 'E060', hr: 'E013', exp: 4, skills: 'Retail Domain; Power BI; SQL' },
  { code: 'E062', name: 'Soham Chatterjee', dept: 'Retail & Diverse', loc: 'Kolkata', role: 'Software Engineer', manager: 'E060', hr: 'E013', exp: 2, skills: 'JavaScript; React; Retail Domain' },
  { code: 'E070', name: 'Anjali Bose', dept: 'Lifescience', loc: 'Kolkata', role: 'Project Manager', manager: 'E003', hr: 'E013', exp: 13, skills: 'Life Science Domain; Project Management' },
  { code: 'E071', name: 'Rajat Mukherjee', dept: 'Lifescience', loc: 'Kolkata', role: 'Data Scientist', manager: 'E070', hr: 'E013', exp: 5, skills: 'Python; Machine Learning; Life Science Domain' },
  { code: 'E072', name: 'Tanya Ghosh', dept: 'Lifescience', loc: 'Kolkata', role: 'Software Engineer', manager: 'E070', hr: 'E013', exp: 3, skills: 'Python; Life Science Domain' },
  // On the Bench: no reporting manager
  { code: 'E080', name: 'Neha Kapoor', dept: 'Emerge', loc: 'Bengaluru', role: 'Senior Engineer', hr: 'E011', exp: 6, skills: 'Java; Python; AWS; Docker' },
  { code: 'E081', name: 'Arjun Das', dept: 'Data Labs', loc: 'Bengaluru', role: 'Data Engineer', hr: 'E011', exp: 5, skills: 'Python; SQL; Machine Learning' }
];


async function main() {
  const wb = new ExcelJS.Workbook();
  const sheet = wb.addWorksheet('Employees');
  sheet.addRow([...COLUMNS]).font = { bold: true };
  for (const p of people) {
    const [firstName, ...others] = p.name.split(' ');
    const cells: Record<string, string | number> = {
      'Employee Code': p.code, 'First Name': firstName!, 'Last Name': others.join(' '),
      Email: `${firstName!.toLowerCase()}.${others.join('').toLowerCase()}@example.com`,
      Department: p.dept, Location: p.loc, Role: p.role, 'Reporting Manager': p.manager ?? '', 'Assigned HR': p.hr ?? '',
      'HR Vice President': VP, Skills: p.skills ?? '', 'Total Experience': p.exp, 'Employment Status': p.status ?? 'ACTIVE',
      'Portal User ID': `user-${p.code.toLowerCase()}`, 'Portal Roles': p.roles ?? ''
    };
    sheet.addRow(COLUMNS.map((c) => cells[c]));
  }
  COLUMNS.forEach((_, i) => { sheet.getColumn(i + 1).width = 22; });

  const out = resolve(dirname(fileURLToPath(import.meta.url)), '../../../sample-data/employee-import-sample.xlsx');
  mkdirSync(dirname(out), { recursive: true });
  await wb.xlsx.writeFile(out);
  console.log(`Wrote ${people.length} employees to ${out}`);
}

await main();
