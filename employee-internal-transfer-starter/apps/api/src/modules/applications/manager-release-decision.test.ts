import { as, closeDb, daysFromNow, openPosting, resetDb, seedOrg, sent } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';
import { setNow } from '../../lib/clock.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

async function applied() {
  const id = await openPosting('M2', { department: 'Emerge' });
  const e1 = await as('E1');
  const app = await e1.post(`/api/v1/job-openings/${id}/applications`).send();
  return { posting: id, app: app.body.applicationId as string, e1 };
}
const decide = async (who: string, app: string, body: object) => (await as(who)).post(`/api/v1/applications/${app}/manager-decision`).send(body);

describe('manager-release-decision', () => {
  it('UT01 approves with a release date and moves the application to HR', async () => {
    const { app } = await applied();
    const res = await decide('M1', app, { decision: 'APPROVED', releaseDate: daysFromNow(20) });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'MANAGER_APPROVED', releaseDate: daysFromNow(20) });
    const tos = sent.map((m) => m.to);
    expect(tos).toEqual(expect.arrayContaining(['e1@example.com', 'm2@example.com', 'h1@example.com']));
  });

  it('UT02 rejects with a comment, ending the application without telling the employee the comment', async () => {
    const { app, e1 } = await applied();
    const res = await decide('M1', app, { decision: 'REJECTED', comment: 'Critical project phase' });
    expect(res.body.status).toBe('MANAGER_REJECTED');
    const mine = await e1.get(`/api/v1/applications/${app}`);
    expect(mine.body.managerComment).toBeUndefined();
    expect(mine.body.statusLabel).toMatch(/not approved/i);
    expect(JSON.stringify(sent)).not.toContain('Critical project phase');
    const hr = await (await as('H1')).get(`/api/v1/applications/${app}`);
    expect(hr.body.managerComment).toBe('Critical project phase');
  });

  it('UT03 refuses anyone but the current manager', async () => {
    const { app } = await applied();
    expect((await decide('M2', app, { decision: 'APPROVED', releaseDate: daysFromNow(5) })).status).toBe(404);
    const e1 = await as('E1');
    expect((await e1.post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(5) })).status).toBe(403);
    expect((await decide('H1', app, { decision: 'APPROVED', releaseDate: daysFromNow(5) })).status).toBe(403);
  });

  it('UT04 lets the manager bring the release date earlier and tells three people', async () => {
    const { app } = await applied();
    await decide('M1', app, { decision: 'APPROVED', releaseDate: daysFromNow(20) });
    sent.length = 0;
    const res = await (await as('M1')).patch(`/api/v1/applications/${app}/release-date`).send({ releaseDate: daysFromNow(10) });
    expect(res.status).toBe(200);
    expect(res.body.releaseDate).toBe(daysFromNow(10));
    expect(sent.map((m) => m.to).sort()).toEqual(['e1@example.com', 'h1@example.com', 'm2@example.com']);
  });

  it('UT05 never lets the release date move later', async () => {
    const { app } = await applied();
    await decide('M1', app, { decision: 'APPROVED', releaseDate: daysFromNow(10) });
    const later = await (await as('M1')).patch(`/api/v1/applications/${app}/release-date`).send({ releaseDate: daysFromNow(20) });
    expect(later.status).toBe(422);
    expect(later.body.code).toBe('RELEASE_DATE_NOT_EARLIER');
    expect((await (await as('M1')).patch(`/api/v1/applications/${app}/release-date`).send({ releaseDate: daysFromNow(10) })).status).toBe(422);
  });

  it('UT06 lets HR remind the manager', async () => {
    const { app } = await applied();
    const res = await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send();
    expect(res.status).toBe(201);
    expect(sent.some((m) => m.to === 'm1@example.com' && /reminder/i.test(m.subject))).toBe(true);
    const bell = await (await as('M1')).get('/api/v1/notifications/unread-count');
    expect(bell.body.count).toBe(2);
  });

  it('UT07 allows a reminder only once every 5 days', async () => {
    const { app } = await applied();
    await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send();
    setNow(new Date(Date.now() + 3 * 86400_000));
    const early = await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send();
    expect(early.status).toBe(429);
    expect(early.body.code).toBe('REMINDER_TOO_SOON');
    setNow(new Date(Date.now() + 6 * 86400_000));
    expect((await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send()).status).toBe(201);
  });

  it('UT08 keeps the decisions on other applications independent', async () => {
    const { app } = await applied();
    await decide('M1', app, { decision: 'REJECTED', comment: 'no' });
    const second = await openPosting('M2', { department: 'Emerge', title: 'Another' });
    const again = await (await as('E1')).post(`/api/v1/job-openings/${second}/applications`).send();
    expect(again.status).toBe(201);
    expect((await q(`SELECT status FROM applications ORDER BY created_at`)).map((r) => r.status)).toEqual(['MANAGER_REJECTED', 'APPLIED']);
  });

  it('UT09 refuses a past release date and a missing comment', async () => {
    const { app } = await applied();
    const past = await decide('M1', app, { decision: 'APPROVED', releaseDate: daysFromNow(-1) });
    expect(past.status).toBe(400);
    expect((await decide('M1', app, { decision: 'REJECTED', comment: '' })).status).toBe(400);
    expect((await decide('M1', app, { decision: 'MAYBE' })).status).toBe(400);
  });

  it('refuses a second decision, a reminder once decided, and a reminder from someone who is not the HR', async () => {
    const { app } = await applied();
    expect((await (await as('E1')).post(`/api/v1/applications/${app}/reminders`).send()).status).toBe(403);
    await decide('M1', app, { decision: 'APPROVED', releaseDate: daysFromNow(5) });
    expect((await decide('M1', app, { decision: 'REJECTED', comment: 'x' })).body.code).toBe('NOT_PENDING_MANAGER');
    expect((await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send()).status).toBe(409);
  });

  it('lists pending decisions for the manager, ranked by match, and their history', async () => {
    const { app } = await applied();
    const m1 = await as('M1');
    expect((await m1.get('/api/v1/manager/decisions')).body.items[0]).toMatchObject({ applicationId: app });
    await decide('M1', app, { decision: 'REJECTED', comment: 'later' });
    expect((await m1.get('/api/v1/manager/decisions')).body.total).toBe(0);
    const hist = await m1.get('/api/v1/manager/decisions?scope=history');
    expect(hist.body.items[0]).toMatchObject({ managerComment: 'later' });
    expect((await (await as('E1')).get('/api/v1/manager/decisions')).status).toBe(403);
  });
});
