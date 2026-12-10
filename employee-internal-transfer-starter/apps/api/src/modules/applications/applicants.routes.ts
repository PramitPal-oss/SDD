import { Router } from 'express';
import { q, type Row } from '../../db/pool.js';
import { notFound } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { actorOf } from '../../middleware/auth.js';
import { closeExpiredPostings } from '../postings/postings.lifecycle.js';
import { findApplication, findApplicationRows, statusLabelOf } from './applications.queries.js';

export const applicantsRouter = Router();

const shape = (a: Record<string, any>) => ({
  applicationId: a.public_id,
  employee: { name: a.employee_name, department: a.employee_department, location: a.employee_location, benched: a.is_bench },
  tag: a.is_bench ? 'Bench' : null,
  experienceYears: a.employee_experience,
  skills: a.employee_skills,
  matchPercent: a.match_percent, experienceMet: a.experience_met, relocation: a.relocation,
  matchedSkills: a.matched_skills, missingSkills: a.missing_skills,
  releaseDate: a.release_date, status: a.status, statusLabel: statusLabelOf(a),
  appliedAt: a.created_at,
  shortlistReason: a.shortlist_reason ?? null
});

/** Only the posting's hiring manager sees applicants. Everyone else is told the posting does not exist. */
async function ownPosting(publicId: string, actorId: string) {
  const posting = (await q('SELECT id, public_id, title FROM job_postings WHERE public_id = $1 AND hiring_manager_id = $2', [publicId, actorId]))[0];
  if (!posting) throw notFound('POSTING_NOT_FOUND', 'Posting not found.');
  return posting;
}

applicantsRouter.get('/:id/applicants', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const posting = await ownPosting(String(req.params.id), actor.id);
  const { limit, offset } = paging(req);
  // Released applicants are ranked by their recorded match; earlier applications win ties (BR-005.7).
  const rows = await findApplicationRows(`a.posting_id = $1 AND a.manager_decision IN ('APPROVED','SKIPPED') AND a.status <> 'WITHDRAWN'`, [posting.id],
    'ORDER BY a.match_percent DESC, a.created_at, a.id');
  const waiting = (await q(`SELECT count(*)::int AS n FROM applications WHERE posting_id = $1 AND status = 'APPLIED'`, [posting.id]))[0]!.n;
  const count = (s: string[]) => rows.filter((r) => s.includes(r.status)).length;
  // Ended for a reason outside this pipeline: position filled, posting closed or withdrawn, employee left.
  const closed = ['POSITION_FILLED', 'POSTING_CLOSED', 'POSTING_WITHDRAWN', 'EMPLOYEE_LEFT'];
  const wasShortlisted = (r: Row) => r.shortlist_decision === 'SHORTLISTED';
  res.json({
    items: rows.slice(offset, offset + limit).map(shape), total: rows.length,
    counts: {
      waitingForCurrentManager: waiting, released: rows.length,
      // released = awaitingShortlist + notShortlisted + shortlisted + closedBeforeShortlist
      awaitingShortlist: count(['MANAGER_APPROVED']), notShortlisted: count(['NOT_SHORTLISTED']),
      closedBeforeShortlist: rows.filter((r) => closed.includes(r.status) && !wasShortlisted(r)).length,
      // shortlisted = everyone ever shortlisted, wherever they are now
      //             = inInterviews + notSelected + selected + closedAfterShortlist
      shortlisted: rows.filter(wasShortlisted).length,
      inInterviews: count(['SHORTLISTED', 'IN_INTERVIEWS']), notSelected: count(['INTERVIEW_REJECTED']), selected: count(['SELECTED', 'TRANSFERRED']),
      closedAfterShortlist: rows.filter((r) => closed.includes(r.status) && wasShortlisted(r)).length
    }
  });
});

applicantsRouter.get('/:id/applicants/:applicationId', async (req, res) => {
  const actor = actorOf(req);
  const posting = await ownPosting(String(req.params.id), actor.id);
  const a = await findApplication(String(req.params.applicationId));
  if (!a || a.posting_id !== posting.id || !['APPROVED', 'SKIPPED'].includes(a.manager_decision)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  const rounds = await q('SELECT * FROM interview_rounds WHERE application_id = $1 ORDER BY seq', [a.id]);
  res.json({
    ...shape(a),
    interviewRounds: rounds.map((r) => ({ seq: r.seq, name: r.name, scheduledAt: r.scheduled_at, mode: r.mode, result: r.result, cancelled: r.cancelled }))
  });
});
