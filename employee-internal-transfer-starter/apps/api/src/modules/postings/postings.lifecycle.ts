import { q, withTx, type Tx } from '../../db/pool.js';
import { today } from '../../lib/clock.js';
import { notify } from '../notifications/notifications.service.js';

/** Applications a posting ending can still affect. A selected employee stays selected (BR-008.7). */
export const ENDABLE = ['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS'];

type Ending = { status: 'POSITION_FILLED' | 'POSTING_CLOSED' | 'POSTING_WITHDRAWN'; only?: string[]; text: string };

/** Ends the live applications on a posting and tells each employee and their current manager. */
export async function endApplicationsOnPosting(tx: Tx, postingId: string, ending: Ending): Promise<number> {
  const rows = await tx.q(
    `UPDATE applications a SET status = $3, ended_at = now()
       FROM employees e, job_postings p
      WHERE a.posting_id = $1 AND a.status = ANY($2) AND e.id = a.employee_id AND p.id = a.posting_id
      RETURNING a.id, a.public_id, a.employee_id, e.manager_id, p.title`,
    [postingId, ending.only ?? ENDABLE, ending.status]
  );
  await notify(tx, rows.flatMap((r) => [
    { recipientId: r.employee_id, type: ending.status, title: `Application ended: ${r.title}`, body: `Your application ${r.public_id} for "${r.title}" has ended: ${ending.text}.`, link: `/applications/${r.public_id}` },
    { recipientId: r.manager_id, type: ending.status, title: `Application ended: ${r.title}`, body: `An application from one of your team for "${r.title}" has ended: ${ending.text}.`, link: `/applications/${r.public_id}` }
  ]));
  return rows.length;
}

/** Closes a posting and ends what it should. `FILLED` also ends the other live applications. */
export async function closePosting(tx: Tx, postingId: string, reason: 'CLOSING_DATE' | 'FILLED'): Promise<void> {
  const closed = await tx.q(
    `UPDATE job_postings SET status = 'CLOSED', closed_reason = $2, closed_at = now() WHERE id = $1 AND status = 'OPEN' RETURNING id`,
    [postingId, reason]
  );
  if (!closed[0]) return;
  if (reason === 'FILLED') {
    await endApplicationsOnPosting(tx, postingId, { status: 'POSITION_FILLED', text: 'the position has been filled' });
  } else {
    // Applications already released by their manager carry on; those still waiting for a decision end.
    await endApplicationsOnPosting(tx, postingId, { status: 'POSTING_CLOSED', only: ['APPLIED'], text: 'the posting has closed' });
  }
  await tx.q(`INSERT INTO audit_events (action, posting_id, detail) VALUES ('POSTING_CLOSED', $1, $2)`, [postingId, JSON.stringify({ reason })]);
}

/** Closes every open posting whose closing date has passed. Safe to run any number of times. */
export async function closeExpiredPostings(): Promise<void> {
  const due = await q(`SELECT id FROM job_postings WHERE status = 'OPEN' AND closing_date < $1`, [today()]);
  for (const { id } of due) await withTx((tx) => closePosting(tx, id, 'CLOSING_DATE'));
}

/** All openings are filled: the posting closes and every other live application ends (BR-008.4). */
export async function fillPosting(tx: Tx, postingId: string): Promise<void> {
  await tx.q(`UPDATE job_postings SET status = 'CLOSED', closed_reason = 'FILLED', closed_at = now() WHERE id = $1 AND status = 'OPEN'`, [postingId]);
  await endApplicationsOnPosting(tx, postingId, { status: 'POSITION_FILLED', text: 'the position has been filled' });
}
