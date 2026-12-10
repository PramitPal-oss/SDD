import { as, closeDb, daysFromNow, mkEmployee, openPosting, resetDb, seedOrg, shortlist } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';
import { processDueTransfers } from '../transfers/transfers.service.js';

beforeEach(async () => { await resetDb(); await seedOrg(); await mkEmployee({ code: 'C1', dept: 'CEOOFFICE', manager: 'V1', hr: 'H1', portalRoles: ['CEO'] }); });
afterAll(closeDb);

async function journey(who: string, outcome: 'transfer' | 'manager-reject') {
  const posting = await openPosting('M2', { department: 'Emerge' });
  const app = (await (await as(who)).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
  if (outcome === 'manager-reject') {
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'REJECTED', comment: 'secret' });
    return;
  }
  await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(0) });
  await shortlist(app);
  const r = await (await as('H1')).post(`/api/v1/applications/${app}/interview-rounds`).send({ name: 'F', scheduledAt: `${daysFromNow(2)}T10:00:00Z`, mode: 'ONLINE', interviewers: ['X'] });
  await (await as('H1')).post(`/api/v1/applications/${app}/interview-rounds/${r.body.id}/result`).send({ result: 'PASSED' });
  await (await as('H1')).post(`/api/v1/applications/${app}/selection`).send();
  await processDueTransfers();
}

describe('oversight-summary', () => {
  it('UT01 gives a head totals for the period', async () => {
    await journey('E1', 'transfer');
    await journey('E2', 'manager-reject');
    const res = await (await as('C1')).get('/api/v1/oversight/summary');
    expect(res.status).toBe(200);
    expect(res.body.postings.totals.published).toBe(2);
    expect(res.body.applications.total).toBe(2);
    // E1 went all the way, E2 stopped at their manager: earlier steps still count E1.
    expect(res.body.applications.reached).toEqual({ applied: 2, released: 1, shortlisted: 1, interviewed: 1, selected: 1, transferred: 1 });
    expect(res.body.rejections).toEqual({ byManager: 1, notShortlisted: 0, afterInterview: 0 });
    expect(res.body.timeToFill.filledPostings).toBe(1);
    expect(res.body.managerDecisions.decided).toBe(2);
  });

  it('UT02 uses the last 90 days when no dates are given', async () => {
    const res = await (await as('C1')).get('/api/v1/oversight/summary');
    expect(res.body.period.to).toBe(daysFromNow(0));
    expect(res.body.period.from).toBe(daysFromNow(-90));
  });

  it('UT03 contains no employee name, comment or application id', async () => {
    await journey('E1', 'transfer');
    await journey('E2', 'manager-reject');
    const text = JSON.stringify((await (await as('C1')).get('/api/v1/oversight/summary')).body);
    for (const leak of ['E1', 'E2', 'Test', 'secret', 'APP-', 'example.com']) expect(text).not.toContain(leak);
  });

  it('UT04 refuses a manager, an HR user and an employee, but allows each head role and the Super Administrator', async () => {
    for (const who of ['M1', 'H1', 'E1']) expect((await (await as(who)).get('/api/v1/oversight/summary')).status).toBe(403);
    expect((await (await as('E900')).get('/api/v1/oversight/summary')).status).toBe(200);
    for (const role of ['CTO', 'HEAD_HR', 'HEAD_OPS']) {
      await q(`UPDATE portal_roles SET role = $1 WHERE employee_id = (SELECT id FROM employees WHERE employee_code='C1')`, [role]);
      expect((await (await as('C1')).get('/api/v1/oversight/summary')).status).toBe(200);
    }
  });

  it('UT05 returns zeros for a period with no activity', async () => {
    const res = await (await as('C1')).get('/api/v1/oversight/summary');
    expect(res.body.postings.totals).toEqual({ published: 0, open: 0, closed: 0, withdrawn: 0 });
    expect(res.body.applications.total).toBe(0);
    expect(res.body.movement).toEqual([]);
    expect(res.body.managerDecisions.averageDaysToDecide).toBeNull();
  });

  it('UT06 counts a transfer as moved in for the new department and out for the old', async () => {
    await journey('E1', 'transfer');
    const res = await (await as('C1')).get('/api/v1/oversight/summary');
    expect(res.body.movement).toEqual(expect.arrayContaining([
      { department: 'Emerge', movedIn: 1, movedOut: 0, net: 1 },
      { department: 'Data Labs', movedIn: 0, movedOut: 1, net: -1 }
    ]));
  });

  it('UT07 counts the active employees on the Bench right now', async () => {
    const before = (await (await as('C1')).get('/api/v1/oversight/summary')).body.benchCount;
    await mkEmployee({ code: 'B9', dept: 'DATALABS', hr: 'H1' });
    expect((await (await as('C1')).get('/api/v1/oversight/summary')).body.benchCount).toBe(before + 1);
  });

  it('UT08 validates the dates', async () => {
    const c = await as('C1');
    expect((await c.get('/api/v1/oversight/summary?from=2027-02-01&to=2027-01-01')).status).toBe(400);
    expect((await c.get('/api/v1/oversight/summary?from=yesterday')).status).toBe(400);
  });
});
