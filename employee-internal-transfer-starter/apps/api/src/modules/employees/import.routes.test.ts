import { as, closeDb, resetDb } from '../../../test/helpers.js';
import { goodRows, workbook, type Cells } from '../../../test/xlsx.js';
import { q } from '../../db/pool.js';

beforeEach(resetDb);
afterAll(closeDb);

const upload = async (rows: Cells[], who = 'E900') => (await as(who)).post('/api/v1/admin/employees/import').attach('file', await workbook(rows), 'employees.xlsx');

describe('employee-data-import', () => {
  it('UT01 imports a valid file and returns the counts', async () => {
    const res = await upload(goodRows());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ imported: 5, created: 5, updated: 0, madeInactive: 0, benchCount: 2 });
    expect((await q(`SELECT count(*)::int n FROM employees WHERE employee_code <> 'E900'`))[0]!.n).toBe(5);
  });

  it('UT02 rejects the whole file and lists every problem with its row', async () => {
    const rows = goodRows();
    rows[3]!.Skills = 'Underwater Basket Weaving';
    rows[4]!.Email = 'not-an-email';
    const res = await upload(rows);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('IMPORT_VALIDATION_FAILED');
    expect(res.body.errors).toEqual(expect.arrayContaining([
      expect.objectContaining({ row: 5, field: 'Skills', code: 'UNKNOWN_SKILL' }),
      expect.objectContaining({ row: 6, field: 'Email' })
    ]));
    expect((await q(`SELECT count(*)::int n FROM employees WHERE employee_code <> 'E900'`))[0]!.n).toBe(0);
  });

  it('UT03 saves a blank reporting manager as Bench and links the others', async () => {
    await upload(goodRows());
    const b = (await q(`SELECT manager_id FROM employees WHERE employee_code='B1'`))[0]!;
    expect(b.manager_id).toBeNull();
    const e = (await q(`SELECT m.employee_code mc, h.employee_code hc FROM employees e JOIN employees m ON m.id=e.manager_id JOIN employees h ON h.id=e.hr_employee_id WHERE e.employee_code='E1'`))[0]!;
    expect(e).toMatchObject({ mc: 'M1', hc: 'H1' });
  });

  it('UT04 refuses an unknown skill with UNKNOWN_SKILL', async () => {
    const rows = goodRows(); rows[2]!.Skills = 'Telepathy';
    const res = await upload(rows);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('UNKNOWN_SKILL');
  });

  it('refuses a retired skill with SKILL_RETIRED', async () => {
    await q(`UPDATE skills SET retired = true WHERE name_key = 'java'`);
    try {
      const res = await upload(goodRows());
      expect(res.body.code).toBe('SKILL_RETIRED');
    } finally { await q(`UPDATE skills SET retired = false WHERE name_key = 'java'`); }
  });

  it('UT05 makes an employee missing from a new file inactive and ends their application', async () => {
    await upload(goodRows());
    const e1 = (await q(`SELECT id FROM employees WHERE employee_code='E1'`))[0]!.id;
    const m1 = (await q(`SELECT id FROM employees WHERE employee_code='M1'`))[0]!.id;
    const dept = (await q(`SELECT id FROM departments WHERE code='DATALABS'`))[0]!.id;
    const loc = (await q(`SELECT id FROM locations WHERE code='BENGALURU'`))[0]!.id;
    const role = (await q(`SELECT id FROM job_roles WHERE code='SENIOR_ENGINEER'`))[0]!.id;
    const p = (await q(`INSERT INTO job_postings (title, poster_id, hiring_manager_id, department_id, location_id, job_role_id, openings, closing_date, status)
                        VALUES ('x',$1,$1,$2,$3,$4,1,'2999-01-01','OPEN') RETURNING id`, [m1, dept, loc, role]))[0]!.id;
    await q(`INSERT INTO applications (posting_id, employee_id, status, match_percent, experience_met, relocation) VALUES ($1,$2,'APPLIED',50,true,false)`, [p, e1]);
    const res = await upload(goodRows().filter((r) => r['Employee Code'] !== 'E1'));
    expect(res.status).toBe(200);
    expect(res.body.madeInactive).toBe(1);
    expect((await q(`SELECT employment_status s FROM employees WHERE employee_code='E1'`))[0]!.s).toBe('INACTIVE');
    expect((await q(`SELECT status FROM applications`))[0]!.status).toBe('EMPLOYEE_LEFT');
  });

  it('UT06 creates no duplicates when the same file is imported twice', async () => {
    await upload(goodRows());
    const again = await upload(goodRows());
    expect(again.body).toMatchObject({ created: 0, updated: 5, madeInactive: 0 });
    expect((await q(`SELECT count(*)::int n FROM employees WHERE employee_code <> 'E900'`))[0]!.n).toBe(5);
  });

  it('UT07 always keeps the Super Administrator', async () => {
    await upload(goodRows());
    const admin = (await q(`SELECT employment_status s FROM employees WHERE employee_code='E900'`))[0]!;
    expect(admin.s).toBe('ACTIVE');
    expect((await (await as('E900')).get('/api/v1/me')).status).toBe(200);
  });

  it('UT08 refuses anyone but the Super Administrator', async () => {
    await upload(goodRows());
    const res = await upload(goodRows(), 'H1');
    expect(res.status).toBe(403);
  });

  it('UT09 refuses a reporting manager who is not in the file', async () => {
    const rows = goodRows(); rows[3]!['Reporting Manager'] = 'GHOST';
    const res = await upload(rows);
    expect(res.status).toBe(422);
    expect(res.body.errors[0]).toMatchObject({ row: 5, field: 'Reporting Manager', code: 'UNKNOWN_EMPLOYEE' });
  });

  it('refuses two different HR users for the same department and location', async () => {
    const rows = goodRows();
    rows.push({ ...rows[3]!, 'Employee Code': 'H2', 'First Name': 'Hana', Email: 'h2@example.com', Department: 'Human Resources', Role: 'HR Business Partner', 'Reporting Manager': 'V1', 'Assigned HR': 'V1' });
    rows.push({ ...rows[3]!, 'Employee Code': 'E2', Email: 'e2@example.com', 'Assigned HR': 'H2', Skills: '', 'Portal Roles': '' });
    const res = await upload(rows);
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('HR_ASSIGNMENT_CONFLICT');
  });

  it('derives who serves which department and sets portal roles', async () => {
    await upload(goodRows());
    const served = await q(`SELECT d.code FROM hr_assignments h JOIN departments d ON d.id=h.department_id JOIN employees e ON e.id=h.hr_employee_id WHERE e.employee_code='H1'`);
    expect(served.map((r) => r.code)).toEqual(['DATALABS']);
    const me = await (await as('E1')).get('/api/v1/me');
    expect(me.body.capabilities).toContain('CTO');
    expect((await (await as('H1')).get('/api/v1/me')).body.capabilities).toContain('HR');
  });

  it('requires a file and a real workbook, and serves a template built from the master list', async () => {
    const c = await as('E900');
    expect((await c.post('/api/v1/admin/employees/import')).status).toBe(400);
    expect((await c.post('/api/v1/admin/employees/import').attach('file', Buffer.from('nope'), 'x.xlsx')).status).toBe(400);
    const t = await c.get('/api/v1/admin/employees/import-template');
    expect(t.status).toBe(200);
    expect(t.headers['content-type']).toMatch(/spreadsheetml/);
  });
});
