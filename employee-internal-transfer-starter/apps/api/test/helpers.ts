import request from 'supertest';
import { app } from '../src/app.js';
import { db, q } from '../src/db/pool.js';
import { setNow } from '../src/lib/clock.js';
import { setMailer, type Mail } from '../src/modules/notifications/mailer.js';

export const sent: Mail[] = [];
export let failMail = false;
export const setFailMail = (value: boolean) => { failMail = value; };

/** Empties everything the journey writes and keeps reference data, skills and the Super Administrator. */
export async function resetDb(): Promise<void> {
  await db.query(`TRUNCATE audit_events, notifications, application_reminders, interview_rounds, applications,
    job_posting_skills, job_postings, sessions, employee_skills, hr_assignments, department_hrvp RESTART IDENTITY CASCADE`);
  await db.query(`ALTER SEQUENCE job_posting_number_seq RESTART WITH 1`);
  await db.query(`ALTER SEQUENCE application_number_seq RESTART WITH 1`);
  await db.query(`DELETE FROM portal_roles WHERE employee_id NOT IN (SELECT id FROM employees WHERE employee_code = 'E900')`);
  await db.query(`UPDATE employees SET manager_id = NULL, hr_employee_id = NULL`);
  await db.query(`DELETE FROM employees WHERE employee_code <> 'E900'`);
  await db.query(`DELETE FROM skills WHERE name_key LIKE 'zz-test-%'`);
  sent.length = 0;
  failMail = false;
  setNow(null);
  setMailer({
    async send(mail) {
      if (failMail) throw new Error('SMTP unavailable');
      sent.push(mail);
    }
  });
}

export async function lookup(table: string, code: string): Promise<string> {
  const rows = await q(`SELECT id FROM ${table} WHERE code = $1`, [code]);
  return rows[0]!.id;
}
export const skillId = async (name: string): Promise<string> =>
  (await q('SELECT id FROM skills WHERE name_key = $1', [name.toLowerCase()]))[0]!.id;
export const empId = async (code: string): Promise<string> =>
  (await q('SELECT id FROM employees WHERE employee_code = $1', [code]))[0]!.id;

export interface NewEmployee {
  code: string; first?: string; last?: string; dept?: string; loc?: string; role?: string;
  manager?: string | null; hr?: string | null; exp?: number; status?: string; skills?: string[]; portalRoles?: string[];
}

/** Inserts one employee directly. Managers and HR are given by employee code and must already exist. */
export async function mkEmployee(e: NewEmployee): Promise<string> {
  const rows = await q(
    `INSERT INTO employees (employee_code, first_name, last_name, email, department_id, location_id, job_role_id,
                            manager_id, hr_employee_id, total_experience_years, employment_status, portal_user_id)
     VALUES ($1,$2,$3,$4,
       (SELECT id FROM departments WHERE code=$5), (SELECT id FROM locations WHERE code=$6), (SELECT id FROM job_roles WHERE code=$7),
       (SELECT id FROM employees WHERE employee_code=$8), (SELECT id FROM employees WHERE employee_code=$9),
       $10,$11,$12) RETURNING id`,
    [e.code, e.first ?? e.code, e.last ?? 'Test', `${e.code.toLowerCase()}@example.com`, e.dept ?? 'DATALABS', e.loc ?? 'BENGALURU',
     e.role ?? 'SOFTWARE_ENGINEER', e.manager ?? null, e.hr ?? null, e.exp ?? 5, e.status ?? 'ACTIVE', `user-${e.code.toLowerCase()}`]
  );
  const id = rows[0]!.id as string;
  for (const s of e.skills ?? []) await q('INSERT INTO employee_skills VALUES ($1,$2)', [id, await skillId(s)]);
  for (const r of e.portalRoles ?? []) await q('INSERT INTO portal_roles VALUES ($1,$2)', [id, r]);
  return id;
}

export const serves = (hr: string, dept: string, loc: string) =>
  q(`INSERT INTO hr_assignments VALUES ((SELECT id FROM departments WHERE code=$1),(SELECT id FROM locations WHERE code=$2),(SELECT id FROM employees WHERE employee_code=$3))
     ON CONFLICT (department_id, location_id) DO UPDATE SET hr_employee_id = EXCLUDED.hr_employee_id`, [dept, loc, hr]);
export const hrvpOf = (hrvp: string, dept: string) =>
  q(`INSERT INTO department_hrvp VALUES ((SELECT id FROM departments WHERE code=$1),(SELECT id FROM employees WHERE employee_code=$2))
     ON CONFLICT (department_id) DO UPDATE SET hrvp_employee_id = EXCLUDED.hrvp_employee_id`, [dept, hrvp]);

/**
 * The standard test organisation:
 *   V1  HR Vice President (HR dept, Bengaluru) — HRVP of Data Labs and Emerge
 *   H1  HR user (HR dept, Bengaluru), serves Data Labs/Bengaluru and Emerge/Bengaluru; own HR is V1
 *   M1  manager, Data Labs   ── E1 (Java, SQL, 5y), E2 (no skills, 2y)
 *   M2  manager, Emerge      ── E3 (React, 3y)
 *   B1  on the Bench, Emerge (Java)
 */
export async function seedOrg(): Promise<void> {
  await mkEmployee({ code: 'V1', dept: 'HR', role: 'HR_VICE_PRESIDENT', exp: 15 });
  await mkEmployee({ code: 'H1', dept: 'HR', role: 'HR_BUSINESS_PARTNER', manager: 'V1', hr: 'V1', exp: 8 });
  await mkEmployee({ code: 'M1', dept: 'DATALABS', role: 'ENGINEERING_MANAGER', manager: 'V1', hr: 'H1', exp: 12, skills: ['Java', 'Project Management'] });
  await mkEmployee({ code: 'M2', dept: 'EMERGE', role: 'ENGINEERING_MANAGER', manager: 'V1', hr: 'H1', exp: 11 });
  await mkEmployee({ code: 'E1', dept: 'DATALABS', manager: 'M1', hr: 'H1', exp: 5, skills: ['Java', 'SQL'] });
  await mkEmployee({ code: 'E2', dept: 'DATALABS', manager: 'M1', hr: 'H1', exp: 2 });
  await mkEmployee({ code: 'E3', dept: 'EMERGE', manager: 'M2', hr: 'H1', exp: 3, skills: ['React'] });
  await mkEmployee({ code: 'B1', dept: 'EMERGE', manager: null, hr: 'H1', exp: 4, skills: ['Java'] });
  await serves('H1', 'DATALABS', 'BENGALURU');
  await serves('H1', 'EMERGE', 'BENGALURU');
  await hrvpOf('V1', 'DATALABS');
  await hrvpOf('V1', 'EMERGE');
  await hrvpOf('V1', 'HR');
}

/** A signed-in client for the person with this employee code. */
export async function as(code: string) {
  const agent = request.agent(app);
  const res = await agent.post('/api/v1/auth/session').send({ userId: code === 'E900' ? 'local-super-admin' : `user-${code.toLowerCase()}` });
  if (res.status !== 201) throw new Error(`could not sign in as ${code}: ${res.status} ${JSON.stringify(res.body)}`);
  return agent;
}
export const anon = () => request(app);

export const daysFromNow = (n: number): string => {
  const d = new Date(); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10);
};

/** Creates and publishes a posting through the API, as the given poster. */
export async function openPosting(poster: string, overrides: Record<string, unknown> = {}): Promise<string> {
  const c = await as(poster);
  const body = {
    title: 'Senior Java Engineer', department: 'Data Labs', location: 'Bengaluru', role: 'SENIOR_ENGINEER', openings: 1,
    minExperienceYears: 3, maxExperienceYears: 10, mustHaveSkills: ['Java', 'SQL'], goodToHaveSkills: ['Python'],
    description: 'Build data services.', closingDate: daysFromNow(30), ...overrides
  };
  const created = await c.post('/api/v1/job-postings').send(body);
  if (created.status !== 201) throw new Error(`create posting failed: ${created.status} ${JSON.stringify(created.body)}`);
  const published = await c.post(`/api/v1/job-postings/${created.body.id}/publish`).send();
  if (published.status !== 200) throw new Error(`publish failed: ${published.status} ${JSON.stringify(published.body)}`);
  return created.body.id as string;
}

/** The posting's hiring manager shortlists a released application, so HR can interview (BR-007.9). */
export async function shortlist(app: string): Promise<void> {
  const row = (await q(`SELECT hm.employee_code FROM applications a JOIN job_postings p ON p.id = a.posting_id
                         JOIN employees hm ON hm.id = p.hiring_manager_id WHERE a.public_id = $1`, [app]))[0];
  const res = await (await as(row!.employee_code as string)).post(`/api/v1/applications/${app}/shortlist-decision`).send({ decision: 'SHORTLISTED' });
  if (res.status !== 200) throw new Error(`could not shortlist ${app}: ${res.status} ${JSON.stringify(res.body)}`);
}

export const closeDb = () => db.end();
