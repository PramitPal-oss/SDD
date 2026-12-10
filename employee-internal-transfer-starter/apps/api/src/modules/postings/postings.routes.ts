import { Router } from 'express';
import { z } from 'zod';
import { q, withTx, type Tx } from '../../db/pool.js';
import { AppError, conflict, forbidden, notFound, parse, unprocessable } from '../../lib/errors.js';
import { findReference } from '../../lib/lookups.js';
import { paging } from '../../lib/paging.js';
import { today } from '../../lib/clock.js';
import { actorOf } from '../../middleware/auth.js';
import type { Actor } from '../access/actor.js';
import { notify } from '../notifications/notifications.service.js';
import { ENDABLE, closeExpiredPostings, endApplicationsOnPosting } from './postings.lifecycle.js';
import { canManagePosting, findPosting, findPostingRows, hrServesDepartment, shapePosting } from './postings.queries.js';

export const postingsRouter = Router();

const dateString = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.');
export const postingInput = z.object({
  // The posting is named by its role (BR-004.2). A title is accepted for older clients; it defaults to the role's name.
  title: z.string().trim().max(150).optional(),
  department: z.string().min(1, 'Department is required.'),
  location: z.string().min(1, 'Location is required.'),
  role: z.string().min(1, 'Role is required.'),
  openings: z.number().int().min(1, 'At least one opening.').max(500),
  minExperienceYears: z.number().min(0).max(60).default(0),
  maxExperienceYears: z.number().min(0).max(60).nullable().optional(),
  mustHaveSkills: z.array(z.string().min(1)).default([]),
  goodToHaveSkills: z.array(z.string().min(1)).default([]),
  description: z.string().max(5000).default(''),
  closingDate: dateString,
  hiringManagerCode: z.string().optional()
});
const patchInput = postingInput.partial();
type PostingInput = z.infer<typeof postingInput>;

const invalid = (field: string, message: string) => new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field, message }]);

async function resolveSkills(names: string[], field: string): Promise<string[]> {
  const ids: string[] = [];
  for (const value of names) {
    const rows = await q('SELECT id, retired FROM skills WHERE id::text = $1 OR name_key = lower(trim($1))', [value]);
    if (!rows[0] || rows[0].retired) throw unprocessable('SKILL_NOT_IN_MASTER', `${field}: "${value}" is not an available skill in the master list.`);
    if (!ids.includes(rows[0].id)) ids.push(rows[0].id);
  }
  return ids;
}

function checkRanges(min: number | undefined, max: number | null | undefined, closing: string | undefined) {
  if (min !== undefined && max !== null && max !== undefined && min > max) throw invalid('minExperienceYears', 'Minimum experience cannot be above the maximum.');
  if (closing !== undefined && closing <= today()) throw invalid('closingDate', 'The closing date must be in the future.');
}

/** Who the hiring manager is, and whether the poster may post for this department (BR-004.1). */
async function resolveAuthority(actor: Actor, departmentId: string, hiringManagerCode?: string): Promise<{ hiringManagerId: string }> {
  if (actor.isManager && actor.departmentId === departmentId) {
    if (hiringManagerCode && hiringManagerCode.toLowerCase() !== actor.code.toLowerCase()) throw invalid('hiringManagerCode', 'A manager posts as the hiring manager.');
    return { hiringManagerId: actor.id };
  }
  if (actor.isHr && (await hrServesDepartment(actor.id, departmentId))) {
    if (!hiringManagerCode) throw invalid('hiringManagerCode', 'HR must name a hiring manager from the department.');
    const rows = await q(
      `SELECT e.id FROM employees e WHERE lower(e.employee_code) = lower($1) AND e.department_id = $2 AND e.employment_status = 'ACTIVE'
          AND EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.id AND r.employment_status <> 'INACTIVE')`,
      [hiringManagerCode, departmentId]
    );
    if (!rows[0]) throw invalid('hiringManagerCode', 'The hiring manager must be an active manager in that department.');
    return { hiringManagerId: rows[0].id };
  }
  throw forbidden('Only a manager of the department, or an HR user serving it, may post.', 'NOT_ALLOWED_TO_POST');
}

async function writeSkills(tx: Tx, postingId: string, must: string[], good: string[]) {
  await tx.q('DELETE FROM job_posting_skills WHERE posting_id = $1', [postingId]);
  for (const id of must) await tx.q(`INSERT INTO job_posting_skills VALUES ($1,$2,'MUST')`, [postingId, id]);
  for (const id of good) await tx.q(`INSERT INTO job_posting_skills VALUES ($1,$2,'GOOD')`, [postingId, id]);
}

async function skillSets(input: Pick<PostingInput, 'mustHaveSkills' | 'goodToHaveSkills'>) {
  const must = await resolveSkills(input.mustHaveSkills, 'mustHaveSkills');
  const good = await resolveSkills(input.goodToHaveSkills, 'goodToHaveSkills');
  if (must.some((id) => good.includes(id))) throw unprocessable('SKILL_REPEATED', 'A skill cannot be both must-have and good-to-have.');
  return { must, good };
}

postingsRouter.post('/', async (req, res) => {
  const actor = actorOf(req);
  const input = parse(postingInput, req.body);
  const [dept, loc, role] = await Promise.all([
    findReference('departments', input.department, 'department'),
    findReference('locations', input.location, 'location'),
    findReference('job_roles', input.role, 'role')
  ]);
  const { hiringManagerId } = await resolveAuthority(actor, dept.id, input.hiringManagerCode);
  checkRanges(input.minExperienceYears, input.maxExperienceYears, input.closingDate);
  const { must, good } = await skillSets(input);
  const publicId = await withTx(async (tx) => {
    const rows = await tx.q(
      `INSERT INTO job_postings (title, poster_id, hiring_manager_id, department_id, location_id, job_role_id, openings,
                                 min_experience_years, max_experience_years, description, closing_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id, public_id`,
      [input.title || role.name, actor.id, hiringManagerId, dept.id, loc.id, role.id, input.openings, input.minExperienceYears,
       input.maxExperienceYears ?? null, input.description, input.closingDate]
    );
    await writeSkills(tx, rows[0]!.id, must, good);
    await tx.q(`INSERT INTO audit_events (actor_id, action, posting_id) VALUES ($1,'POSTING_DRAFTED',$2)`, [actor.id, rows[0]!.id]);
    return rows[0]!.public_id as string;
  });
  res.status(201).json(shapePosting((await findPosting(publicId))!));
});

postingsRouter.get('/', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const { limit, offset } = paging(req);
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : null;
  if (status && !['DRAFT', 'OPEN', 'CLOSED', 'WITHDRAWN'].includes(status)) throw invalid('status', 'Unknown status.');
  const mine = req.query.mine === 'true' || !actor.isHr;
  const scope = mine
    ? '(p.poster_id = $1 OR p.hiring_manager_id = $1)'
    : '(p.poster_id = $1 OR p.hiring_manager_id = $1 OR p.department_id IN (SELECT department_id FROM hr_assignments WHERE hr_employee_id = $1))';
  const where = `${scope} AND ($2::text IS NULL OR p.status = $2)`;
  const total = (await q(`SELECT count(*)::int AS n FROM job_postings p WHERE ${where}`, [actor.id, status]))[0]!.n;
  const items = (await findPostingRows(where, [actor.id, status, limit, offset], 'ORDER BY p.created_at DESC, p.id LIMIT $3 OFFSET $4')).map(shapePosting);
  res.json({ items, total });
});

async function managedPosting(req: { params: Record<string, unknown> }, actor: Actor) {
  const posting = await findPosting(String(req.params.id));
  if (!posting || !(await canManagePosting(actor, posting))) throw notFound('POSTING_NOT_FOUND', 'Posting not found.');
  return posting;
}

postingsRouter.get('/:id', async (req, res) => {
  await closeExpiredPostings();
  res.json(shapePosting(await managedPosting(req, actorOf(req))));
});

postingsRouter.patch('/:id', async (req, res) => {
  const actor = actorOf(req);
  const posting = await managedPosting(req, actor);
  if (posting.poster_id !== actor.id) throw forbidden('Only the poster can change a posting.');
  if (posting.status !== 'DRAFT') throw conflict('POSTING_NOT_DRAFT', 'A published posting cannot be edited. Withdraw it and post a new one.');
  const input = parse(patchInput, req.body);
  const dept = input.department ? await findReference('departments', input.department, 'department') : null;
  const loc = input.location ? await findReference('locations', input.location, 'location') : null;
  const role = input.role ? await findReference('job_roles', input.role, 'role') : null;
  const departmentId = dept?.id ?? posting.department_id;
  const { hiringManagerId } = await resolveAuthority(actor, departmentId, input.hiringManagerCode ?? (dept && posting.hiring_manager_id !== actor.id ? posting.hm_code : undefined));
  checkRanges(input.minExperienceYears ?? posting.min_experience_years, input.maxExperienceYears === undefined ? posting.max_experience_years : input.maxExperienceYears, input.closingDate);
  const sets = input.mustHaveSkills || input.goodToHaveSkills
    ? await skillSets({ mustHaveSkills: input.mustHaveSkills ?? posting.must_skills.map((s: { id: string }) => s.id), goodToHaveSkills: input.goodToHaveSkills ?? posting.good_skills.map((s: { id: string }) => s.id) })
    : null;
  await withTx(async (tx) => {
    await tx.q(
      `UPDATE job_postings SET title = COALESCE($2, title), department_id = $3, location_id = COALESCE($4, location_id), job_role_id = COALESCE($5, job_role_id),
              openings = COALESCE($6, openings), min_experience_years = COALESCE($7, min_experience_years),
              max_experience_years = CASE WHEN $8::boolean THEN $9 ELSE max_experience_years END,
              description = COALESCE($10, description), closing_date = COALESCE($11, closing_date), hiring_manager_id = $12
        WHERE id = $1`,
      [posting.id, input.title || role?.name || null, departmentId, loc?.id ?? null, role?.id ?? null, input.openings ?? null, input.minExperienceYears ?? null,
       input.maxExperienceYears !== undefined, input.maxExperienceYears ?? null, input.description ?? null, input.closingDate ?? null, hiringManagerId]
    );
    if (sets) await writeSkills(tx, posting.id, sets.must, sets.good);
  });
  res.json(shapePosting((await findPosting(posting.public_id))!));
});

postingsRouter.delete('/:id', async (req, res) => {
  const actor = actorOf(req);
  const posting = await managedPosting(req, actor);
  if (posting.poster_id !== actor.id) throw forbidden('Only the poster can delete a draft.');
  if (posting.status !== 'DRAFT') throw conflict('POSTING_NOT_DRAFT', 'Only a draft can be deleted.');
  await q('DELETE FROM job_postings WHERE id = $1', [posting.id]);
  res.status(204).end();
});

postingsRouter.post('/:id/publish', async (req, res) => {
  const actor = actorOf(req);
  const posting = await managedPosting(req, actor);
  if (posting.poster_id !== actor.id) throw forbidden('Only the poster can publish a posting.');
  if (posting.status !== 'DRAFT') throw conflict('POSTING_NOT_DRAFT', 'Only a draft can be published.');
  if (!posting.must_skills.length) throw invalid('mustHaveSkills', 'Add at least one must-have skill before publishing.');
  if (posting.closing_date <= today()) throw invalid('closingDate', 'The closing date must be in the future.');
  await withTx(async (tx) => {
    await tx.q(`UPDATE job_postings SET status = 'OPEN', published_at = now() WHERE id = $1`, [posting.id]);
    await tx.q(`INSERT INTO audit_events (actor_id, action, posting_id) VALUES ($1,'POSTING_PUBLISHED',$2)`, [actor.id, posting.id]);
  });
  res.json(shapePosting((await findPosting(posting.public_id))!));
});

postingsRouter.post('/:id/withdrawal', async (req, res) => {
  const actor = actorOf(req);
  const posting = await managedPosting(req, actor);
  if (posting.poster_id !== actor.id && posting.hiring_manager_id !== actor.id) throw forbidden('Only the poster can withdraw a posting.');
  if (posting.status !== 'OPEN') throw conflict('POSTING_NOT_OPEN', 'Only an open posting can be withdrawn.');
  await withTx(async (tx) => {
    await tx.q(`UPDATE job_postings SET status = 'WITHDRAWN', closed_at = now() WHERE id = $1`, [posting.id]);
    await endApplicationsOnPosting(tx, posting.id, { status: 'POSTING_WITHDRAWN', only: ENDABLE, text: 'the posting was withdrawn' });
    await tx.q(`INSERT INTO audit_events (actor_id, action, posting_id) VALUES ($1,'POSTING_WITHDRAWN',$2)`, [actor.id, posting.id]);
  });
  res.json(shapePosting((await findPosting(posting.public_id))!));
});

/** HR hands a posting to the department's new manager when its owner has left or moved (BR-004.10). */
postingsRouter.post('/:id/reassignment', async (req, res) => {
  const actor = actorOf(req);
  const posting = await findPosting(String(req.params.id));
  if (!posting || !actor.isHr || !(await hrServesDepartment(actor.id, posting.department_id))) throw notFound('POSTING_NOT_FOUND', 'Posting not found.');
  const { ownerCode } = parse(z.object({ ownerCode: z.string().min(1) }), req.body);
  const owner = (await q(
    `SELECT e.id FROM employees e WHERE lower(e.employee_code) = lower($1) AND e.department_id = $2 AND e.employment_status = 'ACTIVE'
        AND EXISTS (SELECT 1 FROM employees r WHERE r.manager_id = e.id AND r.employment_status <> 'INACTIVE')`,
    [ownerCode, posting.department_id]
  ))[0];
  if (!owner) throw unprocessable('INVALID_OWNER', 'The new owner must be an active manager in the posting’s department.');
  if (!['DRAFT', 'OPEN'].includes(posting.status)) throw conflict('POSTING_NOT_ACTIVE', 'Only a draft or open posting can be reassigned.');
  await withTx(async (tx) => {
    await tx.q('UPDATE job_postings SET poster_id = $2, hiring_manager_id = $2, needs_reassignment = false WHERE id = $1', [posting.id, owner.id]);
    await tx.q(`INSERT INTO audit_events (actor_id, action, posting_id, detail) VALUES ($1,'POSTING_REASSIGNED',$2,$3)`, [actor.id, posting.id, JSON.stringify({ ownerCode })]);
    await notify(tx, [{ recipientId: owner.id, type: 'POSTING_REASSIGNED', title: `You now own ${posting.public_id}`, body: `HR has assigned the posting "${posting.title}" to you.`, link: `/postings/${posting.public_id}` }]);
  });
  res.json(shapePosting((await findPosting(posting.public_id))!));
});
