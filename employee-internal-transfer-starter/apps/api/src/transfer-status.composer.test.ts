import { composeStatusView } from './features/transfer-status/transfer-status.composer.js';
import type { StatusSource } from './features/transfer-status/transfer-status.types.js';

const base: StatusSource = {
  requestId: 'TRF-000001',
  status: 'PENDING_MANAGER_APPROVAL',
  approvalRoute: 'STANDARD',
  managerApproved: false,
  hrApproved: false,
  croApproved: false,
  activities: []
};

const allActivities = (overrides: Partial<Record<string, string>> = {}) => ([
  { activity: 'ORGANISATIONAL_UPDATE' as const, status: (overrides.ORGANISATIONAL_UPDATE ?? 'COMPLETED') as never },
  { activity: 'PAYROLL_UPDATE' as const, status: (overrides.PAYROLL_UPDATE ?? 'COMPLETED') as never },
  { activity: 'IT_ACCESS_UPDATE' as const, status: (overrides.IT_ACCESS_UPDATE ?? 'COMPLETED') as never },
  { activity: 'FACILITIES_UPDATE' as const, status: (overrides.FACILITIES_UPDATE ?? 'NOT_REQUIRED') as never }
]);

function stage(view: ReturnType<typeof composeStatusView>, name: string) {
  return view.stages.find((entry) => entry.stage === name)?.status;
}

describe('transfer-status-tracking.T07/T08 journey composition', () => {
  it('UT04 — manager review pending shows the manager as the pending stakeholder', () => {
    const view = composeStatusView(base);
    expect(view.overallStatus).toBe('PENDING_MANAGER_APPROVAL');
    expect(stage(view, 'REQUEST_SUBMITTED')).toBe('COMPLETED');
    expect(stage(view, 'MANAGER_REVIEW')).toBe('PENDING');
    expect(stage(view, 'HR_VALIDATION')).toBe('NOT_STARTED');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['Manager']);
  });

  it('UT05 — after manager approval HR becomes pending', () => {
    const view = composeStatusView({ ...base, status: 'PENDING_HR_APPROVAL', managerApproved: true });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('COMPLETED');
    expect(stage(view, 'HR_VALIDATION')).toBe('PENDING');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['HR']);
  });

  it('UT06 — both approval stages complete once HR approves', () => {
    const view = composeStatusView({ ...base, status: 'APPROVED', managerApproved: true, hrApproved: true });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('COMPLETED');
    expect(stage(view, 'HR_VALIDATION')).toBe('COMPLETED');
  });

  it('UT14 — downstream stages are NOT_STARTED before orchestration begins', () => {
    const view = composeStatusView({ ...base, status: 'APPROVED', managerApproved: true, hrApproved: true });
    expect(stage(view, 'ORGANISATIONAL_UPDATE')).toBe('NOT_STARTED');
    expect(stage(view, 'PAYROLL_UPDATE')).toBe('NOT_STARTED');
  });

  it('UT07 — in-progress downstream work lists every outstanding stakeholder', () => {
    const view = composeStatusView({
      ...base,
      status: 'IN_PROGRESS',
      managerApproved: true,
      hrApproved: true,
      activities: allActivities({ PAYROLL_UPDATE: 'PENDING', IT_ACCESS_UPDATE: 'IN_PROGRESS' })
    });
    expect(view.pendingActions.map((action) => action.stakeholder).sort()).toEqual(['IT', 'Payroll']);
    expect(stage(view, 'ORGANISATIONAL_UPDATE')).toBe('COMPLETED');
  });

  it('UT11 — a NOT_REQUIRED stage is never an outstanding action', () => {
    const view = composeStatusView({
      ...base, status: 'IN_PROGRESS', managerApproved: true, hrApproved: true,
      activities: allActivities({ PAYROLL_UPDATE: 'NOT_REQUIRED', IT_ACCESS_UPDATE: 'PENDING' })
    });
    expect(stage(view, 'PAYROLL_UPDATE')).toBe('NOT_REQUIRED');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['IT']);
  });

  it('UT15 — a failed stage is visible without completing the journey', () => {
    const view = composeStatusView({
      ...base, status: 'IN_PROGRESS', managerApproved: true, hrApproved: true,
      activities: allActivities({ IT_ACCESS_UPDATE: 'FAILED' })
    });
    expect(stage(view, 'IT_ACCESS_UPDATE')).toBe('FAILED');
    expect(stage(view, 'TRANSFER_COMPLETED')).not.toBe('COMPLETED');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['IT']);
  });

  it('UT10 — a completed journey has every required stage complete and nothing pending', () => {
    const view = composeStatusView({
      ...base, status: 'COMPLETED', managerApproved: true, hrApproved: true, activities: allActivities()
    });
    expect(view.overallStatus).toBe('COMPLETED');
    expect(stage(view, 'TRANSFER_COMPLETED')).toBe('COMPLETED');
    expect(view.pendingActions).toHaveLength(0);
  });

  it('UT08 — a manager rejection stops the journey without inventing a failure', () => {
    const view = composeStatusView({ ...base, status: 'REJECTED' });
    expect(view.overallStatus).toBe('REJECTED');
    expect(stage(view, 'MANAGER_REVIEW')).toBe('COMPLETED');
    expect(stage(view, 'HR_VALIDATION')).toBe('NOT_STARTED');
    expect(stage(view, 'TRANSFER_COMPLETED')).toBe('NOT_STARTED');
    expect(view.pendingActions).toHaveLength(0);
  });

  it('UT09 — an HR rejection keeps the completed manager stage visible', () => {
    const view = composeStatusView({ ...base, status: 'REJECTED', managerApproved: true });
    expect(view.overallStatus).toBe('REJECTED');
    expect(stage(view, 'MANAGER_REVIEW')).toBe('COMPLETED');
    expect(stage(view, 'HR_VALIDATION')).toBe('COMPLETED');
    expect(view.pendingActions).toHaveLength(0);
  });

  it('never contradicts itself: COMPLETED implies no outstanding required stage', () => {
    const view = composeStatusView({
      ...base, status: 'COMPLETED', managerApproved: true, hrApproved: true,
      activities: allActivities({ FACILITIES_UPDATE: 'NOT_REQUIRED' })
    });
    const outstanding = view.stages.filter((entry) => ['PENDING', 'NOT_STARTED', 'FAILED'].includes(entry.status));
    expect(outstanding).toHaveLength(0);
  });

  it('exposes no internal identifiers or technical error detail', () => {
    const serialised = JSON.stringify(composeStatusView({
      ...base, status: 'IN_PROGRESS', managerApproved: true, hrApproved: true,
      activities: allActivities({ IT_ACCESS_UPDATE: 'FAILED' })
    }));
    expect(serialised).not.toMatch(/uuid|employee_id|last_error|attempt_count|reference_id/i);
  });
});


describe('transfer-status-tracking.T09 route-aware journey composition', () => {
  // UT19 — a stage a route does not use is reported NOT_REQUIRED, never silently skipped.
  it('marks the manager stage NOT_REQUIRED for a manager transfer', () => {
    const view = composeStatusView({ ...base, approvalRoute: 'MANAGER_TRANSFER', status: 'PENDING_HR_APPROVAL' });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('NOT_REQUIRED');
    expect(stage(view, 'HR_VALIDATION')).toBe('PENDING');
    expect(stage(view, 'ORG_AUTHORITY_REVIEW')).toBe('NOT_STARTED');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['HR']);
  });

  it('marks the HR stage NOT_REQUIRED for an HR transfer', () => {
    const view = composeStatusView({ ...base, approvalRoute: 'HR_TRANSFER' });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('PENDING');
    expect(stage(view, 'HR_VALIDATION')).toBe('NOT_REQUIRED');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['Manager']);
  });

  it('never shows the organisation-level stage on a regular employee transfer', () => {
    expect(stage(composeStatusView(base), 'ORG_AUTHORITY_REVIEW')).toBe('NOT_REQUIRED');
  });

  // UT20 — the escalated stage becomes the pending stakeholder in its turn.
  it('shows the organisation-level authority as pending at the escalated stage', () => {
    const view = composeStatusView({
      ...base, approvalRoute: 'MANAGER_TRANSFER', status: 'PENDING_CRO_APPROVAL', hrApproved: true
    });
    expect(stage(view, 'HR_VALIDATION')).toBe('COMPLETED');
    expect(stage(view, 'ORG_AUTHORITY_REVIEW')).toBe('PENDING');
    expect(view.pendingActions.map((action) => action.stakeholder)).toEqual(['Organisation-Level Authority']);
  });

  it('completes both escalated stages once the authority approves', () => {
    const view = composeStatusView({
      ...base, approvalRoute: 'HR_TRANSFER', status: 'APPROVED', managerApproved: true, croApproved: true
    });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('COMPLETED');
    expect(stage(view, 'ORG_AUTHORITY_REVIEW')).toBe('COMPLETED');
    expect(view.pendingActions).toHaveLength(0);
  });

  it('reports the route it composed so the journey is explainable', () => {
    expect(composeStatusView({ ...base, approvalRoute: 'HR_TRANSFER' }).approvalRoute).toBe('HR_TRANSFER');
  });

  it('attributes a rejection to the stage that was awaiting a decision', () => {
    const view = composeStatusView({
      ...base, approvalRoute: 'MANAGER_TRANSFER', status: 'REJECTED', hrApproved: true
    });
    expect(stage(view, 'MANAGER_REVIEW')).toBe('NOT_REQUIRED');
    expect(stage(view, 'HR_VALIDATION')).toBe('COMPLETED');
    expect(stage(view, 'ORG_AUTHORITY_REVIEW')).toBe('COMPLETED');
    expect(view.pendingActions).toHaveLength(0);
  });
});
