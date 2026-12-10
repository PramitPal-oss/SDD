import { as, closeDb, daysFromNow, openPosting, resetDb, seedOrg, shortlist } from '../../../test/helpers.js';
import { composeProgress } from './tracking.composer.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const states = (body: { stages: { state: string }[] }) => body.stages.map((s) => s.state);

async function applied(who = 'E1') {
  const posting = await openPosting('M2', { department: 'Emerge' });
  const app = (await (await as(who)).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
  return { posting, app };
}

describe('application-tracking', () => {
  it('UT01 lists only the employee’s own applications under mine', async () => {
    const { app } = await applied();
    const mine = await (await as('E1')).get('/api/v1/applications?view=mine');
    expect(mine.body.items.map((i: { applicationId: string }) => i.applicationId)).toEqual([app]);
    expect((await (await as('E2')).get('/api/v1/applications?view=mine')).body.total).toBe(0);
  });

  it('UT02 lists the team’s applications for the manager', async () => {
    const { app } = await applied();
    const team = await (await as('M1')).get('/api/v1/applications?view=team');
    expect(team.body.items[0].applicationId).toBe(app);
    expect((await (await as('E1')).get('/api/v1/applications?view=team')).status).toBe(403);
  });

  it('UT03 lists the assigned HR’s applications', async () => {
    const { app } = await applied();
    expect((await (await as('H1')).get('/api/v1/applications?view=assigned')).body.items[0].applicationId).toBe(app);
    expect((await (await as('E1')).get('/api/v1/applications?view=assigned')).status).toBe(403);
    expect((await (await as('E1')).get('/api/v1/applications?view=nonsense')).status).toBe(400);
  });

  it('UT04 shows exactly one current stage, and the stage moves as the journey does', async () => {
    const { app } = await applied();
    const e1 = await as('E1');
    let body = (await e1.get(`/api/v1/applications/${app}`)).body;
    expect(body.stages.map((s: { name: string }) => s.name)).toEqual(['Applied', 'Manager review', 'Shortlist', 'Interviews', 'Selected', 'Transferred']);
    expect(states(body)).toEqual(['DONE', 'CURRENT', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(9) });
    body = (await e1.get(`/api/v1/applications/${app}`)).body;
    expect(states(body)).toEqual(['DONE', 'DONE', 'CURRENT', 'PENDING', 'PENDING', 'PENDING']);
    await shortlist(app);
    body = (await e1.get(`/api/v1/applications/${app}`)).body;
    expect(states(body)).toEqual(['DONE', 'DONE', 'DONE', 'CURRENT', 'PENDING', 'PENDING']);
  });

  it('UT05 names the reason when an application has ended', async () => {
    const { app } = await applied();
    await (await as('E1')).post(`/api/v1/applications/${app}/withdrawal`).send();
    const body = (await (await as('E1')).get(`/api/v1/applications/${app}`)).body;
    expect(body.statusLabel).toBe('Withdrawn');
    expect(states(body)).toEqual(['DONE', 'ENDED', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
  });

  it('UT06 says who the application is pending with', async () => {
    const { app } = await applied();
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.pendingWith).toEqual({ role: 'CURRENT_MANAGER', name: 'M1 Test' });
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(9) });
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.pendingWith).toEqual({ role: 'HIRING_MANAGER', name: 'M2 Test' });
    await shortlist(app);
    expect((await (await as('E1')).get(`/api/v1/applications/${app}`)).body.pendingWith).toEqual({ role: 'HR', name: 'H1 Test' });
  });

  it('UT07 never gives the rejection comment to the employee', async () => {
    const { app } = await applied();
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'REJECTED', comment: 'private reason' });
    const mine = await (await as('E1')).get('/api/v1/applications?view=mine');
    expect(JSON.stringify(mine.body)).not.toContain('private reason');
    expect(JSON.stringify((await (await as('E1')).get(`/api/v1/applications/${app}`)).body)).not.toContain('private reason');
  });

  it('UT08 returns 404 for a stranger', async () => {
    const { app } = await applied();
    expect((await (await as('E3')).get(`/api/v1/applications/${app}`)).status).toBe(404);
    expect((await (await as('E1')).get('/api/v1/applications/APP-424242')).status).toBe(404);
  });

  it('marks the manager stage skipped for a Bench employee', async () => {
    const { app } = await applied('B1');
    const body = (await (await as('B1')).get(`/api/v1/applications/${app}`)).body;
    expect(states(body)).toEqual(['DONE', 'SKIPPED', 'CURRENT', 'PENDING', 'PENDING', 'PENDING']);
  });

  it('composes the six stages for each status', () => {
    const progress = (status: string, extra = {}) => composeProgress({ status, manager_decision: null, is_bench: false, ...extra }).stages.map((s) => s.state);
    expect(progress('SELECTED')).toEqual(['DONE', 'DONE', 'DONE', 'DONE', 'CURRENT', 'PENDING']);
    expect(progress('TRANSFERRED')).toEqual(['DONE', 'DONE', 'DONE', 'DONE', 'DONE', 'DONE']);
    expect(progress('SHORTLISTED')).toEqual(['DONE', 'DONE', 'DONE', 'CURRENT', 'PENDING', 'PENDING']);
    expect(progress('NOT_SHORTLISTED')).toEqual(['DONE', 'DONE', 'ENDED', 'PENDING', 'PENDING', 'PENDING']);
    expect(progress('INTERVIEW_REJECTED')).toEqual(['DONE', 'DONE', 'DONE', 'ENDED', 'PENDING', 'PENDING']);
    expect(progress('MANAGER_REJECTED')).toEqual(['DONE', 'ENDED', 'PENDING', 'PENDING', 'PENDING', 'PENDING']);
    expect(progress('POSITION_FILLED', { manager_decision: 'APPROVED' })).toEqual(['DONE', 'DONE', 'ENDED', 'PENDING', 'PENDING', 'PENDING']);
    expect(progress('POSITION_FILLED', { manager_decision: 'APPROVED', shortlist_decision: 'SHORTLISTED' })).toEqual(['DONE', 'DONE', 'DONE', 'ENDED', 'PENDING', 'PENDING']);
  });
});
