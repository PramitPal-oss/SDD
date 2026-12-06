import { as, closeDb, daysFromNow, openPosting, resetDb, seedOrg, sent, setFailMail } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

async function apply() {
  const posting = await openPosting('M2', { department: 'Emerge' });
  return (await (await as('E1')).post(`/api/v1/job-openings/${posting}/applications`).send()).body.applicationId as string;
}

describe('notifications', () => {
  it('UT01 and UT02 give the manager an in-app notice and an email when an employee applies', async () => {
    await apply();
    const m1 = await as('M1');
    const list = await m1.get('/api/v1/notifications');
    expect(list.body.total).toBe(1);
    expect(list.body.items[0]).toMatchObject({ type: 'APPLICATION_RECEIVED', read: false });
    expect(sent.map((m) => m.to)).toContain('m1@example.com');
    expect((await q('SELECT email_status FROM notifications WHERE recipient_id = (SELECT id FROM employees WHERE employee_code = $1)', ['M1']))[0]!.email_status).toBe('SENT');
  });

  it('UT03 still completes the action when the mail server is down, records the failure and tells HR in the app', async () => {
    setFailMail(true);
    const app = await apply();
    expect(app).toBe('APP-000001');
    const row = (await q(`SELECT email_status, email_error FROM notifications WHERE type = 'APPLICATION_RECEIVED'`))[0]!;
    expect(row).toMatchObject({ email_status: 'FAILED', email_error: 'SMTP unavailable' });
    expect((await (await as('M1')).get('/api/v1/notifications')).body.total).toBe(1);
    const h1 = await as('H1');
    expect((await h1.get('/api/v1/notifications')).body.items[0].type).toBe('EMAIL_FAILED');
    const failures = await h1.get('/api/v1/hr/notification-failures');
    expect(failures.body.total).toBe(1);
    expect(failures.body.items[0].error).toBe('SMTP unavailable');
    expect((await (await as('E1')).get('/api/v1/hr/notification-failures')).status).toBe(403);
  });

  it('UT04 lowers the unread count when a notice is read, and read-all clears it', async () => {
    const app = await apply();
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'APPROVED', releaseDate: daysFromNow(5) });
    const e1 = await as('E1');
    expect((await e1.get('/api/v1/notifications/unread-count')).body.count).toBe(1);
    const id = (await e1.get('/api/v1/notifications')).body.items[0].id;
    expect((await e1.post(`/api/v1/notifications/${id}/read`).send()).status).toBe(204);
    expect((await e1.get('/api/v1/notifications/unread-count')).body.count).toBe(0);
    expect((await e1.get('/api/v1/notifications?unread=true')).body.total).toBe(0);
    const m2 = await as('M2');
    expect((await m2.get('/api/v1/notifications/unread-count')).body.count).toBeGreaterThan(0);
    await m2.post('/api/v1/notifications/read-all').send();
    expect((await m2.get('/api/v1/notifications/unread-count')).body.count).toBe(0);
  });

  it('UT05 keeps the manager’s rejection comment out of the employee’s notice', async () => {
    const app = await apply();
    await (await as('M1')).post(`/api/v1/applications/${app}/manager-decision`).send({ decision: 'REJECTED', comment: 'Needed on the launch' });
    const e1 = (await (await as('E1')).get('/api/v1/notifications')).body.items[0];
    expect(e1.body).not.toMatch(/launch/);
    expect(JSON.stringify(sent)).not.toMatch(/launch/);
  });

  it('UT06 shows a person only their own notifications', async () => {
    await apply();
    const e1 = await as('E1');
    const m1Id = (await (await as('M1')).get('/api/v1/notifications')).body.items[0].id;
    expect((await e1.post(`/api/v1/notifications/${m1Id}/read`).send()).status).toBe(404);
    expect((await e1.post('/api/v1/notifications/not-an-id/read').send()).status).toBe(404);
    expect((await e1.get('/api/v1/notifications')).body.total).toBe(0);
  });

  it('UT07 sends a reminder to the manager only', async () => {
    const app = await apply();
    sent.length = 0;
    await (await as('H1')).post(`/api/v1/applications/${app}/reminders`).send();
    expect(sent.map((m) => m.to)).toEqual(['m1@example.com']);
  });

  it('UT08 lists failed emails only for the employees the HR user is assigned to', async () => {
    setFailMail(true);
    await apply();
    await q(`UPDATE employees SET hr_employee_id = (SELECT id FROM employees WHERE employee_code='V1') WHERE employee_code = 'M1'`);
    setFailMail(false);
    expect((await (await as('H1')).get('/api/v1/hr/notification-failures')).body.total).toBe(0);
    expect((await (await as('V1')).get('/api/v1/hr/notification-failures')).body.total).toBe(1);
  });
});
