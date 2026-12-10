import { Router } from 'express';
import { q, withTx } from '../../db/pool.js';
import { AppError, conflict, forbidden, notFound, unprocessable } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { today } from '../../lib/clock.js';
import { actorOf } from '../../middleware/auth.js';
import type { Actor } from '../access/actor.js';
import { notify } from '../notifications/notifications.service.js';
import { closeExpiredPostings } from '../postings/postings.lifecycle.js';
import { audit, LIVE_STATUSES, REJECTED_STATUSES } from './applications.queries.js';
import { computeMatch, type SkillRef } from './match.js';

export const openingsRouter = Router();

async function employeeProfile(actor: Actor) {
  const skills = await q('SELECT skill_id FROM employee_skills WHERE employee_id = $1', [actor.id]);
  const e = (await q('SELECT total_experience_years, job_role_id FROM employees WHERE id = $1', [actor.id]))[0]!;
  return { skillIds: new Set<string>(skills.map((s) => s.skill_id)), experience: e.total_experience_years as number, jobRoleId: e.job_role_id as string };
}

/** Open postings the employee has not been rejected from, as the employee sees them. */
async function visibleOpenings(actor: Actor, onlyPublicId?: string) {
  const profile = await employeeProfile(actor);
  const rows = await q(
    `SELECT p.*, d.name AS department_name, l.name AS location_name, r.name AS role_name,
            COALESCE((SELECT json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name_key)
                        FROM job_posting_skills ps JOIN skills s ON s.id = ps.skill_id WHERE ps.posting_id = p.id AND ps.kind = 'MUST'), '[]') AS must_skills,
            COALESCE((SELECT json_agg(json_build_object('id', s.id, 'name', s.name) ORDER BY s.name_key)
                        FROM job_posting_skills ps JOIN skills s ON s.id = ps.skill_id WHERE ps.posting_id = p.id AND ps.kind = 'GOOD'), '[]') AS good_skills,
            EXISTS (SELECT 1 FROM applications a WHERE a.posting_id = p.id AND a.employee_id = $1 AND a.status = ANY($5)) AS applied
       FROM job_postings p
       JOIN departments d ON d.id = p.department_id JOIN locations l ON l.id = p.location_id JOIN job_roles r ON r.id = p.job_role_id
      WHERE p.status = 'OPEN' AND p.closing_date >= $2
        AND p.poster_id <> $1 AND p.hiring_manager_id <> $1
        AND NOT EXISTS (SELECT 1 FROM applications a WHERE a.posting_id = p.id AND a.employee_id = $1 AND a.status = ANY($3))
        AND NOT (p.department_id = $6 AND p.location_id = $7 AND p.job_role_id = $8)
        AND ($4::text IS NULL OR p.public_id = $4)`,
    [actor.id, today(), REJECTED_STATUSES, onlyPublicId ?? null, LIVE_STATUSES, actor.departmentId, actor.locationId, profile.jobRoleId]
  );
  return rows.map((p) => {
    const match = computeMatch({ mustHave: p.must_skills, goodToHave: p.good_skills, employeeSkillIds: profile.skillIds, employeeExperienceYears: profile.experience, minExperienceYears: p.min_experience_years });
    const mark = (list: SkillRef[]) => list.map((s) => ({ ...s, matched: profile.skillIds.has(s.id) }));
    return {
      row: p,
      item: {
        id: p.public_id, title: p.title, department: p.department_name, location: p.location_name, role: p.role_name, openings: p.openings,
        closingDate: p.closing_date, minExperienceYears: p.min_experience_years, maxExperienceYears: p.max_experience_years, description: p.description,
        matchPercent: match.percent, experienceMet: match.experienceMet, relocation: p.location_id !== actor.locationId,
        mustHaveSkills: mark(p.must_skills), goodToHaveSkills: mark(p.good_skills), missingMustHave: p.must_skills.length - match.mustMatched,
        applied: p.applied as boolean
      }
    };
  });
}

openingsRouter.get('/', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const { limit, offset } = paging(req);
  const all = (await visibleOpenings(actor)).map((o) => o.item)
    .sort((a, b) => b.matchPercent - a.matchPercent || a.closingDate.localeCompare(b.closingDate) || a.id.localeCompare(b.id));
  res.json({ items: all.slice(offset, offset + limit), total: all.length, canApply: actor.status === 'ACTIVE' });
});

openingsRouter.get('/:id', async (req, res) => {
  await closeExpiredPostings();
  const found = (await visibleOpenings(actorOf(req), String(req.params.id)))[0];
  if (!found) throw notFound('POSTING_NOT_FOUND', 'Posting not found.');
  res.json(found.item);
});

openingsRouter.post('/:id/applications', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  // Only active employees may apply; someone serving notice is leaving the organisation (BR-005.1).
  if (actor.status !== 'ACTIVE') throw forbidden('You cannot apply while serving notice.', 'NOT_ELIGIBLE');
  const publicId = String(req.params.id);
  const posting = (await q(`SELECT p.*, pl.name AS location_name FROM job_postings p JOIN locations pl ON pl.id = p.location_id WHERE p.public_id = $1 AND p.status <> 'DRAFT'`, [publicId]))[0];
  if (!posting) throw notFound('POSTING_NOT_FOUND', 'Posting not found.');
  if (posting.status !== 'OPEN') throw conflict('POSTING_NOT_OPEN', 'This posting is no longer open.');
  if (posting.poster_id === actor.id || posting.hiring_manager_id === actor.id) throw unprocessable('OWN_POSTING', 'You cannot apply to your own posting.');
  const profile = await employeeProfile(actor);
  if (posting.department_id === actor.departmentId && posting.location_id === actor.locationId && posting.job_role_id === profile.jobRoleId) {
    throw unprocessable('SAME_ASSIGNMENT', 'This posting matches your current department, location and role.');
  }
  const history = await q('SELECT posting_id, status FROM applications WHERE employee_id = $1', [actor.id]);
  if (history.some((a) => a.posting_id === posting.id && REJECTED_STATUSES.includes(a.status))) throw conflict('PREVIOUSLY_REJECTED', 'You cannot apply again to a posting you were rejected from.');
  if (history.some((a) => a.posting_id === posting.id && LIVE_STATUSES.includes(a.status))) throw conflict('ALREADY_APPLIED', 'You have already applied to this posting.');
  if (history.some((a) => LIVE_STATUSES.includes(a.status))) throw conflict('ACTIVE_APPLICATION_EXISTS', 'You have another active application. Withdraw it first.');

  const skills = await q(`SELECT s.id, s.name, ps.kind FROM job_posting_skills ps JOIN skills s ON s.id = ps.skill_id WHERE ps.posting_id = $1 ORDER BY s.name_key`, [posting.id]);
  const match = computeMatch({
    mustHave: skills.filter((s) => s.kind === 'MUST') as SkillRef[], goodToHave: skills.filter((s) => s.kind === 'GOOD') as SkillRef[],
    employeeSkillIds: profile.skillIds, employeeExperienceYears: profile.experience, minExperienceYears: posting.min_experience_years
  });
  const bench = actor.managerId === null;
  try {
    const created = await withTx(async (tx) => {
      const rows = await tx.q(
        `INSERT INTO applications (posting_id, employee_id, status, is_bench, match_percent, experience_met, relocation, matched_skills, missing_skills, manager_decision)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, public_id`,
        [posting.id, actor.id, bench ? 'MANAGER_APPROVED' : 'APPLIED', bench, match.percent, match.experienceMet, posting.location_id !== actor.locationId,
         JSON.stringify(match.matched), JSON.stringify(match.missing), bench ? 'SKIPPED' : null]
      );
      const app = rows[0]!;
      await audit(tx, actor.id, 'APPLIED', app.id, posting.id, { matchPercent: match.percent, bench });
      if (!bench) {
        await notify(tx, [{ recipientId: actor.managerId, type: 'APPLICATION_RECEIVED', title: `${actor.name} applied for ${posting.title}`,
          body: `${actor.name} has applied for "${posting.title}". Please approve with a release date, or reject.`, link: `/decisions/${app.public_id}` }]);
      } else {
        // A Bench employee needs no release, so they go straight to the hiring manager's shortlist (BR-007.9).
        await notify(tx, [{ recipientId: posting.hiring_manager_id, type: 'APPLICANT_RELEASED', title: `A new applicant for ${posting.title}`,
          body: `${actor.name} (on the Bench, available now) applied for "${posting.title}". Please shortlist for interview, or decline with a reason.`, link: `/postings/${posting.public_id}/applicants` }]);
      }
      return app;
    });
    res.status(201).json({ applicationId: created.public_id, status: bench ? 'MANAGER_APPROVED' : 'APPLIED', matchPercent: match.percent, experienceMet: match.experienceMet, bench });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new AppError(409, 'ACTIVE_APPLICATION_EXISTS', 'You have another active application. Withdraw it first.');
    throw error;
  }
});
