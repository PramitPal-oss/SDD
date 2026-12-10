import { Router } from 'express';
import { z } from 'zod';
import { q, withTx } from '../../db/pool.js';
import { conflict, forbidden, notFound, parse } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { actorOf } from '../../middleware/auth.js';
import { closeExpiredPostings } from '../postings/postings.lifecycle.js';
import { processDueTransfers } from '../transfers/transfers.service.js';
import { audit, canSee, findApplication, findApplicationRows, relationsOf, shapeApplication } from './applications.queries.js';
import { composeProgress } from './tracking.composer.js';

export const applicationsRouter = Router();

/** Closing dates and due transfers are applied whenever progress is read, so the picture is always current. */
const refresh = async () => { await closeExpiredPostings(); await processDueTransfers(); };

applicationsRouter.get('/', async (req, res) => {
  await refresh();
  const actor = actorOf(req);
  const { view } = parse(z.object({ view: z.enum(['mine', 'team', 'assigned']).default('mine') }), req.query);
  const { limit, offset } = paging(req);
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : null;
  if (view === 'team' && !actor.isManager) throw forbidden('Only a manager has a team view.');
  if (view === 'assigned' && !actor.isHr && !actor.isHrvp) throw forbidden('Only HR has an assigned view.');
  const scope = view === 'mine' ? 'a.employee_id = $1' : view === 'team' ? 'e.manager_id = $1' : 'hr.hr_id = $1';
  const where = `${scope} AND ($2::text IS NULL OR a.status = $2)`;
  const total = (await q(`SELECT count(*)::int AS n FROM applications a JOIN employees e ON e.id = a.employee_id JOIN employee_effective_hr hr ON hr.employee_id = e.id WHERE ${where}`, [actor.id, status]))[0]!.n;
  const rows = await findApplicationRows(where, [actor.id, status, limit, offset], 'ORDER BY a.created_at DESC, a.id LIMIT $3 OFFSET $4');
  res.json({ items: rows.map((a) => ({ ...shapeApplication(a, relationsOf(actor, a)), ...composeProgress(a) })), total });
});

applicationsRouter.get('/:id', async (req, res) => {
  await refresh();
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  const rounds = await q('SELECT * FROM interview_rounds WHERE application_id = $1 ORDER BY seq', [a.id]);
  res.json({
    ...shapeApplication(a, rel), ...composeProgress(a),
    currentManager: a.manager_name ? { name: a.manager_name } : null,
    hr: a.hr_name ? { name: a.hr_name } : null,
    hiringManager: { name: a.hiring_manager_name },
    interviewRounds: rounds.map((r) => ({
      id: r.id, seq: r.seq, name: r.name, scheduledAt: r.scheduled_at, mode: r.mode, venueOrLink: r.venue_or_link, interviewers: r.interviewers,
      notes: r.notes, result: r.result, cancelled: r.cancelled,
      // Interview feedback is for HR; the others see the outcome only.
      ...(rel.hr ? { feedback: r.feedback } : {})
    }))
  });
});

applicationsRouter.post('/:id/withdrawal', async (req, res) => {
  const actor = actorOf(req);
  const a = await findApplication(String(req.params.id));
  if (!a || a.employee_id !== actor.id) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS'].includes(a.status)) throw conflict('APPLICATION_NOT_WITHDRAWABLE', 'This application can no longer be withdrawn.');
  await withTx(async (tx) => {
    await tx.q(`UPDATE applications SET status = 'WITHDRAWN', ended_at = now() WHERE id = $1`, [a.id]);
    await audit(tx, actor.id, 'WITHDRAWN', a.id, a.posting_id);
  });
  res.json({ applicationId: a.public_id, status: 'WITHDRAWN' });
});

