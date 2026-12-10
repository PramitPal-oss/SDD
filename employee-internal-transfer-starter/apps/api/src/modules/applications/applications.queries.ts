import { q, type Row } from '../../db/pool.js';
import type { Actor } from '../access/actor.js';

export const LIVE_STATUSES = ['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS', 'SELECTED'];
export const REJECTED_STATUSES = ['MANAGER_REJECTED', 'NOT_SHORTLISTED', 'INTERVIEW_REJECTED'];

const SELECT = `
  SELECT a.*, p.public_id AS posting_public_id, p.title AS posting_title, p.openings, p.status AS posting_status,
         p.hiring_manager_id, p.department_id AS posting_department_id, p.location_id AS posting_location_id,
         pd.name AS posting_department, pl.name AS posting_location, pr.name AS posting_role,
         e.employee_code, e.first_name || ' ' || e.last_name AS employee_name, e.email AS employee_email,
         e.manager_id AS employee_manager_id, e.total_experience_years AS employee_experience,
         (SELECT COALESCE(json_agg(sk.name ORDER BY sk.name_key), '[]') FROM employee_skills es JOIN skills sk ON sk.id = es.skill_id WHERE es.employee_id = e.id) AS employee_skills, e.department_id AS employee_department_id, e.employment_status AS employee_status,
         ed.name AS employee_department, el.name AS employee_location,
         hr.hr_id AS hr_id, mg.first_name || ' ' || mg.last_name AS manager_name, mg.employee_code AS manager_code,
         hm.first_name || ' ' || hm.last_name AS hiring_manager_name,
         hrn.first_name || ' ' || hrn.last_name AS hr_name
    FROM applications a
    JOIN job_postings p ON p.id = a.posting_id
    JOIN departments pd ON pd.id = p.department_id
    JOIN locations pl ON pl.id = p.location_id
    JOIN job_roles pr ON pr.id = p.job_role_id
    JOIN employees e ON e.id = a.employee_id
    JOIN departments ed ON ed.id = e.department_id
    JOIN locations el ON el.id = e.location_id
    JOIN employee_effective_hr hr ON hr.employee_id = e.id
    JOIN employees hm ON hm.id = p.hiring_manager_id
    LEFT JOIN employees mg ON mg.id = e.manager_id
    LEFT JOIN employees hrn ON hrn.id = hr.hr_id`;

export const findApplicationRows = (where: string, params: unknown[], tail = ''): Promise<Row[]> => q(`${SELECT} WHERE ${where} ${tail}`, params);
export const findApplication = async (publicId: string): Promise<Row | undefined> => (await findApplicationRows('a.public_id = $1', [publicId]))[0];

/** "12 Dec 2026" from "2026-12-12". */
export const humanDate = (iso: string) => {
  const [y, m, d] = iso.split('-').map(Number);
  return `${d} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][m! - 1]} ${y}`;
};
export const statusLabelOf = (a: Row): string =>
  a.status === 'SELECTED' && a.effective_date ? `Selected — joining on ${humanDate(String(a.effective_date))}` : STATUS_LABEL[a.status]!;

/** How the signed-in person is connected to an application (BRD-012). */
export interface Relations { employee: boolean; currentManager: boolean; hiringManager: boolean; hr: boolean }

export function relationsOf(actor: Actor, a: Row): Relations {
  return {
    employee: a.employee_id === actor.id,
    currentManager: a.employee_manager_id === actor.id,
    // The hiring manager only sees applicants the current manager released, or who are on the Bench.
    hiringManager: a.hiring_manager_id === actor.id && ['APPROVED', 'SKIPPED'].includes(a.manager_decision),
    hr: a.hr_id === actor.id
  };
}
export const canSee = (r: Relations): boolean => r.employee || r.currentManager || r.hiringManager || r.hr;

export const STATUS_LABEL: Record<string, string> = {
  APPLIED: 'Applied — with the current manager',
  MANAGER_APPROVED: 'Released — with the hiring manager for shortlisting',
  SHORTLISTED: 'Shortlisted for interview',
  IN_INTERVIEWS: 'In interviews',
  SELECTED: 'Selected',
  TRANSFERRED: 'Transferred',
  MANAGER_REJECTED: 'Not approved by the current manager',
  NOT_SHORTLISTED: 'Not shortlisted for interview',
  INTERVIEW_REJECTED: 'Not selected after interview',
  WITHDRAWN: 'Withdrawn',
  POSITION_FILLED: 'Position filled',
  POSTING_CLOSED: 'Posting closed',
  POSTING_WITHDRAWN: 'Posting withdrawn',
  EMPLOYEE_LEFT: 'Employee left'
};

export function shapeApplication(a: Row, rel: Relations) {
  const label = statusLabelOf(a);
  return {
    applicationId: a.public_id,
    status: a.status,
    statusLabel: label,
    posting: { id: a.posting_public_id, title: a.posting_title, department: a.posting_department, location: a.posting_location, role: a.posting_role },
    employee: { employeeCode: a.employee_code, name: a.employee_name, department: a.employee_department, location: a.employee_location, benched: a.is_bench },
    matchPercent: a.match_percent,
    experienceMet: a.experience_met,
    relocation: a.relocation,
    matchedSkills: a.matched_skills,
    missingSkills: a.missing_skills,
    appliedAt: a.created_at,
    releaseDate: a.release_date,
    effectiveDate: a.effective_date,
    managerDecision: a.manager_decision,
    decidedAt: a.decided_at,
    // The comment is for management and HR. The employee only learns that the manager did not approve (BR-006.3).
    ...(a.manager_comment && (rel.currentManager || rel.hr) ? { managerComment: a.manager_comment } : {}),
    shortlistDecision: a.shortlist_decision,
    // The decline reason is for the hiring manager and HR. The employee only learns they were not shortlisted (BR-007.7).
    ...(a.shortlist_reason && (rel.hiringManager || rel.hr) ? { shortlistReason: a.shortlist_reason } : {}),
    blockedReason: a.blocked_reason,
    endedAt: a.ended_at,
    transferredAt: a.transferred_at
  };
}

export const audit = (tx: { q: (sql: string, params?: unknown[]) => Promise<Row[]> }, actorId: string | null, action: string, applicationId: string | null, postingId: string | null, detail: object = {}) =>
  tx.q('INSERT INTO audit_events (actor_id, action, application_id, posting_id, detail) VALUES ($1,$2,$3,$4,$5)', [actorId, action, applicationId, postingId, JSON.stringify(detail)]);
