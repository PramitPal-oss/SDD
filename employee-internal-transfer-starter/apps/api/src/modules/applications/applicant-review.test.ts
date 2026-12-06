import { as, closeDb, openPosting, resetDb, seedOrg, daysFromNow, mkEmployee } from '../../../test/helpers.js';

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
});
