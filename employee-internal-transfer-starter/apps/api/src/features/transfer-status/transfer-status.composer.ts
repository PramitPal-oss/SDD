import type { ActivityStatus, ActivityType } from '../transfer-orchestration/transfer-orchestration.types.js';
import type {
  PendingAction,
  StageName,
  StageStatus,
  StageView,
  StatusSource,
  StatusView
} from './transfer-status.types.js';

const DOWNSTREAM_STAGES: Array<{ stage: StageName; activity: ActivityType; stakeholder: string; action: string }> = [
  { stage: 'ORGANISATIONAL_UPDATE', activity: 'ORGANISATIONAL_UPDATE', stakeholder: 'Organisational Administration', action: 'Update employee organisational information' },
  { stage: 'PAYROLL_UPDATE', activity: 'PAYROLL_UPDATE', stakeholder: 'Payroll', action: 'Apply payroll changes' },
  { stage: 'IT_ACCESS_UPDATE', activity: 'IT_ACCESS_UPDATE', stakeholder: 'IT', action: 'Update system access' },
  { stage: 'FACILITIES_UPDATE', activity: 'FACILITIES_UPDATE', stakeholder: 'Facilities', action: 'Arrange workplace requirements' }
];

// Only these downstream states still require somebody to act.
const OUTSTANDING_ACTIVITY: ActivityStatus[] = ['NOT_STARTED', 'PENDING', 'IN_PROGRESS', 'FAILED'];

function activityToStageStatus(status: ActivityStatus | undefined): StageStatus {
  if (!status) return 'NOT_STARTED';
  switch (status) {
    case 'COMPLETED': return 'COMPLETED';
    case 'FAILED': return 'FAILED';
    case 'NOT_REQUIRED': return 'NOT_REQUIRED';
    case 'PENDING':
    case 'IN_PROGRESS': return 'PENDING';
    default: return 'NOT_STARTED';
  }
}

export function composeStatusView(source: StatusSource): StatusView {
  const { status, managerApproved, hrApproved } = source;
  const rejected = status === 'REJECTED';
  const activityByType = new Map(source.activities.map((entry) => [entry.activity, entry.status]));

  // A rejection concluded the stage it happened at; it is not a technical failure.
  const managerStage: StageStatus = managerApproved || rejected
    ? 'COMPLETED'
    : status === 'PENDING_MANAGER_APPROVAL' ? 'PENDING' : 'NOT_STARTED';

  const hrStage: StageStatus = hrApproved || (rejected && managerApproved)
    ? 'COMPLETED'
    : !rejected && status === 'PENDING_HR_APPROVAL' ? 'PENDING' : 'NOT_STARTED';

  const stages: StageView[] = [
    { stage: 'REQUEST_SUBMITTED', status: 'COMPLETED' },
    { stage: 'MANAGER_REVIEW', status: managerStage },
    { stage: 'HR_VALIDATION', status: hrStage },
    ...DOWNSTREAM_STAGES.map(({ stage, activity }) => ({
      stage,
      status: rejected ? ('NOT_STARTED' as StageStatus) : activityToStageStatus(activityByType.get(activity))
    })),
    { stage: 'TRANSFER_COMPLETED', status: status === 'COMPLETED' ? 'COMPLETED' : 'NOT_STARTED' }
  ];

  const pendingActions: PendingAction[] = [];
  if (!rejected && status !== 'COMPLETED') {
    if (managerStage === 'PENDING') {
      pendingActions.push({ stakeholder: 'Manager', action: 'Confirm the proposed transfer', status: 'PENDING' });
    }
    if (hrStage === 'PENDING') {
      pendingActions.push({ stakeholder: 'HR', action: 'Validate transfer eligibility', status: 'PENDING' });
    }
    for (const { activity, stakeholder, action } of DOWNSTREAM_STAGES) {
      const activityStatus = activityByType.get(activity);
      if (activityStatus && OUTSTANDING_ACTIVITY.includes(activityStatus)) {
        pendingActions.push({ stakeholder, action, status: 'PENDING' });
      }
    }
  }

  return { requestId: source.requestId, overallStatus: status, pendingActions, stages };
}
