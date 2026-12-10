import { Router } from 'express';
import { z } from 'zod';
import { q, withTx, type Tx } from '../../db/pool.js';
import { AppError, conflict, forbidden, notFound, parse } from '../../lib/errors.js';
import { paging } from '../../lib/paging.js';
import { now, today } from '../../lib/clock.js';
import { actorOf, requireCapability } from '../../middleware/auth.js';
import { notify } from '../notifications/notifications.service.js';
import { closeExpiredPostings, fillPosting } from '../postings/postings.lifecycle.js';
import { audit, canSee, findApplication, findApplicationRows, relationsOf, shapeApplication } from './applications.queries.js';

export const hrInterviewsRouter = Router();
export const interviewsRouter = Router();

const roundOut = (r: Record<string, any>) => ({
  id: r.id, seq: r.seq, name: r.name, scheduledAt: r.scheduled_at, mode: r.mode, venueOrLink: r.venue_or_link, interviewers: r.interviewers,
  notes: r.notes, result: r.result, feedback: r.feedback, resultAt: r.result_at, cancelled: r.cancelled
});

hrInterviewsRouter.get('/interviews', requireCapability('HR', 'HRVP'), async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const { limit, offset } = paging(req);
  const status = typeof req.query.status === 'string' ? req.query.status.toUpperCase() : null;
  const where = `hr.hr_id = $1 AND a.status = ANY($2)`;
  const statuses = status ? [status] : ['SHORTLISTED', 'IN_INTERVIEWS', 'SELECTED'];
  const total = (await q(`SELECT count(*)::int AS n FROM applications a JOIN employee_effective_hr hr ON hr.employee_id = a.employee_id WHERE ${where}`, [actor.id, statuses]))[0]!.n;
  const rows = await findApplicationRows(where, [actor.id, statuses, limit, offset], 'ORDER BY a.created_at, a.id LIMIT $3 OFFSET $4');
  const rounds = rows.length ? await q('SELECT * FROM interview_rounds WHERE application_id = ANY($1) ORDER BY seq', [rows.map((r) => r.id)]) : [];
  res.json({
    items: rows.map((a) => ({ ...shapeApplication(a, relationsOf(actor, a)), interviewRounds: rounds.filter((r) => r.application_id === a.id).map(roundOut) })),
    total
  });
});

/** An action only the employee's own HR may take: 404 if unseen, 403 if seen but not theirs. */
async function applicationForHr(publicId: string, actorId: string, actor: ReturnType<typeof actorOf>) {
  const a = await findApplication(publicId);
  const rel = a ? relationsOf(actor, a) : null;
  if (!a || !rel || !canSee(rel)) throw notFound('APPLICATION_NOT_FOUND', 'Application not found.');
  if (!rel.hr || a.employee_id === actorId) throw forbidden('Only the employee’s HR can do this.');
  return a;
}

const instant = z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'Use a date and time like 2027-01-20T10:00:00Z.');
const roundInput = z.object({
  name: z.string().trim().min(1, 'A round needs a name.').max(100),
  scheduledAt: instant,
  mode: z.enum(['IN_PERSON', 'ONLINE']),
  venueOrLink: z.string().max(300).optional(),
  interviewers: z.array(z.string().trim().min(1)).min(1, 'Name at least one interviewer.'),
  notes: z.string().max(2000).optional()
});
const future = (value: string) => {
  if (Date.parse(value) <= now().getTime()) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field: 'scheduledAt', message: 'The interview must be in the future.' }]);
};

/** Other rounds the employee already has within an hour of this one. A warning only (BR-008.8). */
async function overlaps(employeeId: string, at: string, exceptRoundId?: string) {
  const rows = await q(
    `SELECT r.name, r.scheduled_at FROM interview_rounds r JOIN applications a ON a.id = r.application_id
      WHERE a.employee_id = $1 AND r.cancelled = false AND r.result IS NULL AND ($3::uuid IS NULL OR r.id <> $3)
        AND r.scheduled_at > $2::timestamptz - interval '1 hour' AND r.scheduled_at < $2::timestamptz + interval '1 hour'`,
    [employeeId, at, exceptRoundId ?? null]
  );
  return rows.map((r) => ({ code: 'INTERVIEW_OVERLAP', message: `The employee already has "${r.name}" at ${new Date(r.scheduled_at).toISOString()}.` }));
}

const when = (iso: string) => new Date(iso).toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

interviewsRouter.post('/:id/interview-rounds', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const a = await applicationForHr(String(req.params.id), actor.id, actor);
  const input = parse(roundInput, req.body);
  // HR interviews only applicants the hiring manager has shortlisted (BR-007.9).
  if (!['SHORTLISTED', 'IN_INTERVIEWS'].includes(a.status)) throw conflict('NOT_IN_INTERVIEW_STAGE', 'This application has not been shortlisted for interview.');
  future(input.scheduledAt);
  const open = (await q('SELECT 1 FROM interview_rounds WHERE application_id = $1 AND cancelled = false AND result IS NULL', [a.id]))[0];
  if (open) throw conflict('ROUND_PENDING', 'Record the result of the current round before adding another.');
  const warnings = await overlaps(a.employee_id, input.scheduledAt);
  const round = await withTx(async (tx) => {
    const seq = (await tx.q('SELECT COALESCE(max(seq), 0) + 1 AS n FROM interview_rounds WHERE application_id = $1', [a.id]))[0]!.n;
    const rows = await tx.q(
      `INSERT INTO interview_rounds (application_id, seq, name, scheduled_at, mode, venue_or_link, interviewers, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
      [a.id, seq, input.name, input.scheduledAt, input.mode, input.venueOrLink ?? null, input.interviewers.join(', '), input.notes ?? null]
    );
    await tx.q(`UPDATE applications SET status = 'IN_INTERVIEWS' WHERE id = $1`, [a.id]);
    await audit(tx, actor.id, 'INTERVIEW_SCHEDULED', a.id, a.posting_id, { round: input.name, at: input.scheduledAt });
    await notify(tx, [{ recipientId: a.employee_id, type: 'INTERVIEW_SCHEDULED', title: `Interview scheduled: ${input.name}`,
      body: `Your interview "${input.name}" for "${a.posting_title}" is on ${when(input.scheduledAt)} (${input.mode === 'ONLINE' ? 'online' : 'in person'}${input.venueOrLink ? `: ${input.venueOrLink}` : ''}). Interviewers: ${input.interviewers.join(', ')}.`,
      link: `/applications/${a.public_id}` }]);
    return rows[0]!;
  });
  res.status(201).json({ ...roundOut(round), warnings });
});

const patchRound = roundInput.partial().extend({ cancelled: z.literal(true).optional() });

async function loadRound(applicationId: string, roundId: string) {
  const ok = /^[0-9a-f-]{36}$/i.test(roundId);
  const round = ok ? (await q('SELECT * FROM interview_rounds WHERE id = $1 AND application_id = $2', [roundId, applicationId]))[0] : undefined;
  if (!round) throw notFound('ROUND_NOT_FOUND', 'Interview round not found.');
  return round;
}

interviewsRouter.patch('/:id/interview-rounds/:roundId', async (req, res) => {
  const actor = actorOf(req);
  const a = await applicationForHr(String(req.params.id), actor.id, actor);
  const round = await loadRound(a.id, String(req.params.roundId));
  const input = parse(patchRound, req.body);
  if (round.cancelled || round.result) throw conflict('ROUND_CLOSED', 'This round is cancelled or already has a result.');
  if (input.scheduledAt) future(input.scheduledAt);
  const warnings = input.scheduledAt ? await overlaps(a.employee_id, input.scheduledAt, round.id) : [];
  const updated = await withTx(async (tx) => {
    const rows = await tx.q(
      `UPDATE interview_rounds SET name = COALESCE($2, name), scheduled_at = COALESCE($3, scheduled_at), mode = COALESCE($4, mode),
              venue_or_link = COALESCE($5, venue_or_link), interviewers = COALESCE($6, interviewers), notes = COALESCE($7, notes), cancelled = COALESCE($8, cancelled)
        WHERE id = $1 RETURNING *`,
      [round.id, input.name ?? null, input.scheduledAt ?? null, input.mode ?? null, input.venueOrLink ?? null, input.interviewers?.join(', ') ?? null, input.notes ?? null, input.cancelled ?? null]
    );
    const cancelled = input.cancelled === true;
    await audit(tx, actor.id, cancelled ? 'INTERVIEW_CANCELLED' : 'INTERVIEW_RESCHEDULED', a.id, a.posting_id, { round: round.name });
    await notify(tx, [{ recipientId: a.employee_id, type: cancelled ? 'INTERVIEW_CANCELLED' : 'INTERVIEW_RESCHEDULED',
      title: `Interview ${cancelled ? 'cancelled' : 'changed'}: ${rows[0]!.name}`,
      body: cancelled ? `Your interview "${round.name}" for "${a.posting_title}" has been cancelled.` : `Your interview "${rows[0]!.name}" for "${a.posting_title}" is now on ${when(rows[0]!.scheduled_at.toISOString())}.`,
      link: `/applications/${a.public_id}` }]);
    return rows[0]!;
  });
  res.json({ ...roundOut(updated), warnings });
});

const resultInput = z.object({ result: z.enum(['PASSED', 'FAILED', 'NO_SHOW']), feedback: z.string().max(2000).optional() });

interviewsRouter.post('/:id/interview-rounds/:roundId/result', async (req, res) => {
  const actor = actorOf(req);
  const a = await applicationForHr(String(req.params.id), actor.id, actor);
  const round = await loadRound(a.id, String(req.params.roundId));
  const input = parse(resultInput, req.body);
  if (['SELECTED', 'TRANSFERRED'].includes(a.status)) throw conflict('ALREADY_SELECTED', 'The employee has been selected; results can no longer change.');
  if (!['IN_INTERVIEWS', 'INTERVIEW_REJECTED'].includes(a.status)) throw conflict('NOT_IN_INTERVIEW_STAGE', 'This application is not at the interview stage.');
  if (round.cancelled) throw conflict('ROUND_CLOSED', 'This round was cancelled.');
  const failing = input.result !== 'PASSED';
  try {
    await withTx(async (tx) => {
      await tx.q('UPDATE interview_rounds SET result = $2, feedback = COALESCE($3, feedback), result_at = $4 WHERE id = $1', [round.id, input.result, input.feedback ?? null, now()]);
      const correcting = round.result !== null;
      await audit(tx, actor.id, correcting ? 'RESULT_CORRECTED' : 'RESULT_RECORDED', a.id, a.posting_id, { round: round.name, from: round.result, to: input.result });
      if (failing) {
        await tx.q(`UPDATE applications SET status = 'INTERVIEW_REJECTED', ended_at = $2 WHERE id = $1`, [a.id, now()]);
        await notify(tx, [
          { recipientId: a.employee_id, type: 'INTERVIEW_FAILED', title: `Update on your application for ${a.posting_title}`, body: `You were not selected after the interview round "${round.name}".`, link: `/applications/${a.public_id}` },
          { recipientId: a.hr_id, type: 'INTERVIEW_FAILED', title: `Interview rejected: ${a.employee_name}`, body: `${a.employee_name} did not pass "${round.name}" for "${a.posting_title}".`, link: `/hr/interviews/${a.public_id}` }
        ]);
      } else if (a.status === 'INTERVIEW_REJECTED') {
        // A wrong failure corrected before selection reopens the application, if nothing else has failed.
        const stillFailed = (await tx.q(`SELECT 1 FROM interview_rounds WHERE application_id = $1 AND id <> $2 AND result IN ('FAILED','NO_SHOW')`, [a.id, round.id]))[0];
        const posting = (await tx.q('SELECT status FROM job_postings WHERE id = $1', [a.posting_id]))[0]!;
        if (stillFailed) return;
        if (posting.status === 'WITHDRAWN') throw conflict('POSTING_NOT_OPEN', 'The posting was withdrawn, so the application cannot be reopened.');
        await tx.q(`UPDATE applications SET status = 'IN_INTERVIEWS', ended_at = NULL WHERE id = $1`, [a.id]);
      }
    });
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw conflict('ACTIVE_APPLICATION_EXISTS', 'The employee has since started another application.');
    throw error;
  }
  res.json(roundOut((await loadRound(a.id, round.id))));
});

/** Selection is final. It is safe against two people being selected for the last opening at once (BR-008.4). */
interviewsRouter.post('/:id/selection', async (req, res) => {
  await closeExpiredPostings();
  const actor = actorOf(req);
  const a = await applicationForHr(String(req.params.id), actor.id, actor);
  if (['SELECTED', 'TRANSFERRED'].includes(a.status)) throw conflict('ALREADY_SELECTED', 'The employee is already selected.');
  if (a.status === 'POSITION_FILLED') throw conflict('POSITION_FILLED', 'All openings for this posting have been filled.');
  if (a.status !== 'IN_INTERVIEWS') throw conflict('NOT_IN_INTERVIEW_STAGE', 'The employee is not at the interview stage.');
  const result = await withTx(async (tx: Tx) => {
    // Lock the posting so two selections for the last opening are taken one after the other.
    const posting = (await tx.q('SELECT id, openings, status FROM job_postings WHERE id = $1 FOR UPDATE', [a.posting_id]))[0]!;
    const rounds = await tx.q('SELECT result FROM interview_rounds WHERE application_id = $1 AND cancelled = false', [a.id]);
    if (!rounds.length || rounds.some((r) => r.result !== 'PASSED')) throw conflict('NO_PASSED_ROUND', 'Every round must be passed before selecting.');
    const fresh = (await tx.q('SELECT status FROM applications WHERE id = $1 FOR UPDATE', [a.id]))[0]!;
    if (fresh.status === 'POSITION_FILLED') throw conflict('POSITION_FILLED', 'All openings for this posting have been filled.');
    if (fresh.status !== 'IN_INTERVIEWS') throw conflict('NOT_IN_INTERVIEW_STAGE', 'The application is no longer at the interview stage.');
    const taken = (await tx.q(`SELECT count(*)::int AS n FROM applications WHERE posting_id = $1 AND status IN ('SELECTED','TRANSFERRED')`, [a.posting_id]))[0]!.n;
    if (posting.status === 'WITHDRAWN' || taken >= posting.openings) throw conflict('POSITION_FILLED', 'All openings for this posting have been filled.');

    // The effective date is the later of the release date and the day of selection (BUS-RULE-012).
    const day = today();
    const effective = a.release_date && a.release_date > day ? a.release_date : day;
    await tx.q(`UPDATE applications SET status = 'SELECTED', selected_at = $2, effective_date = $3 WHERE id = $1`, [a.id, now(), effective]);
    await audit(tx, actor.id, 'SELECTED', a.id, a.posting_id, { effectiveDate: effective });
    const text = `${a.employee_name} has been selected for "${a.posting_title}" and joins on ${effective}.`;
    await notify(tx, [
      { recipientId: a.employee_id, type: 'SELECTED', title: `You have been selected for ${a.posting_title}`, body: `Congratulations. You join on ${effective}.`, link: `/applications/${a.public_id}` },
      { recipientId: a.employee_manager_id, type: 'SELECTED', title: `${a.employee_name} has been selected`, body: text, link: `/applications/${a.public_id}` },
      { recipientId: a.hiring_manager_id, type: 'SELECTED', title: `${a.employee_name} has been selected`, body: text, link: `/postings/${a.posting_public_id}/applicants` }
    ]);
    if (taken + 1 >= posting.openings) await fillPosting(tx, a.posting_id);
    return { status: 'SELECTED', effectiveDate: effective };
  });
  res.json({ applicationId: a.public_id, ...result });
});
