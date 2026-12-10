import type { Row } from '../../db/pool.js';

export type StageState = 'DONE' | 'CURRENT' | 'PENDING' | 'SKIPPED' | 'ENDED';
export const STAGES = ['Applied', 'Manager review', 'Shortlist', 'Interviews', 'Selected', 'Transferred'] as const;

const ENDED = ['MANAGER_REJECTED', 'NOT_SHORTLISTED', 'INTERVIEW_REJECTED', 'WITHDRAWN', 'POSITION_FILLED', 'POSTING_CLOSED', 'POSTING_WITHDRAWN', 'EMPLOYEE_LEFT'];

/** The stage an application is at, as an index into STAGES. Ended applications report where they stopped. */
function stageIndex(a: Row): number {
  switch (a.status) {
    case 'APPLIED': case 'MANAGER_REJECTED': return 1;
    case 'MANAGER_APPROVED': case 'NOT_SHORTLISTED': return 2;
    case 'SHORTLISTED': case 'IN_INTERVIEWS': case 'INTERVIEW_REJECTED': return 3;
    case 'SELECTED': return 4;
    case 'TRANSFERRED': return 5;
    // Ended by something other than a decision: report the stage it had reached.
    default: return a.shortlist_decision === 'SHORTLISTED' ? 3 : ['APPROVED', 'SKIPPED'].includes(a.manager_decision) ? 2 : 1;
  }
}

/** Turns an application into the six-stage progress view and says who acts next (BR-011.1). */
export function composeProgress(a: Row) {
  const at = stageIndex(a);
  const ended = ENDED.includes(a.status);
  const stages = STAGES.map((name, i) => {
    let state: StageState;
    if (a.status === 'TRANSFERRED') state = 'DONE';
    else if (i < at) state = 'DONE';
    else if (i === at) state = ended ? 'ENDED' : 'CURRENT';
    else state = 'PENDING';
    if (i === 1 && a.is_bench) state = 'SKIPPED';
    return { name, state };
  });
  let pendingWith: { role: string; name: string | null } | null = null;
  if (a.status === 'APPLIED') pendingWith = { role: 'CURRENT_MANAGER', name: a.manager_name };
  else if (a.status === 'MANAGER_APPROVED') pendingWith = { role: 'HIRING_MANAGER', name: a.hiring_manager_name };
  else if (a.status === 'SHORTLISTED' || a.status === 'IN_INTERVIEWS') pendingWith = { role: 'HR', name: a.hr_name };
  return { stages, pendingWith, ended };
}
