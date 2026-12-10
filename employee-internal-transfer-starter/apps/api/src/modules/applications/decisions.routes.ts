import { Router } from 'express';
import { z } from 'zod';
import { q, withTx } from '../../db/pool.js';
import { AppError, conflict, forbidden, notFound, parse, unprocessable } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { now, today } from '../../lib/clock.js';
import { actorOf, requireCapability } from '../../middleware/auth.js';
import { notify } from '../notifications/notifications.service.js';
import { closeExpiredPostings } from '../postings/postings.lifecycle.js';
import { audit, canSee, findApplication, findApplicationRows, relationsOf, shapeApplication } from './applications.queries.js';

export const managerRouter = Router();
export const decisionsRouter = Router();

const REMINDER_GAP_DAYS = 5;

managerRouter.get('/decisions', requireCapability('MANAGER'), async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const { limit, offset } = paging(req);
  const scope = req.query.scope === 'history' ? 'history' : 'pending';
  const filter = scope === 'pending' ? `a.status = 'APPLIED'` : `a.manager_decision IN ('APPROVED','REJECTED')`;
  const where = `e.manager_id = $1 AND ${filter}`;
  const total = (await q(`SELECT count(*)::int AS n FROM applications a JOIN employees e ON e.id = a.employee_id WHERE ${where}`, [actor.id]))[0]!.n;
  const rows = await findApplicationRows(where, [actor.id, limit, offset], 'ORDER BY a.match_percent DESC, a.created_at, a.id LIMIT $2 OFFSET $3');
  res.json({ items: rows.map((a) => shapeApplication(a, relationsOf(actor, a))), total });
});

const decisionInput = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('APPROVED'), releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.') }),
  z.object({ decision: z.literal('REJECTED'), comment: z.string().trim().min(1, 'A comment is required when rejecting.').max(500) })
]);

decisionsRouter.post('/:id/manager-decision', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!rel.currentManager || a.employee_id === actor.id) throw forbidden('Only the employee’s current manager can decide.');
  const input = parse(decisionInput, req.body);
  if (a.status !== 'APPLIED') throw conflict('NOT_PENDING_MANAGER', 'This application is not waiting for a manager decision.');
  if (input.decision === 'APPROVED' && input.releaseDate < today()) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field: 'releaseDate', message: 'The release date must be today or later.' }]);

  await withTx(async (tx) => {
    if (input.decision === 'APPROVED') {
      await tx.q(`UPDATE applications SET status='MANAGER_APPROVED', manager_decision='APPROVED', decided_by=$2, decided_at=$3, release_date=$4 WHERE id=$1`, [a.id, actor.id, now(), input.releaseDate]);
      await audit(tx, actor.id, 'MANAGER_APPROVED', a.id, a.posting_id, { releaseDate: input.releaseDate });
      await notify(tx, [
        { recipientId: a.employee_id, type: 'MANAGER_APPROVED', title: `Your manager approved your application for ${a.posting_title}`, body: `You are released from ${input.releaseDate}. The hiring manager will now decide whether to shortlist you for interview.`, link: `/applications/${a.public_id}` },
        { recipientId: a.hiring_manager_id, type: 'APPLICANT_RELEASED', title: `A new applicant for ${a.posting_title}`, body: `${a.employee_name} has been released by their manager and is available from ${input.releaseDate}. Please shortlist for interview, or decline with a reason.`, link: `/postings/${a.posting_public_id}/applicants` },
        { recipientId: a.hr_id, type: 'MANAGER_APPROVED', title: `Released: ${a.employee_name}`, body: `${a.employee_name}'s manager approved the application for "${a.posting_title}". It is now with the hiring manager for shortlisting.`, link: `/applications/${a.public_id}` }
      ]);
    } else {
      await tx.q(`UPDATE applications SET status='MANAGER_REJECTED', manager_decision='REJECTED', decided_by=$2, decided_at=$3, manager_comment=$4, ended_at=$3 WHERE id=$1`, [a.id, actor.id, now(), input.comment]);
      await audit(tx, actor.id, 'MANAGER_REJECTED', a.id, a.posting_id, { comment: input.comment });
      // The comment is for management and HR. The employee is told only the outcome (BR-006.3, BR-010.5).
      await notify(tx, [
        { recipientId: a.employee_id, type: 'MANAGER_REJECTED', title: `Your application for ${a.posting_title} was not approved`, body: 'Your current manager did not approve this application.', link: `/applications/${a.public_id}` },
        { recipientId: a.hr_id, type: 'MANAGER_REJECTED', title: `Application not approved: ${a.employee_name}`, body: `${a.employee_name}'s manager did not approve the application for "${a.posting_title}".`, link: `/applications/${a.public_id}` }
      ]);
    }
  });
  res.json(shapeApplication((await findApplication(a.public_id))!, rel));
});

decisionsRouter.patch('/:id/release-date', async (req, res) => {
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!rel.currentManager) throw forbidden('Only the employee’s current manager can change the release date.');
  const { releaseDate } = parse(z.object({ releaseDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.') }), req.body);
  if (a.status === 'TRANSFERRED') throw unprocessable('RELEASE_DATE_LOCKED', 'The employee has already moved.');
  if (!a.release_date || !['MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS', 'SELECTED'].includes(a.status)) throw conflict('NO_RELEASE_DATE', 'This application has no release date to change.');
  if (releaseDate < today()) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field: 'releaseDate', message: 'The release date must be today or later.' }]);
  if (releaseDate >= a.release_date) throw unprocessable('RELEASE_DATE_NOT_EARLIER', 'A release date can only be brought earlier.');
  await withTx(async (tx) => {
    // Once selected, the move happens on the later of the release date and the selection date (BUS-RULE-012).
    const effective = a.status === 'SELECTED' ? (releaseDate > String(a.selected_at.toISOString()).slice(0, 10) ? releaseDate : String(a.selected_at.toISOString()).slice(0, 10)) : null;
    await tx.q('UPDATE applications SET release_date = $2, effective_date = COALESCE($3, effective_date) WHERE id = $1', [a.id, releaseDate, effective]);
    await audit(tx, actor.id, 'RELEASE_DATE_BROUGHT_EARLIER', a.id, a.posting_id, { from: a.release_date, to: releaseDate });
    const text = `The release date for ${a.employee_name} is now ${releaseDate} (it was ${a.release_date}).`;
    await notify(tx, [
      { recipientId: a.employee_id, type: 'RELEASE_DATE_EARLIER', title: 'Your release date is earlier', body: text, link: `/applications/${a.public_id}` },
      { recipientId: a.hiring_manager_id, type: 'RELEASE_DATE_EARLIER', title: `Earlier release date: ${a.employee_name}`, body: text, link: `/postings/${a.posting_public_id}/applicants` },
      { recipientId: a.hr_id, type: 'RELEASE_DATE_EARLIER', title: `Earlier release date: ${a.employee_name}`, body: text, link: `/hr/interviews/${a.public_id}` }
    ]);
  });
  res.json(shapeApplication((await findApplication(a.public_id))!, rel));
});

/** HR nudges a manager who has not decided. At most one every 5 days; no escalation (BR-006.6). */
decisionsRouter.post('/:id/reminders', async (req, res) => {
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!rel.hr) throw forbidden('Only the employee’s HR can send a reminder.');
  if (a.status !== 'APPLIED') throw conflict('NOT_PENDING_MANAGER', 'This application is not waiting for a manager decision.');
  const last = (await q('SELECT sent_at FROM application_reminders WHERE application_id = $1 ORDER BY sent_at DESC LIMIT 1', [a.id]))[0];
  if (last) {
    const next = new Date(last.sent_at.getTime() + REMINDER_GAP_DAYS * 86400_000);
    if (now() < next) throw new AppError(429, 'REMINDER_TOO_SOON', `A reminder was sent recently. You can send another after ${next.toISOString().slice(0, 10)}.`, [{ nextAllowedAt: next.toISOString() }]);
  }
  const sentAt = now();
  await withTx(async (tx) => {
    await tx.q('INSERT INTO application_reminders (application_id, sent_by, sent_at) VALUES ($1,$2,$3)', [a.id, actor.id, sentAt]);
    await audit(tx, actor.id, 'REMINDER_SENT', a.id, a.posting_id);
    await notify(tx, [{ recipientId: a.employee_manager_id, type: 'MANAGER_REMINDER', title: `Reminder: decision needed for ${a.employee_name}`,
      body: `${a.employee_name} applied for "${a.posting_title}" and is waiting for your decision.`, link: `/decisions/${a.public_id}` }]);
  });
  res.status(201).json({ sentAt: sentAt.toISOString() });
});

