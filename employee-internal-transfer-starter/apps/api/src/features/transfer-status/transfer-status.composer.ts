import type { ActivityStatus, ActivityType } from '../transfer-orchestration/transfer-orchestration.types.js';
import type { TransferStatus } from '../transfer-request/transfer-request.types.js';
import { stagesForRoute } from '../transfer-approval/transfer-approval.workflow.js';
import type {
  PendingAction,
  StageName,
  StageStatus,
  StageView,
  StatusSource,
  StatusView
} from './transfer-status.types.js';

/**
 * The approval stages, in the order the employee-facing journey presents them.
 *
 * Which of them a given transfer actually uses depends on its approval route: a manager's own
 * transfer has no manager-confirmation stage, and a regular employee's transfer has no
 * organisation-level stage. An unused stage is reported as NOT_REQUIRED rather than omitted, so the
 * journey keeps one shape and an employee can see that a stage was not skipped by accident.
 */
const APPROVAL_STAGES: Array<{
  stage: StageName;
  pendingStatus: TransferStatus;
  stakeholder: string;
  action: string;
  approved: (source: StatusSource) => boolean;
}> = [
  {
    stage: 'MANAGER_REVIEW',
    pendingStatus: 'PENDING_MANAGER_APPROVAL',
    stakeholder: 'Manager',
    action: 'Confirm the proposed transfer',
    approved: (source) => source.managerApproved
  },
  {
    stage: 'HR_VALIDATION',
    pendingStatus: 'PENDING_HR_APPROVAL',
    stakeholder: 'HR',
    action: 'Validate transfer eligibility',
    approved: (source) => source.hrApproved
  },
  {
    stage: 'ORG_AUTHORITY_REVIEW',
    pendingStatus: 'PENDING_CRO_APPROVAL',
    stakeholder: 'Organisation-Level Authority',
    action: 'Provide escalated approval',
    approved: (source) => source.croApproved
  }
];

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
  const { status } = source;
  const rejected = status === 'REJECTED';
  const required = new Set(stagesForRoute(source.approvalRoute));
  const activityByType = new Map(source.activities.map((entry) => [entry.activity, entry.status]));

  /*
   * A rejection concluded the stage it happened at; it is not a technical failure. The rejecting
   * stage is the first required stage that carries no recorded approval, so a rejection is reported
   * as "this stage reached a decision" without the journey inventing which one.
   */
  const rejectedAt = rejected
    ? APPROVAL_STAGES.find((entry) => required.has(entry.pendingStatus) && !entry.approved(source))?.stage
    : undefined;

  const approvalStages: StageView[] = APPROVAL_STAGES.map((entry) => {
    if (!required.has(entry.pendingStatus)) return { stage: entry.stage, status: 'NOT_REQUIRED' as StageStatus };
    if (entry.approved(source)) return { stage: entry.stage, status: 'COMPLETED' as StageStatus };
    if (rejected) {
      return { stage: entry.stage, status: (entry.stage === rejectedAt ? 'COMPLETED' : 'NOT_STARTED') as StageStatus };
    }
    return {
      stage: entry.stage,
      status: (status === entry.pendingStatus ? 'PENDING' : 'NOT_STARTED') as StageStatus
    };
  });

  const stages: StageView[] = [
    { stage: 'REQUEST_SUBMITTED', status: 'COMPLETED' },
    ...approvalStages,
    ...DOWNSTREAM_STAGES.map(({ stage, activity }) => ({
      stage,
      status: rejected ? ('NOT_STARTED' as StageStatus) : activityToStageStatus(activityByType.get(activity))
    })),
    { stage: 'TRANSFER_COMPLETED', status: status === 'COMPLETED' ? 'COMPLETED' : 'NOT_STARTED' }
  ];

  const pendingActions: PendingAction[] = [];
  if (!rejected && status !== 'COMPLETED') {
    for (const entry of APPROVAL_STAGES) {
      const stageStatus = approvalStages.find((view) => view.stage === entry.stage)?.status;
      if (stageStatus === 'PENDING') {
        pendingActions.push({ stakeholder: entry.stakeholder, action: entry.action, status: 'PENDING' });
      }
    }
    for (const { activity, stakeholder, action } of DOWNSTREAM_STAGES) {
      const activityStatus = activityByType.get(activity);
      if (activityStatus && OUTSTANDING_ACTIVITY.includes(activityStatus)) {
        pendingActions.push({ stakeholder, action, status: 'PENDING' });
      }
    }
  }

  return {
    requestId: source.requestId,
    overallStatus: status,
    approvalRoute: source.approvalRoute,
    pendingActions,
    stages
  };
}
