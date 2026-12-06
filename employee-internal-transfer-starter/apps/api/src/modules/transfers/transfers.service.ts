import { q, withTx } from '../../db/pool.js';
import { today } from '../../lib/clock.js';
import { audit } from '../applications/applications.queries.js';
import { notify } from '../notifications/notifications.service.js';

export interface TransferSummary { processed: number; blocked: number; cancelled: number; alreadyDone: number }

/**
 * Moves every selected employee whose effective date has arrived (BRD-009). Each transfer is its own
 * transaction, so one that cannot complete never stops the others, and running it again changes nothing.
 */
export async function processDueTransfers(asOf: string = today()): Promise<TransferSummary> {
  const summary: TransferSummary = { processed: 0, blocked: 0, cancelled: 0, alreadyDone: 0 };
  const due = await q(`SELECT id FROM applications WHERE status = 'SELECTED' AND effective_date <= $1 ORDER BY effective_date, created_at`, [asOf]);
  for (const { id } of due) {
    const outcome = await withTx(async (tx) => {
      const a = (await tx.q(`SELECT * FROM applications WHERE id = $1 AND status = 'SELECTED' FOR UPDATE SKIP LOCKED`, [id]))[0];
      if (!a) return 'alreadyDone' as const;
      const e = (await tx.q('SELECT * FROM employees WHERE id = $1 FOR UPDATE', [a.employee_id]))[0]!;
      const p = (await tx.q('SELECT * FROM job_postings WHERE id = $1', [a.posting_id]))[0]!;
      const name = `${e.first_name} ${e.last_name}`;

      if (e.employment_status === 'INACTIVE') {
        await tx.q(`UPDATE applications SET status = 'EMPLOYEE_LEFT', ended_at = now() WHERE id = $1`, [a.id]);
        return 'cancelled' as const;
      }

      const isHrUser = (await tx.q('SELECT 1 FROM hr_assignments WHERE hr_employee_id = $1 LIMIT 1', [e.id])).length > 0;
      const movesAway = p.department_id !== e.department_id || p.location_id !== e.location_id;
      const servesCurrent = (await tx.q('SELECT 1 FROM hr_assignments WHERE hr_employee_id = $1 AND department_id = $2 AND location_id = $3', [e.id, e.department_id, e.location_id])).length > 0;
      const mapped = (await tx.q('SELECT hr_employee_id FROM hr_assignments WHERE department_id = $1 AND location_id = $2', [p.department_id, p.location_id]))[0];
      const hrvp = (await tx.q('SELECT hrvp_employee_id FROM department_hrvp WHERE department_id = $1', [p.department_id]))[0];

      let blocked: string | null = null;
      // An HR user's own transfer cannot leave a department and location they serve with no HR (BUS-RULE-016).
      if (isHrUser && movesAway && servesCurrent) blocked = 'HR_COVERAGE_BREACH';
      // An HR user's own HR is the HR Vice President; everyone else follows the department mapping, then the Vice President.
      const newHrId = isHrUser ? hrvp?.hrvp_employee_id : (mapped?.hr_employee_id ?? hrvp?.hrvp_employee_id);
      if (!blocked && !newHrId) blocked = 'NO_HR_FOR_DESTINATION';

      if (blocked) {
        if (a.blocked_reason !== blocked) {
          await tx.q('UPDATE applications SET blocked_reason = $2 WHERE id = $1', [a.id, blocked]);
          const hr = (await tx.q('SELECT hr_id FROM employee_effective_hr WHERE employee_id = $1', [e.id]))[0];
          await notify(tx, [{ recipientId: hr?.hr_id, type: 'TRANSFER_BLOCKED', title: `Transfer blocked: ${name}`,
            body: blocked === 'HR_COVERAGE_BREACH' ? `${name}'s transfer would leave a department and location with no HR. Map another HR first.` : `${name}'s transfer cannot complete: the destination has no HR or HR Vice President mapped.`,
            link: `/applications/${a.public_id}` }]);
        }
        return 'blocked' as const;
      }

      await tx.q(`UPDATE applications SET status = 'TRANSFERRED', transferred_at = now(), previous_manager_id = $2, from_department_id = $3, blocked_reason = NULL WHERE id = $1`,
        [a.id, e.manager_id, e.department_id]);
      await tx.q(`UPDATE employees SET department_id = $2, location_id = $3, job_role_id = $4, manager_id = $5, hr_employee_id = $6, updated_at = now() WHERE id = $1`,
        [e.id, p.department_id, p.location_id, p.job_role_id, p.hiring_manager_id, newHrId]);
      // A posting they own for the old department now waits for HR to hand it over (BR-004.10).
      await tx.q(`UPDATE job_postings SET needs_reassignment = true WHERE poster_id = $1 AND status IN ('DRAFT','OPEN') AND department_id <> $2`, [e.id, p.department_id]);
      await audit(tx, null, 'TRANSFERRED', a.id, a.posting_id, { effectiveDate: a.effective_date });
      const text = `${name} has moved to ${p.title}'s department on ${a.effective_date}.`;
      await notify(tx, [
        { recipientId: e.id, type: 'TRANSFERRED', title: 'Your transfer has taken effect', body: `You have moved to your new role: ${p.title}.`, link: `/applications/${a.public_id}` },
        { recipientId: e.manager_id, type: 'TRANSFERRED', title: `${name} has moved`, body: text, link: `/applications/${a.public_id}` },
        { recipientId: p.hiring_manager_id, type: 'TRANSFERRED', title: `${name} has joined your team`, body: text, link: `/applications/${a.public_id}` },
        { recipientId: newHrId, type: 'TRANSFERRED', title: `Transfer complete: ${name}`, body: text, link: `/applications/${a.public_id}` }
      ]);
      return 'processed' as const;
    });
    summary[outcome]++;
  }
  return summary;
}
