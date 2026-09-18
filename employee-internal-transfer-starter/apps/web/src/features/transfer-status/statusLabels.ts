// Single place that turns workflow values into employee-friendly wording, so no component re-derives it.
const OVERALL_STATUS_LABELS: Record<string, string> = {
  SUBMITTED: 'Submitted',
  PENDING_MANAGER_APPROVAL: 'Awaiting manager confirmation',
  PENDING_HR_APPROVAL: 'Awaiting HR validation',
  PENDING_CRO_APPROVAL: 'Awaiting organisation-level approval',
  APPROVED: 'Approved',
  IN_PROGRESS: 'Transfer processing',
  COMPLETED: 'Transfer completed',
  REJECTED: 'Transfer rejected'
};

const STAGE_LABELS: Record<string, string> = {
  REQUEST_SUBMITTED: 'Request submitted',
  MANAGER_REVIEW: 'Manager review',
  HR_VALIDATION: 'HR validation',
  ORG_AUTHORITY_REVIEW: 'Organisation-level approval',
  ORGANISATIONAL_UPDATE: 'Organisational update',
  PAYROLL_UPDATE: 'Payroll',
  IT_ACCESS_UPDATE: 'IT access',
  FACILITIES_UPDATE: 'Facilities',
  TRANSFER_COMPLETED: 'Transfer complete'
};

const STAGE_STATUS_LABELS: Record<string, string> = {
  NOT_STARTED: 'Not started',
  PENDING: 'In progress',
  COMPLETED: 'Completed',
  FAILED: 'Needs attention',
  NOT_REQUIRED: 'Not required'
};

export const overallStatusLabel = (value: string): string => OVERALL_STATUS_LABELS[value] ?? value;
export const stageLabel = (value: string): string => STAGE_LABELS[value] ?? value;
export const stageStatusLabel = (value: string): string => STAGE_STATUS_LABELS[value] ?? value;
