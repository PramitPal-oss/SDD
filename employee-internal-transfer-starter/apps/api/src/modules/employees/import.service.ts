import { q, withTx, type Row } from '../../db/pool.js';
import { AppError } from '../../lib/errors.js';
import { skillKey } from '../skills/skills.routes.js';
import type { Column, RawRow } from './import.columns.js';
import { REQUIRED } from './import.columns.js';

export interface ImportIssue { row: number; field: string; code: string; message: string }

interface Parsed {
  row: number; code: string; first: string; last: string; email: string;
  departmentId: string; locationId: string; roleId: string;
  managerCode: string | null; hrCode: string | null; hrvpCode: string | null;
  skillIds: string[]; experience: number; status: 'ACTIVE' | 'SERVING_NOTICE' | 'INACTIVE';
  portalUserId: string; portalRoles: string[];
}

const PORTAL_ROLES = new Set(['CEO', 'CTO', 'HEAD_HR', 'HEAD_OPS']);
const LIVE = ['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS', 'SELECTED'];
const norm = (s: string) => s.trim().toLowerCase();

export async function validateRows(rows: RawRow[]): Promise<{ parsed: Parsed[]; issues: ImportIssue[] }> {
  const [departments, locations, roles, skills, reserved] = await Promise.all([
    q('SELECT id, code, name FROM departments'), q('SELECT id, code, name FROM locations'), q('SELECT id, code, name FROM job_roles'),
    q('SELECT id, name_key, retired FROM skills'),
    q(`SELECT e.employee_code, e.email, e.portal_user_id FROM employees e JOIN portal_roles p ON p.employee_id = e.id AND p.role = 'SUPER_ADMIN'`)
  ]);
  const byName = (list: Row[]) => new Map(list.flatMap((r) => [[norm(r.name), r.id], [norm(r.code), r.id]] as [string, string][]));
  const dept = byName(departments), loc = byName(locations), role = byName(roles);
  const skill = new Map(skills.map((s) => [s.name_key as string, s]));
  const issues: ImportIssue[] = [];
  const add = (row: number, field: string, code: string, message: string) => issues.push({ row, field, code, message });
  const parsed: Parsed[] = [];
  const seen = { code: new Map<string, number>(), email: new Map<string, number>(), user: new Map<string, number>() };
  const adminCodes = new Set(reserved.map((r) => norm(r.employee_code)));
  const adminEmails = new Set(reserved.map((r) => norm(r.email)));
  const adminUsers = new Set(reserved.map((r) => norm(r.portal_user_id)));

  for (const { rowNumber: n, cells: c } of rows) {
    for (const col of REQUIRED) if (!c[col]) add(n, col, 'REQUIRED', `${col} is required.`);
    const code = c['Employee Code'];
    const email = c['Email'];
    if (code) {
      if (seen.code.has(norm(code))) add(n, 'Employee Code', 'DUPLICATE', `Employee code ${code} is repeated (first on row ${seen.code.get(norm(code))}).`);
      else seen.code.set(norm(code), n);
      if (adminCodes.has(norm(code))) add(n, 'Employee Code', 'RESERVED', `${code} belongs to the Super Administrator and cannot be imported.`);
    }
    if (email) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) add(n, 'Email', 'INVALID', 'Email is not valid.');
      else if (seen.email.has(norm(email))) add(n, 'Email', 'DUPLICATE', `Email ${email} is repeated (first on row ${seen.email.get(norm(email))}).`);
      else seen.email.set(norm(email), n);
      if (adminEmails.has(norm(email))) add(n, 'Email', 'RESERVED', 'This email belongs to the Super Administrator.');
    }
    const departmentId = c['Department'] ? dept.get(norm(c['Department'])) : undefined;
    const locationId = c['Location'] ? loc.get(norm(c['Location'])) : undefined;
    const roleId = c['Role'] ? role.get(norm(c['Role'])) : undefined;
    if (c['Department'] && !departmentId) add(n, 'Department', 'UNKNOWN_DEPARTMENT', `Unknown department "${c['Department']}".`);
    if (c['Location'] && !locationId) add(n, 'Location', 'UNKNOWN_LOCATION', `Unknown location "${c['Location']}".`);
    if (c['Role'] && !roleId) add(n, 'Role', 'UNKNOWN_ROLE', `Unknown role "${c['Role']}".`);

    const skillIds: string[] = [];
    for (const name of c['Skills'].split(/[;,]/).map((s) => s.trim()).filter(Boolean)) {
      const found = skill.get(skillKey(name));
      if (!found) add(n, 'Skills', 'UNKNOWN_SKILL', `Skill "${name}" is not in the skills master list.`);
      else if (found.retired) add(n, 'Skills', 'SKILL_RETIRED', `Skill "${name}" has been retired.`);
      else if (!skillIds.includes(found.id)) skillIds.push(found.id);
    }

    const exp = Number(c['Total Experience']);
    if (c['Total Experience'] && (!Number.isFinite(exp) || exp < 0 || exp > 60)) add(n, 'Total Experience', 'INVALID', 'Total Experience must be a number of years between 0 and 60.');
    const status = c['Employment Status'].toUpperCase().replace(/[\s-]+/g, '_');
    if (c['Employment Status'] && !['ACTIVE', 'SERVING_NOTICE', 'INACTIVE'].includes(status)) add(n, 'Employment Status', 'INVALID', 'Employment Status must be ACTIVE, SERVING_NOTICE or INACTIVE.');

    const portalUserId = c['Portal User ID'] || (code ? `user-${norm(code)}` : '');
    if (portalUserId) {
      if (seen.user.has(norm(portalUserId))) add(n, 'Portal User ID', 'DUPLICATE', `Portal user ${portalUserId} is repeated.`);
      else seen.user.set(norm(portalUserId), n);
      if (adminUsers.has(norm(portalUserId))) add(n, 'Portal User ID', 'RESERVED', 'This portal user belongs to the Super Administrator.');
    }
    const portalRoles = c['Portal Roles'].split(/[;,]/).map((s) => s.trim().toUpperCase().replace(/\s+/g, '_')).filter(Boolean);
    for (const r of portalRoles) if (!PORTAL_ROLES.has(r)) add(n, 'Portal Roles', 'INVALID', `Unknown portal role "${r}". Use CEO, CTO, HEAD_HR or HEAD_OPS.`);

    parsed.push({
      row: n, code, first: c['First Name'], last: c['Last Name'], email, departmentId: departmentId ?? '', locationId: locationId ?? '', roleId: roleId ?? '',
      managerCode: c['Reporting Manager'] || null, hrCode: c['Assigned HR'] || null, hrvpCode: c['HR Vice President'] || null,
      skillIds, experience: exp, status: status as Parsed['status'], portalUserId, portalRoles
    });
  }

  // Relationships: every named person must be in the file.
  const byCode = new Map(parsed.map((p) => [norm(p.code), p]));
  const named = new Set<string>();
  for (const p of parsed) {
    if (p.managerCode) {
      if (!byCode.has(norm(p.managerCode))) add(p.row, 'Reporting Manager', 'UNKNOWN_EMPLOYEE', `Reporting manager ${p.managerCode} is not in the file.`);
      else if (norm(p.managerCode) === norm(p.code)) add(p.row, 'Reporting Manager', 'INVALID', 'An employee cannot report to themselves.');
    }
    for (const [field, value] of [['Assigned HR', p.hrCode], ['HR Vice President', p.hrvpCode]] as const) {
      if (!value) continue;
      if (!byCode.has(norm(value))) add(p.row, field, 'UNKNOWN_EMPLOYEE', `${field} ${value} is not in the file.`);
      else named.add(`${field}|${norm(value)}`);
    }
  }
  // A reporting loop would make "current manager" meaningless.
  for (const p of parsed) {
    const chain = new Set<string>([norm(p.code)]);
    let next = p.managerCode ? byCode.get(norm(p.managerCode)) : undefined;
    while (next) {
      if (chain.has(norm(next.code))) { add(p.row, 'Reporting Manager', 'INVALID', 'The reporting line loops back on itself.'); break; }
      chain.add(norm(next.code));
      next = next.managerCode ? byCode.get(norm(next.managerCode)) : undefined;
    }
  }
  // Assigned HR is always present, except for the people who are themselves a department's HR Vice President.
  const hrvps = new Set(parsed.map((p) => p.hrvpCode).filter(Boolean).map((c) => norm(c!)));
  for (const p of parsed) if (!p.hrCode && !hrvps.has(norm(p.code))) add(p.row, 'Assigned HR', 'REQUIRED', 'Assigned HR is required.');

  // One HR per department and location, one HR Vice President per department.
  const hrUsers = new Set(parsed.map((p) => p.hrCode).filter(Boolean).map((c) => norm(c!)));
  const pairs = new Map<string, { hr: string; row: number }>();
  const vps = new Map<string, { hrvp: string; row: number }>();
  for (const p of parsed) {
    if (!p.departmentId || !p.locationId) continue;
    if (p.hrCode && !hrUsers.has(norm(p.code))) {
      const key = `${p.departmentId}|${p.locationId}`;
      const prior = pairs.get(key);
      if (prior && prior.hr !== norm(p.hrCode)) add(p.row, 'Assigned HR', 'HR_ASSIGNMENT_CONFLICT', `Department and location already have ${prior.hr.toUpperCase()} as HR (row ${prior.row}); this row names ${p.hrCode}.`);
      else if (!prior) pairs.set(key, { hr: norm(p.hrCode), row: p.row });
    }
    if (p.hrvpCode) {
      const prior = vps.get(p.departmentId);
      if (prior && prior.hrvp !== norm(p.hrvpCode)) add(p.row, 'HR Vice President', 'HR_ASSIGNMENT_CONFLICT', `Department already has ${prior.hrvp.toUpperCase()} as HR Vice President (row ${prior.row}); this row names ${p.hrvpCode}.`);
      else if (!prior) vps.set(p.departmentId, { hrvp: norm(p.hrvpCode), row: p.row });
    }
  }
  return { parsed, issues };
}

export interface ImportResult { imported: number; created: number; updated: number; madeInactive: number; benchCount: number }

export async function importEmployees(rows: RawRow[], actorId: string): Promise<ImportResult> {
  const { parsed, issues } = await validateRows(rows);
  if (issues.length) {
    const codes = new Set(issues.map((i) => i.code));
    const only = codes.size === 1 ? [...codes][0]! : '';
    const code = ['UNKNOWN_SKILL', 'SKILL_RETIRED', 'HR_ASSIGNMENT_CONFLICT'].includes(only) ? only : 'IMPORT_VALIDATION_FAILED';
    throw new AppError(422, code, `The file was rejected: ${issues.length} problem${issues.length === 1 ? '' : 's'} found. Nothing was imported.`, issues);
  }

  return withTx(async (tx) => {
    const existing = new Map((await tx.q('SELECT id, employee_code FROM employees')).map((e) => [norm(e.employee_code), e.id as string]));
    const admins = new Set((await tx.q(`SELECT employee_id FROM portal_roles WHERE role = 'SUPER_ADMIN'`)).map((r) => r.employee_id as string));
    const ids = new Map<string, string>();
    let created = 0, updated = 0;

    for (const p of parsed) {
      const known = existing.get(norm(p.code));
      if (known) {
        await tx.q(
          `UPDATE employees SET first_name=$2, last_name=$3, email=$4, department_id=$5, location_id=$6, job_role_id=$7,
                  total_experience_years=$8, employment_status=$9, portal_user_id=$10, updated_at=now() WHERE id=$1`,
          [known, p.first, p.last, p.email, p.departmentId, p.locationId, p.roleId, p.experience, p.status, p.portalUserId]);
        ids.set(norm(p.code), known); updated++;
      } else {
        const r = await tx.q(
          `INSERT INTO employees (employee_code, first_name, last_name, email, department_id, location_id, job_role_id,
                                  total_experience_years, employment_status, portal_user_id)
           VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id`,
          [p.code, p.first, p.last, p.email, p.departmentId, p.locationId, p.roleId, p.experience, p.status, p.portalUserId]);
        ids.set(norm(p.code), r[0]!.id); created++;
      }
    }
    const idOf = (code: string | null) => (code ? ids.get(norm(code)) ?? null : null);
    for (const p of parsed) {
      const id = ids.get(norm(p.code))!;
      await tx.q('UPDATE employees SET manager_id = $2, hr_employee_id = $3 WHERE id = $1', [id, idOf(p.managerCode), idOf(p.hrCode)]);
      await tx.q('DELETE FROM employee_skills WHERE employee_id = $1', [id]);
      for (const s of p.skillIds) await tx.q('INSERT INTO employee_skills VALUES ($1, $2)', [id, s]);
      await tx.q(`DELETE FROM portal_roles WHERE employee_id = $1 AND role <> 'SUPER_ADMIN'`, [id]);
      for (const r of p.portalRoles) await tx.q('INSERT INTO portal_roles VALUES ($1, $2)', [id, r]);
    }

    // Rebuild who serves which department and location, and each department's HR Vice President.
    await tx.q('DELETE FROM hr_assignments'); await tx.q('DELETE FROM department_hrvp');
    const hrUsers = new Set(parsed.map((p) => p.hrCode).filter(Boolean).map((c) => norm(c!)));
    for (const p of parsed) {
      if (p.hrCode && !hrUsers.has(norm(p.code))) {
        await tx.q('INSERT INTO hr_assignments VALUES ($1,$2,$3) ON CONFLICT DO NOTHING', [p.departmentId, p.locationId, idOf(p.hrCode)]);
      }
      if (p.hrvpCode) await tx.q('INSERT INTO department_hrvp VALUES ($1,$2) ON CONFLICT DO NOTHING', [p.departmentId, idOf(p.hrvpCode)]);
    }

    // Anyone not in the file is treated as inactive (BR-001.8), except the Super Administrator.
    const keep = [...ids.values(), ...admins];
    const gone = await tx.q(`UPDATE employees SET employment_status = 'INACTIVE', updated_at = now()
                              WHERE id <> ALL($1) AND employment_status <> 'INACTIVE' RETURNING id`, [keep]);
    const inactive = (await tx.q(`SELECT id FROM employees WHERE employment_status = 'INACTIVE' AND id <> ALL($1)`, [[...admins]])).map((r) => r.id);
    await tx.q(`UPDATE applications SET status='EMPLOYEE_LEFT', ended_at=now() WHERE employee_id = ANY($1) AND status = ANY($2)`, [inactive, LIVE]);
    // A posting whose owner left or moved waits for HR to reassign it (BR-004.10).
    await tx.q(`UPDATE job_postings p SET needs_reassignment = true
                 WHERE p.status IN ('DRAFT','OPEN')
                   AND EXISTS (SELECT 1 FROM employees e WHERE e.id = p.poster_id AND (e.employment_status = 'INACTIVE' OR e.department_id <> p.department_id))`);
    await tx.q(`INSERT INTO audit_events (actor_id, action, detail) VALUES ($1, 'EMPLOYEE_IMPORT', $2)`,
      [actorId, JSON.stringify({ imported: parsed.length, created, updated, madeInactive: gone.length })]);
    return { imported: parsed.length, created, updated, madeInactive: gone.length, benchCount: parsed.filter((p) => !p.managerCode).length };
  });
}

export type { Column };
