import { anon, as, closeDb, daysFromNow, mkEmployee, openPosting, resetDb, seedOrg } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

async function applied() {
  const posting = await openPosting('M2', { department: 'Emerge' });
  const app = (await (await as('E1')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
  return { posting, app };
}

describe('data-access-control', () => {
  it('UT01 and UT02 derive manager and HR from the data', async () => {
    expect((await (await as('M1')).get('/api/v1/me')).body.capabilities).toEqual(expect.arrayContaining(['EMPLOYEE', 'MANAGER']));
    expect((await (await as('H1')).get('/api/v1/me')).body.capabilities).toContain('HR');
    expect((await (await as('V1')).get('/api/v1/me')).body.capabilities).toContain('HRVP');
    expect((await (await as('E1')).get('/api/v1/me')).body.capabilities).toEqual(['EMPLOYEE']);
  });

  it('UT03 returns 404, not 403, for an application the caller has no part in', async () => {
    const { app } = await applied();
    for (const who of ['E2', 'E3', 'M2', 'V1']) {
      const res = await (await as(who)).get(`/api/v1/applications/${app}`);
      expect(res.status).toBe(404);
    }
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).status).toBe(200);
    expect((await (await as('M1')).get(`/api/v1/applications/${app}`)).status).toBe(200);
    expect((await (await as('H1')).get(`/api/v1/applications/${app}`)).status).toBe(200);
  });

  it('UT04 shows the hiring manager an applicant only once released, and an HR poster nothing unless they are the hiring manager', async () => {
    const { posting, app } = await applied();
    expect((await (await as('M2')).get(`/api/v1/applications/${app}`)).status).toBe(404);
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(7) });
    expect((await (await as('M2')).get(`/api/v1/applications/${app}`)).status).toBe(200);
    const hrPosting = (await (await as('H1')).post('/api/v1/job-postings').send({ title: 'HR posted', department: 'Emerge', location: 'Pune', role: 'QA_ENGINEER', openings: 1, mustHaveSkills: ['Java'], closingDate: daysFromNow(9), hiringManagerCode: 'M2' })).body.id;
    await (await as('H1')).post(`/api/v1/job-postings/${hrPosting}/publish`).send();
    expect((await (await as('H1')).get(`/api/v1/job-postings/${hrPosting}/applicants`)).status).toBe(404);
    expect(posting).toBeTruthy();
  });

  it('UT05 shows heads and the Super Administrator no individual application', async () => {
    const { app } = await applied();
    await mkEmployee({ code: 'C1', dept: 'CEOOFFICE', manager: 'V1', hr: 'H1', portalRoles: ['CEO'] });
    for (const who of ['C1', 'E900']) {
      expect((await (await as(who)).get(`/api/v1/applications/${app}`)).status).toBe(404);
      expect((await (await as(who)).get('/api/v1/applications?view=mine')).body.total).toBe(0);
    }
  });

  it('UT06 gives a person with two capabilities the union of their views', async () => {
    const { app } = await applied();
    await mkEmployee({ code: 'HM', dept: 'DATALABS', manager: 'V1', hr: 'V1' });
    await q(`UPDATE employees SET manager_id = (SELECT id FROM employees WHERE employee_code='HM') WHERE employee_code = 'E2'`);
    await q(`INSERT INTO hr_assignments VALUES ((SELECT id FROM departments WHERE code='LEGAL'),(SELECT id FROM locations WHERE code='PUNE'),(SELECT id FROM employees WHERE employee_code='HM'))`);
    const me = await (await as('HM')).get('/api/v1/me');
    expect(me.body.capabilities).toEqual(expect.arrayContaining(['MANAGER', 'HR']));
    expect((await (await as('HM')).get('/api/v1/applications?view=team')).status).toBe(200);
    expect((await (await as('HM')).get('/api/v1/applications?view=assigned')).status).toBe(200);
    expect(app).toBeTruthy();
  });

  it('UT08 reports a Bench employee as benched, with no manager', async () => {
    const me = (await (await as('B1')).get('/api/v1/me')).body;
    expect(me).toMatchObject({ benched: true, managerName: null });
  });

  it('keeps the reporting line current: the new manager decides, the old one loses access', async () => {
    const { app } = await applied();
    await q(`UPDATE employees SET manager_id = (SELECT id FROM employees WHERE employee_code='V1') WHERE employee_code = 'E1'`);
    expect((await (await as('M1')).get(`/api/v1/applications/${app}`)).status).toBe(404);
    const ok = await (await as('V1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'REJECTED', comment: 'moved' });
    expect(ok.status).toBe(200);
  });

  it('denies every protected route without a session', async () => {
    for (const path of ['/api/v1/job-openings', '/api/v1/applications', '/api/v1/notifications', '/api/v1/manager/decisions', '/api/v1/oversight/summary', '/api/v1/job-postings']) {
      expect((await anon().get(path)).status).toBe(401);
    }
    expect((await anon().get('/api/health')).status).toBe(200);
  });
});
