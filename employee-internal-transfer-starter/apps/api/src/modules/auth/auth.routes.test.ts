import { anon, as, closeDb, resetDb, seedOrg } from '../../../test/helpers.js';
import { q } from '../../db/pool.js';
import { setNow } from '../../lib/clock.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

describe('portal-authentication', () => {
  it('UT01 signs in a known active account and returns capabilities', async () => {
    const res = await anon().post('/api/v1/auth/session').send({ userId: 'user-m1' });
    expect(res.status).toBe(201);
    expect(res.headers['set-cookie']![0]).toMatch(/HttpOnly/);
    expect(res.body.capabilities).toEqual(expect.arrayContaining(['EMPLOYEE', 'MANAGER']));
  });

  it('UT02 refuses protected calls without a session', async () => {
    expect((await anon().get('/api/v1/me')).status).toBe(401);
    expect((await anon().get('/api/v1/skills')).status).toBe(401);
  });

  it('UT03 refuses an inactive account', async () => {
    await q(`UPDATE employees SET employment_status='INACTIVE' WHERE employee_code='E2'`);
    const res = await anon().post('/api/v1/auth/session').send({ userId: 'user-e2' });
    expect(res.status).toBe(403);
    expect(res.body.code).toBe('ACCOUNT_NOT_ACTIVE');
  });

  it('UT04 ends the session on sign-out', async () => {
    const c = await as('E1');
    expect((await c.get('/api/v1/auth/session')).status).toBe(200);
    expect((await c.delete('/api/v1/auth/session')).status).toBe(204);
    expect((await c.get('/api/v1/auth/session')).status).toBe(401);
  });

  it('UT05 allows sign-in while serving notice', async () => {
    await q(`UPDATE employees SET employment_status='SERVING_NOTICE' WHERE employee_code='E2'`);
    expect((await anon().post('/api/v1/auth/session').send({ userId: 'user-e2' })).status).toBe(201);
  });

  it('rejects an unknown account and a missing user id', async () => {
    expect((await anon().post('/api/v1/auth/session').send({ userId: 'nobody' })).status).toBe(404);
    const bad = await anon().post('/api/v1/auth/session').send({});
    expect(bad.status).toBe(400);
    expect(bad.body.errors[0].field).toBe('userId');
  });

  it('expires a session after its lifetime', async () => {
    const c = await as('E1');
    setNow(new Date(Date.now() + 9 * 3600_000));
    expect((await c.get('/api/v1/auth/session')).status).toBe(401);
  });

  it('lists accounts, searchable by name', async () => {
    const res = await anon().get('/api/v1/auth/accounts?q=M1');
    expect(res.status).toBe(200);
    expect(res.body.items.map((i: { userId: string }) => i.userId)).toContain('user-m1');
    expect(res.body.items.length).toBeLessThan(5);
  });
});
