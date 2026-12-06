import { q, type Tx } from '../../db/pool.js';
import { getMailer } from './mailer.js';

export interface NotifyInput {
  recipientId: string | null | undefined;
  type: string;
  title: string;
  body: string;
  link?: string;
}

/**
 * Writes the in-app notice inside the caller's transaction and sends the email after it commits
 * (BRD-010). A mail failure is recorded and shown to HR; it never undoes the business action.
 */
export async function notify(tx: Tx, items: NotifyInput[]): Promise<void> {
  const seen = new Set<string>();
  const ids: string[] = [];
  for (const item of items) {
    if (!item.recipientId) continue;
    const key = `${item.recipientId}|${item.type}|${item.link ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const rows = await tx.q(
      `INSERT INTO notifications (recipient_id, type, title, body, link) VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [item.recipientId, item.type, item.title, item.body, item.link ?? null]
    );
    ids.push(rows[0]!.id);
  }
  if (ids.length) tx.afterCommit(() => dispatchEmails(ids));
}

async function dispatchEmails(ids: string[]): Promise<void> {
  const rows = await q(
    `SELECT n.id, n.title, n.body, n.recipient_id, e.email
       FROM notifications n JOIN employees e ON e.id = n.recipient_id WHERE n.id = ANY($1)`,
    [ids]
  );
  for (const row of rows) {
    try {
      await getMailer().send({ to: row.email, subject: row.title, text: row.body });
      await q(`UPDATE notifications SET email_status = 'SENT' WHERE id = $1`, [row.id]);
    } catch (error) {
      const reason = error instanceof Error ? error.message : 'unknown error';
      await q(`UPDATE notifications SET email_status = 'FAILED', email_error = $2 WHERE id = $1`, [row.id, reason]);
      // The employee's HR is told in the portal only; there is no second email to fail.
      await q(
        `INSERT INTO notifications (recipient_id, type, title, body, email_status)
         SELECT h.hr_id, 'EMAIL_FAILED', 'An email could not be sent', 'An email to ' || e.first_name || ' ' || e.last_name || ' could not be delivered. The in-app notice was delivered.', 'NOT_APPLICABLE'
           FROM employee_effective_hr h JOIN employees e ON e.id = h.employee_id
          WHERE h.employee_id = $1 AND h.hr_id IS NOT NULL`,
        [row.recipient_id]
      );
    }
  }
}
