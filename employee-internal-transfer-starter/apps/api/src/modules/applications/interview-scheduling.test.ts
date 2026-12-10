import { as, closeDb, daysFromNow, mkEmployee, openPosting, resetDb, seedOrg, sent, shortlist } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const at = (days: number, hour = 10) => `${daysFromNow(days)}T${String(hour).padStart(2, '0')}:00:00Z`;
const round = (extra: object = {}) => ({ name: 'Technical', scheduledAt: at(3), mode: 'ONLINE', venueOrLink: 'https://meet.example/abc', interviewers: ['Ravi', 'Sana'], ...extra });

async function released(opts: { openings?: number; who?: string; shortlisted?: boolean } = {}) {
  const posting = await openPosting('M2', { department: 'Emerge', openings: opts.openings ?? 1 });
  const who = opts.who ?? 'E1';
  const app = (await (await as(who)).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
  if (who !== 'B1') await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(10) });
  if (opts.shortlisted !== false) await shortlist(app);
  return { posting, app };
}
const hr = async () => as('H1');
const schedule = async (app: string, extra: object = {}) => (await hr()).post(`/api/v1/applications/${app}/interview-rounds`).send(round(extra));
const result = async (app: string, roundId: string, r: string) => (await hr()).post(`/api/v1/applications/${app}/interview-rounds/${roundId}/result`).send({ result: r, feedback: 'ok' });
const select = async (app: string) => (await hr()).post(`/api/v1/applications/${app}/selection`).send();

describe('interview-scheduling', () => {
  it('UT01 schedules a round, tells the employee in the app and by email', async () => {
    const { app } = await released();
    sent.length = 0;
    const res = await schedule(app);
    expect(res.status).toBe(201);
    expect(res.body).toMatchObject({ seq: 1, name: 'Technical', mode: 'ONLINE', warnings: [] });
    expect(sent.map((m) => m.to)).toEqual(['e1@example.com']);
    expect(sent[0]!.text).toMatch(/Technical/);
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.status).toBe('IN_INTERVIEWS');
  });

  it('UT02 records any number of rounds one after another', async () => {
    const { app } = await released();
    for (let i = 1; i <= 3; i++) {
      const r = await schedule(app, { name: `Round ${i}`, scheduledAt: at(2 + i) });
      expect(r.body.seq).toBe(i);
      expect((await result(app, r.body.id, 'PASSED')).status).toBe(200);
    }
    expect((await q('SELECT count(*)::int n FROM interview_rounds'))[0]!.n).toBe(3);
  });

  it('refuses a new round while the last one has no result, and scheduling in the past', async () => {
    const { app } = await released();
    await schedule(app);
    expect((await schedule(app, { name: 'Next', scheduledAt: at(5) })).body.code).toBe('ROUND_PENDING');
    const other = await released({ who: 'B1' });
    expect((await schedule(other.app, { scheduledAt: at(-1) })).status).toBe(400);
  });

  it('UT03 rejects the application on a failed round and tells the employee', async () => {
    const { app } = await released();
    const r = await schedule(app);
    sent.length = 0;
    await result(app, r.body.id, 'FAILED');
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.status).toBe('INTERVIEW_REJECTED');
    expect(sent.map((m) => m.to).sort()).toEqual(['e1@example.com', 'h1@example.com']);
  });

  it('UT04 stops the employee applying to that posting again, and hides it', async () => {
    const { app, posting } = await released();
    const r = await schedule(app);
    await result(app, r.body.id, 'NO_SHOW');
    const e1 = await as('E1');
    expect((await e1.post(`/api/v1/job-openings/${posting}/applications`).send()).body.code).toBe('PREVIOUSLY_REJECTED');
    expect((await e1.get('/api/v1/job-openings')).body.items).toHaveLength(0);
  });

  it('UT05 sets the effective date to the release date when selection comes first', async () => {
    const { app } = await released();
    const r = await schedule(app);
    await result(app, r.body.id, 'PASSED');
    const res = await select(app);
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'SELECTED', effectiveDate: daysFromNow(10) });
  });

  it('UT06 sets the effective date to the selection day when the release date has already passed', async () => {
    const { app } = await released();
    await q(`UPDATE applications SET release_date = $1`, [daysFromNow(0)]);
    const r = await schedule(app);
    await result(app, r.body.id, 'PASSED');
    expect((await select(app)).body.effectiveDate).toBe(daysFromNow(0));
  });

  it('UT07 lets HR correct a result before selection, with an audit entry', async () => {
    const { app } = await released();
    const r = await schedule(app);
    await result(app, r.body.id, 'FAILED');
    const fix = await result(app, r.body.id, 'PASSED');
    expect(fix.status).toBe(200);
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.status).toBe('IN_INTERVIEWS');
    const audit = await q(`SELECT action, detail FROM audit_events WHERE action = 'RESULT_CORRECTED'`);
    expect(audit).toHaveLength(1);
    expect(audit[0]!.detail).toMatchObject({ from: 'FAILED', to: 'PASSED' });
  });

  it('UT08 refuses to change a result after selection', async () => {
    const { app } = await released();
    const r = await schedule(app);
    await result(app, r.body.id, 'PASSED');
    await select(app);
    const late = await result(app, r.body.id, 'FAILED');
    expect(late.status).toBe(409);
    expect(late.body.code).toBe('ALREADY_SELECTED');
    expect((await select(app)).body.code).toBe('ALREADY_SELECTED');
  });

  it('UT09 warns HR, and only HR, when the employee has two rounds at the same time', async () => {
    const { app } = await released();
    await mkEmployee({ code: 'E6', dept: 'DATALABS', manager: 'M1', hr: 'H1' });
    // A round for the same employee, on a second posting, can only exist after the first application ends.
    const first = await schedule(app, { scheduledAt: at(4) });
    await q(`INSERT INTO applications (posting_id, employee_id, status, match_percent, experience_met, relocation) SELECT posting_id, employee_id, 'WITHDRAWN', 1, true, false FROM applications LIMIT 1`);
    const otherApp = (await q(`SELECT id FROM applications WHERE status = 'WITHDRAWN'`))[0]!.id;
    await q(`INSERT INTO interview_rounds (application_id, seq, name, scheduled_at, mode, interviewers) VALUES ($1,1,'Old',$2,'ONLINE','x')`, [otherApp, at(4, 10)]);
    await (await hr()).patch(`/api/v1/applications/${app}/interview-rounds/${first.body.id}`).send({ cancelled: true });
    const clash = await schedule(app, { name: 'Clash', scheduledAt: at(4, 10) });
    expect(clash.status).toBe(201);
    expect(clash.body.warnings[0].code).toBe('INTERVIEW_OVERLAP');
    expect(JSON.stringify((await (await as('M2')).get('/api/v1/notifications')).body)).not.toMatch(/OVERLAP|already has/);
  });

  it('UT10 lets only one of two simultaneous selections take the last opening', async () => {
    const posting = await openPosting('M2', { department: 'Emerge', openings: 1 });
    await mkEmployee({ code: 'E7', dept: 'DATALABS', manager: 'M1', hr: 'H1' });
    const apps: string[] = [];
    for (const who of ['E1', 'E7']) {
      const app = (await (await as(who)).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
      await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(10) });
      await shortlist(app);
      const r = await schedule(app);
      await result(app, r.body.id, 'PASSED');
      apps.push(app);
    }
    const outcomes = await Promise.all(apps.map((a) => select(a)));
    expect(outcomes.map((o) => o.status).sort()).toEqual([200, 409]);
    expect(outcomes.find((o) => o.status === 409)!.body.code).toBe('POSITION_FILLED');
  });

  it('UT11 closes the posting and ends the other applications when the last opening is filled', async () => {
    const { app, posting } = await released();
    await mkEmployee({ code: 'E8', dept: 'DATALABS', manager: 'M1', hr: 'H1' });
    const other = (await (await as('E8')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
    const r = await schedule(app);
    await result(app, r.body.id, 'PASSED');
    await select(app);
    expect((await (await as('M2')).get(`/api/v1/job-postings/${posting}`)).body).toMatchObject({ status: 'CLOSED', closedReason: 'FILLED' });
    expect((await (await as('E8')).get(`/api/v1/applications/${other}`)).body.status).toBe('POSITION_FILLED');
    expect((await (await as('E3')).get('/api/v1/job-openings')).body.items).toHaveLength(0);
  });

  it('UT12 tells the employee when a round is rescheduled or cancelled', async () => {
    const { app } = await released();
    const r = await schedule(app);
    sent.length = 0;
    const moved = await (await hr()).patch(`/api/v1/applications/${app}/interview-rounds/${r.body.id}`).send({ scheduledAt: at(6) });
    expect(moved.status).toBe(200);
    expect(sent[0]!.subject).toMatch(/changed/);
    await (await hr()).patch(`/api/v1/applications/${app}/interview-rounds/${r.body.id}`).send({ cancelled: true });
    expect(sent[1]!.subject).toMatch(/cancelled/);
    expect((await (await hr()).patch(`/api/v1/applications/${app}/interview-rounds/${r.body.id}`).send({ name: 'x' })).status).toBe(409);
  });

  it('refuses selection with a pending or no passed round, and anyone but the employee’s HR', async () => {
    const { app } = await released();
    expect((await select(app)).status).toBe(409);
    const r = await schedule(app);
    expect((await select(app)).body.code).toBe('NO_PASSED_ROUND');
    await result(app, r.body.id, 'PASSED');
    expect((await (await as('E3')).post(`/api/v1/applications/${app}/selection`).send()).status).toBe(404);
    expect((await (await as('M2')).post(`/api/v1/applications/${app}/selection`).send()).status).toBe(403);
    expect((await (await as('M1')).post(`/api/v1/applications/${app}/selection`).send()).status).toBe(403);
    expect((await (await as('E1')).post(`/api/v1/applications/${app}/interview-rounds`).send(round())).status).toBe(403);
  });

  it('gives a Bench employee’s application to HR with no manager step, and lets HR list the worklist', async () => {
    const { app } = await released({ who: 'B1' });
    const list = await (await hr()).get('/api/v1/hr/interviews');
    expect(list.body.items.map((i: { applicationId: string }) => i.applicationId)).toContain(app);
    expect((await schedule(app)).status).toBe(201);
    const sel = (await q(`SELECT id FROM interview_rounds`))[0]!.id;
    await result(app, sel, 'PASSED');
    expect((await select(app)).body.effectiveDate).toBe(daysFromNow(0));
  });

  it('uses the HR Vice President as HR for an HR user’s own application', async () => {
    const posting = await openPosting('M2', { department: 'Emerge' });
    const app = (await (await as('H1')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
    await (await as('V1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(5) });
    await shortlist(app);
    expect((await (await as('H1')).post(`/api/v1/applications/${app}/interview-rounds`).send(round())).status).toBe(403);
    expect((await (await as('V1')).post(`/api/v1/applications/${app}/interview-rounds`).send(round())).status).toBe(201);
  });

  it('UT13 refuses to schedule a round before the hiring manager shortlists (BR-007.9)', async () => {
    const { app } = await released({ shortlisted: false });
    const res = await schedule(app);
    expect(res.status).toBe(409);
    expect(res.body.code).toBe('NOT_IN_INTERVIEW_STAGE');
    expect((await (await hr()).get('/api/v1/hr/interviews')).body.items).toHaveLength(0);
    await shortlist(app);
    expect((await schedule(app)).status).toBe(201);
  });
});
