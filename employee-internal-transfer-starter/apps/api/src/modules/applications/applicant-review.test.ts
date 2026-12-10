import { as, closeDb, openPosting, resetDb, seedOrg, daysFromNow, mkEmployee, sent, shortlist } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

describe('applicant-review', () => {
  async function setup() {
    await mkEmployee({ code: 'E4', dept: 'DATALABS', manager: 'M1', hr: 'H1', exp: 6, skills: ['Java', 'SQL', 'Python'] });
    const posting = await openPosting('M2', { department: 'Emerge', mustHaveSkills: ['Java', 'SQL'], goodToHaveSkills: ['Python'], minExperienceYears: 0 });
    const apply = async (who: string) => (await (await as(who)).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
    return { posting, apply };
  }
  const release = async (app: string) => (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(10) });

  it('UT01 lists released applicants highest match first', async () => {
    const { posting, apply } = await setup();
    const low = await apply('E1'); const high = await apply('E4').catch(() => '');
    expect(high).not.toBe('');
    await release(low); await release(high);
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`);
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: { employee: { name: string } }) => i.employee.name)).toEqual(['E4 Test', 'E1 Test']);
    expect(res.body.items[0].matchPercent).toBeGreaterThan(res.body.items[1].matchPercent);
  });

  it('UT02 only counts, and never lists, an applicant still waiting for their own manager', async () => {
    const { posting, apply } = await setup();
    await apply('E1');
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`);
    expect(res.body.items).toHaveLength(0);
    expect(res.body.counts.waitingForCurrentManager).toBe(1);
  });

  it('UT03 neither lists nor counts an applicant their manager rejected', async () => {
    const { posting, apply } = await setup();
    const app = await apply('E1');
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'REJECTED', comment: 'no' });
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`);
    expect(res.body.items).toHaveLength(0);
    expect(res.body.counts).toMatchObject({ waitingForCurrentManager: 0, released: 0 });
  });

  it('UT04 lists a Bench applicant straight away, tagged Bench', async () => {
    const { posting, apply } = await setup();
    await apply('B1');
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`);
    expect(res.body.items[0]).toMatchObject({ tag: 'Bench', releaseDate: null });
  });

  it('UT05 tells everyone but the hiring manager that the posting does not exist', async () => {
    const { posting } = await setup();
    for (const who of ['M1', 'H1', 'E1', 'E900']) {
      expect((await (await as(who)).get(`/api/v1/job-postings/${posting}/applicants`)).status).toBe(404);
    }
  });

  it('UT06 ranks equal matches by earliest application', async () => {
    const { posting, apply } = await setup();
    await mkEmployee({ code: 'E5', dept: 'DATALABS', manager: 'M1', hr: 'H1', skills: ['Java', 'SQL'] });
    const first = await apply('E1'); const second = await apply('E5');
    await release(second); await release(first);
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`);
    expect(res.body.items.map((i: { applicationId: string }) => i.applicationId)).toEqual([first, second]);
  });

  it('UT07 never shows the manager’s rejection comment in the detail', async () => {
    const { posting, apply } = await setup();
    const app = await apply('E1');
    await release(app);
    const res = await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants/${app}`);
    expect(res.status).toBe(200);
    expect(JSON.stringify(res.body)).not.toMatch(/comment/i);
    expect((await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants/APP-999999`)).status).toBe(404);
  });

  const decide = async (who: string, app: string, body: object) => (await as(who)).post(`/api/v1/applications/${app}/shortlist-decision`).send(body);
  const notesFor = async (code: string) => q(`SELECT n.type, n.title, n.body FROM notifications n JOIN employees e ON e.id = n.recipient_id WHERE e.employee_code = $1 ORDER BY n.created_at`, [code]);

  it('UT08 shortlists a released applicant and tells the employee and HR', async () => {
    const { posting, apply } = await setup();
    const app = await apply('E1'); await release(app);
    sent.length = 0;
    const res = await decide('M2', app, { decision: 'SHORTLISTED' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('SHORTLISTED');
    expect((await notesFor('E1')).map((n) => n.type)).toContain('SHORTLISTED');
    expect((await notesFor('H1')).map((n) => n.type)).toContain('SHORTLISTED');
    expect((await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`)).body.counts).toMatchObject({ shortlisted: 1, awaitingShortlist: 0 });
    expect((await (await as('H1')).get('/api/v1/hr/interviews')).body.items.map((i: { applicationId: string }) => i.applicationId)).toEqual([app]);
  });

  it('UT09 declines with a reason that only the hiring manager and HR see', async () => {
    const { apply } = await setup();
    const app = await apply('E1'); await release(app);
    const res = await decide('M2', app, { decision: 'NOT_SHORTLISTED', reason: 'Needs stronger SQL' });
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('NOT_SHORTLISTED');
    expect(res.body.shortlistReason).toBe('Needs stronger SQL');
    const mine = (await (await as('E1')).get(`/api/v1/applications/${app}`)).body;
    expect(mine.status).toBe('NOT_SHORTLISTED');
    expect(JSON.stringify(mine)).not.toContain('Needs stronger SQL');
    expect(JSON.stringify(await notesFor('E1'))).not.toContain('Needs stronger SQL');
    expect((await (await as('H1')).get(`/api/v1/applications/${app}`)).body.shortlistReason).toBe('Needs stronger SQL');
    expect(JSON.stringify(await notesFor('H1'))).toContain('Needs stronger SQL');
  });

  it('UT10 needs a reason to decline', async () => {
    const { apply } = await setup();
    const app = await apply('E1'); await release(app);
    const res = await decide('M2', app, { decision: 'NOT_SHORTLISTED', reason: ' ' });
    expect(res.status).toBe(400);
  });

  it('UT11 lets only the hiring manager decide', async () => {
    const { apply } = await setup();
    const app = await apply('E1'); await release(app);
    expect((await decide('H1', app, { decision: 'SHORTLISTED' })).status).toBe(403);
    expect((await decide('M1', app, { decision: 'SHORTLISTED' })).status).toBe(403);
    expect((await decide('E1', app, { decision: 'SHORTLISTED' })).status).toBe(403);
    expect((await decide('E3', app, { decision: 'SHORTLISTED' })).status).toBe(404);
  });

  it('UT12 refuses a decision before release, or a second decision', async () => {
    const { apply } = await setup();
    const app = await apply('E1');
    expect((await decide('M2', app, { decision: 'SHORTLISTED' })).status).toBe(404);
    await release(app);
    expect((await decide('M2', app, { decision: 'SHORTLISTED' })).status).toBe(200);
    const again = await decide('M2', app, { decision: 'NOT_SHORTLISTED', reason: 'changed my mind' });
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('NOT_AWAITING_SHORTLIST');
  });

  it('UT13 stops a declined employee applying to the same posting again', async () => {
    const { posting, apply } = await setup();
    const app = await apply('E1'); await release(app);
    await decide('M2', app, { decision: 'NOT_SHORTLISTED', reason: 'Not this time' });
    const again = await (await as('E1')).post(`/api/v1/job-openings/${posting}/applications`).send();
    expect(again.status).toBe(409);
    expect(again.body.code).toBe('PREVIOUSLY_REJECTED');
  });

  it('UT14 counts everyone ever shortlisted, split into in interviews, not selected and selected', async () => {
    await mkEmployee({ code: 'E5', dept: 'DATALABS', manager: 'M1', hr: 'H1', skills: ['Java'] });
    await mkEmployee({ code: 'E6', dept: 'DATALABS', manager: 'M1', hr: 'H1', skills: ['Java'] });
    const { posting, apply } = await setup();
    const [a1, a2, a3, a4] = [await apply('E1'), await apply('E4'), await apply('E5'), await apply('E6')];
    for (const a of [a1, a2, a3, a4]) await release(a);
    for (const a of [a1, a2, a3]) await shortlist(a);
    await decide('M2', a4, { decision: 'NOT_SHORTLISTED', reason: 'Not this time' });
    const hr = await as('H1');
    const at = `${daysFromNow(3)}T10:00:00Z`;
    const round = async (a: string) => (await hr.post(`/api/v1/applications/${a}/interview-rounds`).send({ name: 'Technical', scheduledAt: at, mode: 'ONLINE', venueOrLink: 'https://meet.example/x', interviewers: ['Ravi'] })).body.id as string;
    await hr.post(`/api/v1/applications/${a1}/interview-rounds/${await round(a1)}/result`).send({ result: 'FAILED', feedback: 'ok' });
    await hr.post(`/api/v1/applications/${a2}/interview-rounds/${await round(a2)}/result`).send({ result: 'PASSED', feedback: 'ok' });
    expect((await hr.post(`/api/v1/applications/${a2}/selection`).send()).status).toBe(200);
    const counts = async () => (await (await as('M2')).get(`/api/v1/job-postings/${posting}/applicants`)).body.counts;
    // One opening: selecting a2 fills the post, so a3 (shortlisted, not yet interviewed) is closed as position filled.
    expect(await counts()).toEqual({ waitingForCurrentManager: 0, released: 4, awaitingShortlist: 0, notShortlisted: 1, closedBeforeShortlist: 0,
      shortlisted: 3, inInterviews: 0, notSelected: 1, selected: 1, closedAfterShortlist: 1 });
  });

  it('puts a Bench applicant straight on the hiring manager’s shortlist', async () => {
    const posting = await openPosting('M1', { department: 'Data Labs', mustHaveSkills: ['Java'] });
    const app = (await (await as('B1')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
    expect((await notesFor('M1')).map((n) => n.type)).toContain('APPLICANT_RELEASED');
    expect((await decide('M1', app, { decision: 'SHORTLISTED' })).status).toBe(200);
  });
});
