import { q, type Row } from '../../db/pool.js';
import type { Actor } from '../access/actor.js';

const SELECT = `
  SELECT p.*, d.name AS department_name, l.name AS location_name, r.name AS role_name,
         po.employee_code AS poster_code, po.first_name || ' ' || po.last_name AS poster_name,
         hm.employee_code AS hm_code, hm.first_name || ' ' || hm.last_name AS hm_name,
         COALESCE((SELECT json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name_key)
                     FROM job_posting_skills ps JOIN skills s ON s.id = ps.skill_id WHERE ps.posting_id = p.id AND ps.kind = 'MUST'), '[]') AS must_skills,
         COALESCE((SELECT json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name_key)
                     FROM job_posting_skills ps JOIN skills s ON s.id = ps.skill_id WHERE ps.posting_id = p.id AND ps.kind = 'GOOD'), '[]') AS good_skills
    FROM job_postings p
    JOIN departments d ON d.id = p.department_id
    JOIN locations l ON l.id = p.location_id
    JOIN job_roles r ON r.id = p.job_role_id
    JOIN employees po ON po.id = p.poster_id
    JOIN employees hm ON hm.id = p.hiring_manager_id`;

export const findPostingRows = (where: string, params: unknown[], tail = ''): Promise<Row[]> => q(`${SELECT} WHERE ${where} ${tail}`, params);
export const findPosting = async (publicId: string): Promise<Row | undefined> => (await findPostingRows('p.public_id = $1', [publicId]))[0];

export function shapePosting(r: Row) {
  return {
    id: r.public_id, title: r.title, department: r.department_name, location: r.location_name, role: r.role_name,
    openings: r.openings, minExperienceYears: r.min_experience_years, maxExperienceYears: r.max_experience_years,
    mustHaveSkills: r.must_skills, goodToHaveSkills: r.good_skills, description: r.description, closingDate: r.closing_date,
    status: r.status, closedReason: r.closed_reason, needsReassignment: r.needs_reassignment,
    postedBy: { employeeCode: r.poster_code, name: r.poster_name },
    hiringManager: { employeeCode: r.hm_code, name: r.hm_name },
    publishedAt: r.published_at, createdAt: r.created_at
  };
}

/** Does this HR user serve the department of the posting? */
export const hrServesDepartment = async (hrId: string, departmentId: string): Promise<boolean> =>
  (await q('SELECT 1 FROM hr_assignments WHERE hr_employee_id = $1 AND department_id = $2 LIMIT 1', [hrId, departmentId])).length > 0;

/** Poster, hiring manager, or an HR user serving the department may see a posting that is not yet public. */
export async function canManagePosting(actor: Actor, posting: Row): Promise<boolean> {
  if (posting.poster_id === actor.id || posting.hiring_manager_id === actor.id) return true;
  return actor.isHr && (await hrServesDepartment(actor.id, posting.department_id));
}
