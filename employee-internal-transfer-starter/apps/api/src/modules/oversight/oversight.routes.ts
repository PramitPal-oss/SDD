import { Router } from 'express';
import { z } from 'zod';
import { q } from '../../db/pool.js';
import { AppError, parse } from '../../lib/errors.js';
import { addDays, today } from '../../lib/clock.js';
import { requireCapability } from '../../middleware/auth.js';

export const oversightRouter = Router();

const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-01-31.');
const round1 = (n: unknown) => (n === null || n === undefined ? null : Math.round(Number(n) * 10) / 10);

/**
 * Totals by department for a period, and never an individual application, employee or comment
 * (BRD-014). It reads the same records the journey writes; it keeps no figures of its own.
 */
oversightRouter.get('/summary', requireCapability('CEO', 'CTO', 'HEAD_HR', 'HEAD_OPS', 'SUPER_ADMIN'), async (req, res) => {
  const input = parse(z.object({ from: date.optional(), to: date.optional() }), req.query);
  const to = input.to ?? today();
  const from = input.from ?? addDays(to, -90);
  if (from > to) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field: 'from', message: '"from" cannot be after "to".' }]);
  const range = [from, addDays(to, 1)];

  const [postings, byStatus, reached, decisions, fill, moves, rejections] = await Promise.all([
    q(`SELECT d.name AS department,
              count(*) FILTER (WHERE p.published_at >= $1 AND p.published_at < $2)::int AS published,
              count(*) FILTER (WHERE p.status = 'OPEN')::int AS open,
              count(*) FILTER (WHERE p.status = 'CLOSED' AND p.closed_at >= $1 AND p.closed_at < $2)::int AS closed,
              count(*) FILTER (WHERE p.status = 'WITHDRAWN' AND p.closed_at >= $1 AND p.closed_at < $2)::int AS withdrawn
         FROM departments d LEFT JOIN job_postings p ON p.department_id = d.id AND p.status <> 'DRAFT'
        GROUP BY d.name ORDER BY d.name`, range),
    q(`SELECT status, count(*)::int AS n FROM applications WHERE created_at >= $1 AND created_at < $2 GROUP BY status`, range),
    // How far the applications made in the period got: each step counts everyone who reached it, wherever they are now.
    q(`SELECT count(*)::int AS applied,
              count(*) FILTER (WHERE manager_decision IN ('APPROVED','SKIPPED'))::int AS released,
              count(*) FILTER (WHERE shortlist_decision = 'SHORTLISTED')::int AS shortlisted,
              count(*) FILTER (WHERE EXISTS (SELECT 1 FROM interview_rounds r WHERE r.application_id = a.id))::int AS interviewed,
              count(*) FILTER (WHERE selected_at IS NOT NULL)::int AS selected,
              count(*) FILTER (WHERE transferred_at IS NOT NULL)::int AS transferred
         FROM applications a WHERE created_at >= $1 AND created_at < $2`, range),
    q(`SELECT count(*)::int AS decided,
              avg(EXTRACT(EPOCH FROM (decided_at - created_at)) / 86400) AS avg_days,
              count(*) FILTER (WHERE decided_at - created_at > interval '5 days')::int AS over_five
         FROM applications WHERE manager_decision IN ('APPROVED','REJECTED') AND decided_at >= $1 AND decided_at < $2`, range),
    q(`SELECT count(*)::int AS filled, avg(EXTRACT(EPOCH FROM (closed_at - published_at)) / 86400) AS avg_days
         FROM job_postings WHERE closed_reason = 'FILLED' AND closed_at >= $1 AND closed_at < $2`, range),
    q(`SELECT d.name AS department,
              (SELECT count(*)::int FROM applications a JOIN job_postings p ON p.id = a.posting_id
                WHERE a.status = 'TRANSFERRED' AND p.department_id = d.id AND a.transferred_at >= $1 AND a.transferred_at < $2) AS moved_in,
              (SELECT count(*)::int FROM applications a
                WHERE a.status = 'TRANSFERRED' AND a.from_department_id = d.id AND a.transferred_at >= $1 AND a.transferred_at < $2) AS moved_out
         FROM departments d ORDER BY d.name`, range),
    q(`SELECT count(*) FILTER (WHERE status = 'MANAGER_REJECTED')::int AS manager, count(*) FILTER (WHERE status = 'NOT_SHORTLISTED')::int AS shortlist, count(*) FILTER (WHERE status = 'INTERVIEW_REJECTED')::int AS interview
         FROM applications WHERE ended_at >= $1 AND ended_at < $2`, range)
  ]);
  // Right now, not for the period: active employees with no reporting manager (BR-001.4).
  const benchCount = (await q(`SELECT count(*)::int AS n FROM employees WHERE manager_id IS NULL AND employment_status = 'ACTIVE'`))[0]!.n;
  const pending = (await q(`SELECT count(*)::int AS n FROM applications WHERE status = 'APPLIED' AND now() - created_at > interval '5 days'`))[0]!.n;
  const statusCounts = Object.fromEntries(byStatus.map((r) => [r.status, r.n]));
  const sum = (key: 'published' | 'open' | 'closed' | 'withdrawn') => postings.reduce((t, r) => t + r[key], 0);

  res.json({
    period: { from, to },
    postings: {
      totals: { published: sum('published'), open: sum('open'), closed: sum('closed'), withdrawn: sum('withdrawn') },
      byDepartment: postings.filter((r) => r.published || r.open || r.closed || r.withdrawn)
    },
    applications: { total: byStatus.reduce((t, r) => t + r.n, 0), byStatus: statusCounts, reached: reached[0] },
    managerDecisions: { decided: decisions[0]!.decided, averageDaysToDecide: round1(decisions[0]!.avg_days), waitedMoreThanFiveDays: decisions[0]!.over_five, stillWaitingMoreThanFiveDays: pending },
    timeToFill: { filledPostings: fill[0]!.filled, averageDaysToFill: round1(fill[0]!.avg_days) },
    movement: moves.filter((r) => r.moved_in || r.moved_out).map((r) => ({ department: r.department, movedIn: r.moved_in, movedOut: r.moved_out, net: r.moved_in - r.moved_out })),
    benchCount,
    rejections: { byManager: rejections[0]!.manager, notShortlisted: rejections[0]!.shortlist, afterInterview: rejections[0]!.interview }
  });
});
