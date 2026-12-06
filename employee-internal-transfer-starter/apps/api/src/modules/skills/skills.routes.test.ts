import { as, closeDb, resetDb, seedOrg } from '../../../test/helpers.js';

beforeEach(async () => { await resetDb(); await seedOrg(); });
afterAll(closeDb);

const admin = () => as('E900');

describe('skills-master-list', () => {
  it('UT01 lets the Super Administrator add a skill', async () => {
    const c = await admin();
    const res = await c.post('/api/v1/admin/skills').send({ name: 'zz-test-Rust' });
    expect(res.status).toBe(201);
    const list = await c.get('/api/v1/skills');
    expect(list.body.items.map((s: { name: string }) => s.name)).toContain('zz-test-Rust');
  });

  it('UT02 refuses a duplicate ignoring case and spacing', async () => {
    const c = await admin();
    await c.post('/api/v1/admin/skills').send({ name: 'zz-test-Go' });
    const dup = await c.post('/api/v1/admin/skills').send({ name: '  ZZ-TEST-go ' });
    expect(dup.status).toBe(409);
    expect(dup.body.code).toBe('SKILL_EXISTS');
  });

  it('UT03 hides a retired skill from the default list', async () => {
    const c = await admin();
    const made = await c.post('/api/v1/admin/skills').send({ name: 'zz-test-Perl' });
    await c.patch(`/api/v1/admin/skills/${made.body.id}`).send({ retired: true });
    const names = (r: { body: { items: { name: string }[] } }) => r.body.items.map((s) => s.name);
    expect(names(await c.get('/api/v1/skills'))).not.toContain('zz-test-Perl');
    expect(names(await c.get('/api/v1/skills?includeRetired=true'))).toContain('zz-test-Perl');
  });

  it('UT04 refuses writes from anyone else', async () => {
    const c = await as('H1');
    expect((await c.post('/api/v1/admin/skills').send({ name: 'zz-test-X' })).status).toBe(403);
  });

  it('UT05 renames a skill and keeps its id', async () => {
    const c = await admin();
    const made = await c.post('/api/v1/admin/skills').send({ name: 'zz-test-Old' });
    const renamed = await c.patch(`/api/v1/admin/skills/${made.body.id}`).send({ name: 'zz-test-New' });
    expect(renamed.status).toBe(200);
    expect(renamed.body).toMatchObject({ id: made.body.id, name: 'zz-test-New' });
  });

  it('validates input and unknown ids', async () => {
    const c = await admin();
    expect((await c.post('/api/v1/admin/skills').send({ name: '' })).status).toBe(400);
    expect((await c.patch('/api/v1/admin/skills/not-an-id').send({ retired: true })).status).toBe(404);
  });
});
