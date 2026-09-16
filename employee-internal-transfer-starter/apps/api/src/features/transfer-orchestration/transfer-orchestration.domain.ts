import type {
  ActivityState,
  ActivityStatus,
  ActivityType,
  OrchestrationStatus,
  TransferSnapshot
} from './transfer-orchestration.types.js';

/**
 * Applicability rules approved at Gate 1, each traced to a BRD business rule:
 * Payroll  — BUS-RULE-014 (department or role change carries payroll impact)
 * IT       — BUS-RULE-016 (department, role or location change alters access)
 * Facility — BUS-RULE-015 (location change only)
 */
export function resolveRequiredActivities(snapshot: TransferSnapshot): Record<ActivityType, boolean> {
  const departmentChanged = snapshot.currentDepartmentId !== snapshot.proposedDepartmentId;
  const locationChanged = snapshot.currentLocationId !== snapshot.proposedLocationId;
  const roleChanged = snapshot.currentJobPositionId !== snapshot.proposedJobPositionId;

  return {
    ORGANISATIONAL_UPDATE: true,
    PAYROLL_UPDATE: departmentChanged || roleChanged,
    IT_ACCESS_UPDATE: departmentChanged || roleChanged || locationChanged,
    FACILITIES_UPDATE: locationChanged
  };
}

const ALLOWED_ACTIVITY_TRANSITIONS: Record<ActivityStatus, ActivityStatus[]> = {
  NOT_STARTED: ['PENDING', 'IN_PROGRESS', 'COMPLETED', 'FAILED'],
  PENDING: ['IN_PROGRESS', 'COMPLETED', 'FAILED'],
  IN_PROGRESS: ['COMPLETED', 'FAILED'],
  // A failed activity is reprocessed manually; success must remain reachable.
  FAILED: ['IN_PROGRESS', 'COMPLETED', 'FAILED'],
  // Repeating a completion is safe and idempotent; regressing out of it is not.
  COMPLETED: ['COMPLETED'],
  NOT_REQUIRED: []
};

export function isActivityTransitionAllowed(from: ActivityStatus, to: ActivityStatus): boolean {
  return ALLOWED_ACTIVITY_TRANSITIONS[from]?.includes(to) ?? false;
}

const OUTSTANDING: ActivityStatus[] = ['NOT_STARTED', 'PENDING', 'IN_PROGRESS', 'FAILED'];

export function aggregateOrchestrationStatus(activities: ActivityState[]): OrchestrationStatus {
  const outstanding = activities.some((activity) => OUTSTANDING.includes(activity.status));
  return outstanding ? 'IN_PROGRESS' : 'COMPLETED';
}
