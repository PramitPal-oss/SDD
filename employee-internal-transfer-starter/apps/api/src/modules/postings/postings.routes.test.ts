import { as, closeDb, daysFromNow, openPosting, resetDb, seedOrg, sent } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';
import { setNow } from '../../lib/clock.js';
import { closeExpiredPostings } from './postings.lifecycle.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const body = (extra: Record<string, unknown> = {}) => ({
  title: 'Senior Java Engineer', department: 'Data Labs', location: 'Bengaluru', role: 'SENIOR_ENGINEER', openings: 1,
  minExperienceYears: 3, maxExperienceYears: 10, mustHaveSkills: ['Java', 'SQL'], goodToHaveSkills: ['Python'],
  description: 'Build data services.', closingDate: daysFromNow(30), ...extra
});

describe('job-posting', () => {
  it('UT01 lets a manager save a draft with a JOB id', async () => {
    const res = await (await as('M1')).post('/api/v1/job-postings').send(body());
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ id: 'JOB-000001', status: 'DRAFT', department: 'Data Labs', hiringManager: { employeeCode: 'M1' } });
    expect(res.body.mustHaveSkills.map((s: { name: string }) => s.name)).toEqual(['Java', 'SQL']);
  });

  it('UT02 publishes a draft', async () => {
    const id = await openPosting('M1');
    const res = await (await as('M1')).get(`/api/v1/job-postings/${id}`);
    expect(res.body.status).toBe('OPEN');
    expect(res.body.publishedAt).not.toBeNull();
  });

  it('UT03 refuses to edit or delete a published posting', async () => {
    const id = await openPosting('M1');
    const c = await as('M1');
    const edit = await c.patch(`/api/v1/job-postings/${id}`).send({ title: 'Changed' });
    expect(edit.status).toBe(409);
    expect(edit.body.code).toBe('POSTING_NOT_DRAFT');
    expect((await c.delete(`/api/v1/job-postings/${id}`)).status).toBe(409);
  });

  it('edits and deletes a draft freely', async () => {
    const c = await as('M1');
    const made = await c.post('/api/v1/job-postings').send(body());
    const edit = await c.patch(`/api/v1/job-postings/${made.body.id}`).send({ title: 'Changed', mustHaveSkills: ['Java'], openings: 3 });
    expect(edit.status).toBe(200);
    expect(edit.body).toMatchObject({ title: 'Changed', openings: 3 });
    expect(edit.body.mustHaveSkills).toHaveLength(1);
    expect((await c.delete(`/api/v1/job-postings/${made.body.id}`)).status).toBe(204);
    expect((await c.get(`/api/v1/job-postings/${made.body.id}`)).status).toBe(404);
  });

  it('UT04 withdraws a posting and ends its live applications', async () => {
    const id = await openPosting('M1');
    const e1 = await as('E1');
    const app = await e1.post(`/api/v1/job-openings/${id}/applications`).send();
    expect(app.status).toBe(201);
    const res = await (await as('M1')).post(`/api/v1/job-postings/${id}/withdrawal`).send();
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('WITHDRAWN');
    expect((await q(`SELECT status FROM applications`))[0]!.status).toBe('POSTING_WITHDRAWN');
    expect(sent.some((m) => m.to === 'e1@example.com' && /ended/i.test(m.subject))).toBe(true);
  });

  it('UT05 closes on the closing date and ends applications still waiting for the manager', async () => {
    const id = await openPosting('M1', { closingDate: daysFromNow(2) });
    await (await as('E1')).post(`/api/v1/job-openings/${id}/applications`).send();
    setNow(new Date(Date.now() + 5 * 86400_000));
    await closeExpiredPostings();
    const res = await (await as('M1')).get(`/api/v1/job-postings/${id}`);
    expect(res.body).toMatchObject({ status: 'CLOSED', closedReason: 'CLOSING_DATE' });
    expect((await q(`SELECT status FROM applications`))[0]!.status).toBe('POSTING_CLOSED');
  });

  it('UT07 flags a posting for reassignment and lets HR reassign it', async () => {
    const id = await openPosting('M1');
    await q(`UPDATE employees SET employment_status='INACTIVE' WHERE employee_code='M1'`);
    await q(`UPDATE job_postings SET needs_reassignment = true`);
    await q(`INSERT INTO employees (employee_code, first_name, last_name, email, department_id, location_id, job_role_id, manager_id, hr_employee_id, employment_status, portal_user_id)
             SELECT 'M3','New','Boss','m3@example.com', department_id, location_id, job_role_id, (SELECT id FROM employees WHERE employee_code='V1'), hr_employee_id, 'ACTIVE','user-m3' FROM employees WHERE employee_code='E1'`);
    await q(`UPDATE employees SET manager_id = (SELECT id FROM employees WHERE employee_code='M3') WHERE employee_code IN ('E1','E2')`);
    const hr = await as('H1');
    const listed = await hr.get('/api/v1/job-postings');
    expect(listed.body.items[0]).toMatchObject({ id, needsReassignment: true });
    const res = await hr.post(`/api/v1/job-postings/${id}/reassignment`).send({ ownerCode: 'M3' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ needsReassignment: false, postedBy: { employeeCode: 'M3' }, hiringManager: { employeeCode: 'M3' } });
  });

  it('UT08 refuses a skill that is not in the master list', async () => {
    const res = await (await as('M1')).post('/api/v1/job-postings').send(body({ mustHaveSkills: ['Telepathy'] }));
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('SKILL_NOT_IN_MASTER');
  });

  it('refuses a skill that is both must-have and good-to-have', async () => {
    const res = await (await as('M1')).post('/api/v1/job-postings').send(body({ mustHaveSkills: ['Java'], goodToHaveSkills: ['java'] }));
    expect(res.body.code).toBe('SKILL_REPEATED');
  });

  it('UT09 refuses to publish with no must-have skill', async () => {
    const c = await as('M1');
    const made = await c.post('/api/v1/job-postings').send(body({ mustHaveSkills: [] }));
    expect(made.status).toBe(201);
    const res = await c.post(`/api/v1/job-postings/${made.body.id}/publish`).send();
    expect(res.status).toBe(400);
    expect(res.body.errors[0].field).toBe('mustHaveSkills');
  });

  it('UT10 refuses a plain employee', async () => {
    const res = await (await as('E1')).post('/api/v1/job-postings').send(body());
    expect(res.status).toBe(403);
  });

  it('refuses a manager posting for another department, and bad dates and ranges', async () => {
    const c = await as('M1');
    expect((await c.post('/api/v1/job-postings').send(body({ department: 'Emerge' }))).status).toBe(403);
    expect((await c.post('/api/v1/job-postings').send(body({ closingDate: daysFromNow(-1) }))).status).toBe(400);
    expect((await c.post('/api/v1/job-postings').send(body({ minExperienceYears: 9, maxExperienceYears: 2 }))).status).toBe(400);
    expect((await c.post('/api/v1/job-postings').send(body({ openings: 0 }))).status).toBe(400);
  });

  it('lets HR post for a department they serve, naming a hiring manager from it', async () => {
    const hr = await as('H1');
    expect((await hr.post('/api/v1/job-postings').send(body())).body.errors[0].field).toBe('hiringManagerCode');
    const ok = await hr.post('/api/v1/job-postings').send(body({ hiringManagerCode: 'M1' }));
    expect(ok.status).toBe(201);
    expect(ok.body).toMatchObject({ postedBy: { employeeCode: 'H1' }, hiringManager: { employeeCode: 'M1' } });
    const bad = await hr.post('/api/v1/job-postings').send(body({ hiringManagerCode: 'M2' }));
    expect(bad.status).toBe(400);
    expect((await hr.post('/api/v1/job-postings').send(body({ department: 'Finance', hiringManagerCode: 'M1' }))).status).toBe(403);
  });

  it('hides a posting from people with no part in it, and lists the caller’s own', async () => {
    const id = await openPosting('M1');
    expect((await (await as('M2')).get(`/api/v1/job-postings/${id}`)).status).toBe(404);
    expect((await (await as('E1')).get(`/api/v1/job-postings/${id}`)).status).toBe(404);
    const mine = await (await as('M1')).get('/api/v1/job-postings?status=OPEN');
    expect(mine.body.total).toBe(1);
  });

  it('UT11 lets a manager post only for their own department and HR only for those they serve (BR-004.1)', async () => {
    const names = async (code: string) => ((await (await as(code)).get('/api/v1/me')).body.postableDepartments as { name: string }[]).map((d) => d.name);
    expect(await names('M1')).toEqual(['Data Labs']);
    expect(await names('H1')).toEqual(['Data Labs', 'Emerge']);
    expect(await names('E1')).toEqual([]);
    expect((await (await as('M1')).post('/api/v1/job-postings').send(body({ department: 'Emerge' }))).status).toBe(403);
  });

  it('names a posting after its role when no title is given (BR-004.2)', async () => {
    const { title: _omit, ...noTitle } = body();
    const res = await (await as('M1')).post('/api/v1/job-postings').send(noTitle);
    expect(res.status).toBe(201);
    expect(res.body.title).toBe('Senior Engineer');
    const again = await (await as('M1')).patch(`/api/v1/job-postings/${res.body.id}`).send({ role: 'Lead Engineer' });
    expect(again.body.title).toBe('Lead Engineer');
  });
});
