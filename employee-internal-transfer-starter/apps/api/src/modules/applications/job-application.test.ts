import { as, closeDb, daysFromNow, mkEmployee, openPosting, resetDb, seedOrg } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const names = (r: { body: { items: { id: string }[] } }) => r.body.items.map((i) => i.id);

describe('job-application', () => {
  it('UT01 lists open postings ranked by match, highest first', async () => {
    const low = await openPosting('M2', { title: 'Frontend', department: 'Emerge', mustHaveSkills: ['React', 'TypeScript'], goodToHaveSkills: [], minExperienceYears: 0 });
    const high = await openPosting('M2', { title: 'Java dev', department: 'Emerge', mustHaveSkills: ['Java', 'SQL'], goodToHaveSkills: [], minExperienceYears: 0 });
    const res = await (await as('E1')).get('/api/v1/job-openings');
    expect(res.status).toBe(200);
    expect(names(res)).toEqual([high, low]);
    expect(res.body.items[0]).toMatchObject({ matchPercent: 100, experienceMet: true });
    expect(res.body.items[1].matchPercent).toBe(0);
  });

  it('UT02 scores 62 for 2 of 3 must-have and 1 of 2 good-to-have skills', async () => {
    await q(`INSERT INTO employee_skills SELECT (SELECT id FROM employees WHERE employee_code='E2'), id FROM skills WHERE name_key IN ('java','sql','python')`);
    const id = await openPosting('M2', { department: 'Emerge', mustHaveSkills: ['Java', 'SQL', 'AWS'], goodToHaveSkills: ['Python', 'Docker'], minExperienceYears: 0 });
    const res = await (await as('E2')).get(`/api/v1/job-openings/${id}`);
    expect(res.body.matchPercent).toBe(62);
    expect(res.body.mustHaveSkills.map((s: { name: string; matched: boolean }) => `${s.name}:${s.matched}`)).toEqual(['AWS:false', 'Java:true', 'SQL:true']);
  });

  it('UT03 creates an application waiting for the current manager', async () => {
    const id = await openPosting('M2', { department: 'Emerge' });
    const res = await (await as('E1')).post(`/api/v1/job-openings/${id}/applications`).send();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ applicationId: 'APP-000001', status: 'APPLIED', bench: false });
  });

  it('UT04 hides a posting after rejection and refuses a new application to it', async () => {
    const id = await openPosting('M2', { department: 'Emerge' });
    const e1 = await as('E1');
    const app = await e1.post(`/api/v1/job-openings/${id}/applications`).send();
    await (await as('M1')).post(`/api/v1/applications/${app.body.applicationId}/manager-decision`).send({ decision: 'REJECTED', comment: 'Need you on the project' });
    expect(names(await e1.get('/api/v1/job-openings'))).not.toContain(id);
    const again = await e1.post(`/api/v1/job-openings/${id}/applications`).send();
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('PREVIOUSLY_REJECTED');
  });

  it('UT05 refuses an employee who is serving notice', async () => {
    await q(`UPDATE employees SET employment_status='SERVING_NOTICE' WHERE employee_code='E1'`);
    const id = await openPosting('M2', { department: 'Emerge' });
    const res = await (await as('E1')).post(`/api/v1/job-openings/${id}/applications`).send();
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('NOT_ELIGIBLE');
  });

  it('UT06 sends a Bench employee straight to HR with no release date', async () => {
    const id = await openPosting('M1');
    const res = await (await as('B1')).post(`/api/v1/job-openings/${id}/applications`).send();
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ status: 'MANAGER_APPROVED', bench: true });
    const row = (await q('SELECT manager_decision, release_date FROM applications'))[0]!;
    expect(row).toMatchObject({ manager_decision: 'SKIPPED', release_date: null });
  });

  it('UT07 refuses a second application while one is active, and a repeat to the same posting', async () => {
    const a = await openPosting('M2', { department: 'Emerge' });
    const b = await openPosting('M2', { department: 'Emerge', title: 'Other' });
    const e1 = await as('E1');
    await e1.post(`/api/v1/job-openings/${a}/applications`).send();
    expect((await e1.post(`/api/v1/job-openings/${a}/applications`).send()).body.code).toBe('ALREADY_APPLIED');
    expect((await e1.post(`/api/v1/job-openings/${b}/applications`).send()).body.code).toBe('ACTIVE_APPLICATION_EXISTS');
  });

  it('UT08 lets the employee withdraw, after which the posting returns to their list', async () => {
    const id = await openPosting('M2', { department: 'Emerge' });
    const e1 = await as('E1');
    const app = await e1.post(`/api/v1/job-openings/${id}/applications`).send();
    expect(names(await e1.get('/api/v1/job-openings'))).toContain(id);
    expect((await e1.get('/api/v1/job-openings')).body.items[0].applied).toBe(true);
    const out = await e1.post(`/api/v1/applications/${app.body.applicationId}/withdrawal`).send();
    expect(out.body.status).toBe('WITHDRAWN');
    expect((await e1.get('/api/v1/job-openings')).body.items[0].applied).toBe(false);
    expect((await e1.post(`/api/v1/applications/${app.body.applicationId}/withdrawal`).send()).status).toBe(409);
    expect((await e1.post(`/api/v1/job-openings/${id}/applications`).send()).status).toBe(201);
  });

  it('UT09 keeps the recorded match when skills change later', async () => {
    const id = await openPosting('M2', { department: 'Emerge', mustHaveSkills: ['Java', 'SQL'], goodToHaveSkills: [], minExperienceYears: 0 });
    const e2 = await as('E2');
    const app = await e2.post(`/api/v1/job-openings/${id}/applications`).send();
    expect(app.body.matchPercent).toBe(0);
    await q(`INSERT INTO employee_skills SELECT (SELECT id FROM employees WHERE employee_code='E2'), id FROM skills WHERE name_key IN ('java','sql')`);
    const detail = await e2.get(`/api/v1/applications/${app.body.applicationId}`);
    expect(detail.body.matchPercent).toBe(0);
  });

  it('UT10 hides a posting matching the employee’s own department, location and role, but not one that differs', async () => {
    const same = await openPosting('M1', { role: 'SOFTWARE_ENGINEER' });
    const differentRole = await openPosting('M1', { role: 'SENIOR_ENGINEER', title: 'Senior' });
    const e1 = await as('E1');
    expect(names(await e1.get('/api/v1/job-openings'))).toEqual([differentRole]);
    const res = await e1.post(`/api/v1/job-openings/${same}/applications`).send();
    expect(res.status).toBe(422);
    expect(res.body.code).toBe('SAME_ASSIGNMENT');
  });

  it('flags relocation, a missed must-have skill and low experience, but still lets the employee apply', async () => {
    const id = await openPosting('M2', { department: 'Emerge', location: 'Pune', mustHaveSkills: ['AWS'], goodToHaveSkills: [], minExperienceYears: 9 });
    const res = await (await as('E1')).get(`/api/v1/job-openings/${id}`);
    expect(res.body).toMatchObject({ relocation: true, experienceMet: false, missingMustHave: 1 });
    expect((await (await as('E1')).post(`/api/v1/job-openings/${id}/applications`).send()).status).toBe(201);
  });

  it('shows 0% to an employee with no skills, never shows the employee’s own postings, and never shows drafts or closed ones', async () => {
    const own = await openPosting('M2', { department: 'Emerge' });
    const closed = await openPosting('M2', { department: 'Emerge', title: 'Closing' });
    await q(`UPDATE job_postings SET status='CLOSED' WHERE public_id = $1`, [closed]);
    await (await as('M2')).post('/api/v1/job-postings').send({ title: 'Draft', department: 'Emerge', location: 'Pune', role: 'QA_ENGINEER', openings: 1, closingDate: daysFromNow(9) });
    const e2 = await (await as('E2')).get('/api/v1/job-openings');
    expect(names(e2)).toEqual([own]);
    expect(e2.body.items[0].matchPercent).toBe(0);
    expect(names(await (await as('M2')).get('/api/v1/job-openings'))).toEqual([]);
  });

  it('refuses a draft, an unknown posting and a manager applying to their own posting', async () => {
    const c = await as('M2');
    const draft = await c.post('/api/v1/job-postings').send({ title: 'Draft', department: 'Emerge', location: 'Pune', role: 'QA_ENGINEER', openings: 1, closingDate: daysFromNow(9) });
    expect((await (await as('E1')).post(`/api/v1/job-openings/${draft.body.id}/applications`).send()).status).toBe(404);
    expect((await (await as('E1')).post('/api/v1/job-openings/JOB-999999/applications').send()).status).toBe(404);
    const own = await openPosting('M2', { department: 'Emerge' });
    expect((await c.post(`/api/v1/job-openings/${own}/applications`).send()).body.code).toBe('OWN_POSTING');
  });

  it('lets a manager apply, decided by their own reporting manager', async () => {
    const id = await openPosting('M2', { department: 'Emerge' });
    await mkEmployee({ code: 'M5', dept: 'DATALABS', manager: 'M1', hr: 'H1', skills: ['Java'] });
    await mkEmployee({ code: 'R5', dept: 'DATALABS', manager: 'M5', hr: 'H1' });
    const res = await (await as('M5')).post(`/api/v1/job-openings/${id}/applications`).send();
    expect(res.status).toBe(201);
    const pending = await (await as('M1')).get('/api/v1/manager/decisions');
    expect(pending.body.total).toBe(1);
  });
});
