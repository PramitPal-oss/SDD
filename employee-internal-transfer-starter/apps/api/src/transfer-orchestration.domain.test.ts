import {
  aggregateOrchestrationStatus,
  isActivityTransitionAllowed,
  resolveRequiredActivities
} from './features/transfer-orchestration/transfer-orchestration.domain.js';
import type { ActivityStatus, TransferSnapshot } from './features/transfer-orchestration/transfer-orchestration.types.js';

const unchanged: TransferSnapshot = {
  currentDepartmentId: 'dept-1',
  currentLocationId: 'loc-1',
  currentJobPositionId: 'role-1',
  proposedDepartmentId: 'dept-1',
  proposedLocationId: 'loc-1',
  proposedJobPositionId: 'role-1'
};

describe('transfer-downstream-orchestration.T04 applicability resolver', () => {
  it('AC3 — organisational update is always required', () => {
    expect(resolveRequiredActivities(unchanged).ORGANISATIONAL_UPDATE).toBe(true);
  });

  it('AC4 — Payroll is required when the department changes', () => {
    expect(resolveRequiredActivities({ ...unchanged, proposedDepartmentId: 'dept-2' }).PAYROLL_UPDATE).toBe(true);
  });

  it('AC4 — Payroll is required when the job position changes', () => {
    expect(resolveRequiredActivities({ ...unchanged, proposedJobPositionId: 'role-2' }).PAYROLL_UPDATE).toBe(true);
  });

  it('AC5 — Payroll is not required for a location-only move', () => {
    expect(resolveRequiredActivities({ ...unchanged, proposedLocationId: 'loc-2' }).PAYROLL_UPDATE).toBe(false);
  });

  it('AC6 — IT is required for a department, role or location change', () => {
    expect(resolveRequiredActivities({ ...unchanged, proposedDepartmentId: 'dept-2' }).IT_ACCESS_UPDATE).toBe(true);
    expect(resolveRequiredActivities({ ...unchanged, proposedJobPositionId: 'role-2' }).IT_ACCESS_UPDATE).toBe(true);
    expect(resolveRequiredActivities({ ...unchanged, proposedLocationId: 'loc-2' }).IT_ACCESS_UPDATE).toBe(true);
  });

  it('AC7 — Facilities is required only when the location changes', () => {
    expect(resolveRequiredActivities({ ...unchanged, proposedLocationId: 'loc-2' }).FACILITIES_UPDATE).toBe(true);
    expect(resolveRequiredActivities({ ...unchanged, proposedDepartmentId: 'dept-2' }).FACILITIES_UPDATE).toBe(false);
  });
});

describe('transfer-downstream-orchestration.T11 activity state transitions', () => {
  it('allows the normal progression', () => {
    expect(isActivityTransitionAllowed('PENDING', 'IN_PROGRESS')).toBe(true);
    expect(isActivityTransitionAllowed('IN_PROGRESS', 'COMPLETED')).toBe(true);
    expect(isActivityTransitionAllowed('PENDING', 'COMPLETED')).toBe(true);
    expect(isActivityTransitionAllowed('PENDING', 'FAILED')).toBe(true);
  });

  it('allows a failed activity to be reprocessed to success', () => {
    expect(isActivityTransitionAllowed('FAILED', 'IN_PROGRESS')).toBe(true);
    expect(isActivityTransitionAllowed('FAILED', 'COMPLETED')).toBe(true);
  });

  it('UT14 — treats a repeated completion as safe', () => {
    expect(isActivityTransitionAllowed('COMPLETED', 'COMPLETED')).toBe(true);
  });

  it('never silently undoes a completed activity or revives a non-applicable one', () => {
    expect(isActivityTransitionAllowed('COMPLETED', 'FAILED')).toBe(false);
    expect(isActivityTransitionAllowed('COMPLETED', 'PENDING')).toBe(false);
    expect(isActivityTransitionAllowed('NOT_REQUIRED', 'COMPLETED')).toBe(false);
  });
});

describe('transfer-downstream-orchestration.T14 aggregate status', () => {
  const activities = (statuses: ActivityStatus[]) => statuses.map((status, index) => ({
    activity: (['ORGANISATIONAL_UPDATE', 'PAYROLL_UPDATE', 'IT_ACCESS_UPDATE', 'FACILITIES_UPDATE'] as const)[index],
    status
  }));

  it('UT12 — completes only when every required activity completed', () => {
    expect(aggregateOrchestrationStatus(activities(['COMPLETED', 'COMPLETED', 'COMPLETED', 'COMPLETED']))).toBe('COMPLETED');
  });

  it('AC8/AC10 — NOT_REQUIRED activities do not block completion', () => {
    expect(aggregateOrchestrationStatus(activities(['COMPLETED', 'NOT_REQUIRED', 'COMPLETED', 'NOT_REQUIRED']))).toBe('COMPLETED');
  });

  it('UT13 — a pending required activity keeps the journey in progress', () => {
    expect(aggregateOrchestrationStatus(activities(['COMPLETED', 'PENDING', 'COMPLETED', 'NOT_REQUIRED']))).toBe('IN_PROGRESS');
  });

  it('UT11/UT16 — a failed required activity prevents completion', () => {
    expect(aggregateOrchestrationStatus(activities(['COMPLETED', 'COMPLETED', 'FAILED', 'NOT_REQUIRED']))).toBe('IN_PROGRESS');
  });

  it('treats NOT_STARTED and IN_PROGRESS as outstanding', () => {
    expect(aggregateOrchestrationStatus(activities(['NOT_STARTED', 'NOT_REQUIRED', 'NOT_REQUIRED', 'NOT_REQUIRED']))).toBe('IN_PROGRESS');
    expect(aggregateOrchestrationStatus(activities(['IN_PROGRESS', 'NOT_REQUIRED', 'NOT_REQUIRED', 'NOT_REQUIRED']))).toBe('IN_PROGRESS');
  });
});
