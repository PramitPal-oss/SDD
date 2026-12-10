import { Router } from 'express';
import { z } from 'zod';
import { withTx } from '../../db/pool.js';
import { conflict, forbidden, notFound, parse } from '../../lib/errors.js';
import { now } from '../../lib/clock.js';
import { actorOf } from '../../middleware/auth.js';
import { notify } from '../notifications/notifications.service.js';
import { closeExpiredPostings } from '../postings/postings.lifecycle.js';
import { audit, canSee, findApplication, relationsOf, shapeApplication } from './applications.queries.js';

export const shortlistRouter = Router();

const input = z.discriminatedUnion('decision', [
  z.object({ decision: z.literal('SHORTLISTED') }),
  z.object({ decision: z.literal('NOT_SHORTLISTED'), reason: z.string().trim().min(1, 'A reason is required when declining.').max(500) })
]);

/**
 * The hiring manager decides whom to interview (BR-007.6 to BR-007.9): shortlist a released applicant,
 * or decline them with a reason. HR then interviews only the shortlisted.
 */
shortlistRouter.post('/:id/shortlist-decision', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!rel.hiringManager || a.employee_id === actor.id) throw forbidden('Only the posting’s hiring manager can shortlist.');
  const body = parse(input, req.body);

  await withTx(async (tx) => {
    // Re-checked under a row lock, so two clicks cannot both decide.
    const fresh = (await tx.q('SELECT status FROM applications WHERE id = $1 FOR UPDATE', [a.id]))[0]!;
    if (fresh.status !== 'MANAGER_APPROVED') throw conflict('NOT_AWAITING_SHORTLIST', 'This application is not waiting for a shortlist decision.');
    const at = now();
    if (body.decision === 'SHORTLISTED') {
      await tx.q(`UPDATE applications SET status = 'SHORTLISTED', shortlist_decision = 'SHORTLISTED', shortlisted_by = $2, shortlist_decided_at = $3 WHERE id = $1`, [a.id, actor.id, at]);
      await audit(tx, actor.id, 'SHORTLISTED', a.id, a.posting_id);
      await notify(tx, [
        { recipientId: a.employee_id, type: 'SHORTLISTED', title: `You are shortlisted for ${a.posting_title}`, body: `The hiring manager shortlisted you for interview. HR will schedule it.`, link: `/applications/${a.public_id}` },
        { recipientId: a.hr_id, type: 'SHORTLISTED', title: `Interviews needed: ${a.employee_name}`, body: `${a.employee_name} was shortlisted for "${a.posting_title}". Please schedule interviews.`, link: `/hr/interviews/${a.public_id}` }
      ]);
    } else {
      await tx.q(`UPDATE applications SET status = 'NOT_SHORTLISTED', shortlist_decision = 'NOT_SHORTLISTED', shortlist_reason = $4, shortlisted_by = $2, shortlist_decided_at = $3, ended_at = $3 WHERE id = $1`,
        [a.id, actor.id, at, body.reason]);
      await audit(tx, actor.id, 'NOT_SHORTLISTED', a.id, a.posting_id, { comment: body.reason });
      // The reason is for the hiring manager and HR. The employee is told only the outcome (BR-007.7, BR-010.5).
      await notify(tx, [
        { recipientId: a.employee_id, type: 'NOT_SHORTLISTED', title: `Update on your application for ${a.posting_title}`, body: 'You were not shortlisted for interview for this role.', link: `/applications/${a.public_id}` },
        { recipientId: a.hr_id, type: 'NOT_SHORTLISTED', title: `Not shortlisted: ${a.employee_name}`, body: `${a.employee_name} was not shortlisted for "${a.posting_title}". Reason: ${body.reason}`, link: `/applications/${a.public_id}` }
      ]);
    }
  });
  res.json(shapeApplication((await findApplication(a.public_id))!, rel));
});
