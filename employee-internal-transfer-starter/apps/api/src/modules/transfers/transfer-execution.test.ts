import { humanDate } from '../applications/applications.queries.js';
import { as, closeDb, daysFromNow, mkEmployee, openPosting, resetDb, seedOrg, sent, serves, shortlist } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';
import { processDueTransfers } from './transfers.service.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const at = (days: number) => `${daysFromNow(days)}T10:00:00Z`;

/** Takes an employee through the whole journey to Selected, joining after `releaseInDays`. */
async function selected(who = 'E1', releaseInDays = 10, posting?: string) {
  const id = posting ?? await openPosting('M2', { department: 'Emerge' });
  const app = (await (await as(who)).post(`/api/v1/job-openings/${id}/applications`).send()).body.applicationId as string;
  if (who !== 'B1') {
    const mgr = ['H1', 'M1'].includes(who) ? 'V1' : 'M1';
    await (await as(mgr)).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(releaseInDays) });
  }
  const hrUser = who === 'H1' ? 'V1' : 'H1';
  await shortlist(app);
  const r = await (await as(hrUser)).post(`/api/v1/applications/${app}/interview-rounds`).send({ name: 'Final', scheduledAt: at(2), mode: 'ONLINE', interviewers: ['X'] });
  await (await as(hrUser)).post(`/api/v1/applications/${app}/interview-rounds/${r.body.id}/result`).send({ result: 'PASSED' });
  const sel = await (await as(hrUser)).post(`/api/v1/applications/${app}/selection`).send();
  expect(sel.status).toBe(200);
  return { app, id };
}
const employee = async (code: string) => (await q(`SELECT e.*, d.code dept, m.employee_code mgr, h.employee_code hr FROM employees e JOIN departments d ON d.id=e.department_id LEFT JOIN employees m ON m.id=e.manager_id LEFT JOIN employees h ON h.id=e.hr_employee_id WHERE e.employee_code=$1`, [code]))[0]!;

describe('transfer-execution', () => {
  it('UT01 moves the employee on the effective date: department, location, role, manager and HR', async () => {
    const { app } = await selected();
    const res = await processDueTransfers(daysFromNow(10));
    expect(res).toMatchObject({ processed: 1, blocked: 0 });
    const e = await employee('E1');
    expect(e).toMatchObject({ dept: 'EMERGE', mgr: 'M2', hr: 'H1' });
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.status).toBe('TRANSFERRED');
  });

  it('UT02 changes nothing before the effective date', async () => {
    const { app } = await selected();
    expect(await processDueTransfers(daysFromNow(9))).toMatchObject({ processed: 0 });
    expect((await employee('E1')).dept).toBe('DATALABS');
    const view = await (await as('E1')).get(`/api/v1/applications/${app}`);
    expect(view.body.statusLabel).toBe(`Selected — joining on ${humanDate(daysFromNow(10))}`);
  });

  it('UT03 takes the new HR from the department mapping, else from the HR Vice President', async () => {
    await mkEmployee({ code: 'H2', dept: 'HR', role: 'HR_BUSINESS_PARTNER', manager: 'V1', hr: 'V1' });
    await serves('H2', 'EMERGE', 'BENGALURU');
    await selected();
    await processDueTransfers(daysFromNow(10));
    expect((await employee('E1')).hr).toBe('H2');
    await resetDb(); await seedOrg();
    await q(`DELETE FROM hr_assignments WHERE department_id = (SELECT id FROM departments WHERE code='EMERGE')`);
    await selected();
    await processDueTransfers(daysFromNow(10));
    expect((await employee('E1')).hr).toBe('V1');
  });

  it('UT04 blocks the transfer and tells HR when the destination has no HR at all', async () => {
    await selected();
    await q(`DELETE FROM hr_assignments WHERE department_id = (SELECT id FROM departments WHERE code='EMERGE')`);
    await q(`DELETE FROM department_hrvp WHERE department_id = (SELECT id FROM departments WHERE code='EMERGE')`);
    sent.length = 0;
    expect(await processDueTransfers(daysFromNow(10))).toMatchObject({ processed: 0, blocked: 1 });
    expect((await employee('E1')).dept).toBe('DATALABS');
    expect(sent.map((m) => m.to)).toEqual(['h1@example.com']);
    sent.length = 0;
    await processDueTransfers(daysFromNow(10));
    expect(sent).toHaveLength(0);
  });

  it('UT05 blocks an HR user’s own transfer while it would leave a served department with no HR', async () => {
    await mkEmployee({ code: 'H3', dept: 'DATALABS', role: 'HR_BUSINESS_PARTNER', manager: 'M1', hr: 'V1' });
    await serves('H3', 'DATALABS', 'BENGALURU');
    await q(`UPDATE employees SET hr_employee_id = (SELECT id FROM employees WHERE employee_code='H3') WHERE employee_code IN ('E1','E2')`);
    const posting = await openPosting('M2', { department: 'Emerge' });
    const app = (await (await as('H3')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(1) });
    await shortlist(app);
    const r = await (await as('V1')).post(`/api/v1/applications/${app}/interview-rounds`).send({ name: 'F', scheduledAt: at(1), mode: 'ONLINE', interviewers: ['X'] });
    await (await as('V1')).post(`/api/v1/applications/${app}/interview-rounds/${r.body.id}/result`).send({ result: 'PASSED' });
    await (await as('V1')).post(`/api/v1/applications/${app}/selection`).send();
    expect(await processDueTransfers(daysFromNow(1))).toMatchObject({ processed: 0, blocked: 1 });
    expect((await q(`SELECT blocked_reason FROM applications WHERE public_id = $1`, [app]))[0]!.blocked_reason).toBe('HR_COVERAGE_BREACH');
  });

  it('UT06 changes nothing when run twice', async () => {
    await selected();
    await processDueTransfers(daysFromNow(10));
    sent.length = 0;
    expect(await processDueTransfers(daysFromNow(10))).toMatchObject({ processed: 0, blocked: 0 });
    expect(sent).toHaveLength(0);
  });

  it('UT07 tells the employee, the old manager, the hiring manager and HR', async () => {
    await selected();
    sent.length = 0;
    await processDueTransfers(daysFromNow(10));
    expect(sent.map((m) => m.to).sort()).toEqual(['e1@example.com', 'h1@example.com', 'm1@example.com', 'm2@example.com']);
  });

  it('UT08 cancels the transfer if the employee has left before the date', async () => {
    const { app } = await selected();
    await q(`UPDATE employees SET employment_status='INACTIVE' WHERE employee_code='E1'`);
    expect(await processDueTransfers(daysFromNow(10))).toMatchObject({ processed: 0, cancelled: 1 });
    expect((await q('SELECT status FROM applications WHERE public_id = $1', [app]))[0]!.status).toBe('EMPLOYEE_LEFT');
  });

  it('UT09 gives a Bench employee a manager for the first time, on the day of selection', async () => {
    await selected('B1');
    expect(await processDueTransfers()).toMatchObject({ processed: 1 });
    expect(await employee('B1')).toMatchObject({ mgr: 'M2' });
  });

  it('flags postings the moved employee owned for reassignment', async () => {
    const own = await openPosting('M1');
    await selected('M1', 5);
    await processDueTransfers(daysFromNow(5));
    const row = (await q('SELECT needs_reassignment FROM job_postings WHERE public_id = $1', [own]))[0]!;
    expect(row.needs_reassignment).toBe(true);
  });

  it('runs through the API for the Super Administrator only', async () => {
    await selected('E1', 5);
    expect((await (await as('H1')).post('/api/v1/admin/transfers/process-due').send({})).status).toBe(403);
    const run = await (await as('E900')).post('/api/v1/admin/transfers/process-due').send({ asOf: daysFromNow(5) });
    expect(run.status).toBe(200);
    expect(run.body).toMatchObject({ processed: 1 });
    expect((await (await as('E900')).post('/api/v1/admin/transfers/process-due').send({ asOf: 'nonsense' })).status).toBe(400);
  });
});
