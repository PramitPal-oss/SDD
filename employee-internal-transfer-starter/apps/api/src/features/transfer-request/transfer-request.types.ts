import type { ApprovalRoute } from '../transfer-approval/transfer-approval.types.js';

export type TransferStatus =
  | 'SUBMITTED'
  | 'PENDING_MANAGER_APPROVAL'
  | 'PENDING_HR_APPROVAL'
  | 'PENDING_CRO_APPROVAL'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED';

// Gate 1 decision: COMPLETED and REJECTED are terminal; everything else blocks a second request (BUS-RULE-011).
export const ACTIVE_TRANSFER_STATUSES: TransferStatus[] = [
  'SUBMITTED',
  'PENDING_MANAGER_APPROVAL',
  'PENDING_HR_APPROVAL',
  'PENDING_CRO_APPROVAL',
  'APPROVED',
  'IN_PROGRESS'
];

/**
 * The employee's complete organisational mapping, as the transfer journey needs it.
 *
 * `hrEmployeeId` / `hrvpEmployeeId` are resolved from `department_hr_assignments` rather than read
 * from a column on the employee row, so one mapping change moves every affected employee.
 */
export interface EmployeeContext {
  id: string;
  employeeCode: string;
  employmentStatus: string;
  departmentId: string;
  locationId: string;
  jobPositionId: string;
  managerEmployeeId: string | null;
  hrEmployeeId: string | null;
  hrvpEmployeeId: string | null;
  roles: string[];
  /** Display values for the employee's own current details. Read from the same one query. */
  employeeName: string;
  departmentName: string;
  locationName: string;
  jobPositionName: string;
  managerName: string | null;
  hrName: string | null;
  hrvpName: string | null;
}

export interface ReferenceOption {
  id: string;
  name: string;
}

export interface TransferOptions {
  departments: ReferenceOption[];
  locations: ReferenceOption[];
  jobPositions: ReferenceOption[];
}

/**
 * The employee's current assignment.
 *
 * The identifiers let the form refuse an unchanged request before submitting; the names and the
 * relationships let it *show* the employee what they are transferring from, which is what
 * BR-030 asks for wherever employee details are applicable.
 */
export interface CurrentAssignment {
  departmentId: string;
  locationId: string;
  jobPositionId: string;
  employeeId: string;
  employeeName: string;
  departmentName: string;
  locationName: string;
  jobPositionName: string;
  reportingManagerName: string | null;
  assignedHrName: string | null;
  assignedHrvpName: string | null;
  employmentStatus: string;
}

export interface CreateTransferRequestInput {
  proposedDepartmentId: string;
  proposedLocationId: string;
  proposedJobPositionId: string;
  effectiveDate: string;
  reason?: string;
}

export interface CreatedTransferRequest {
  requestId: string;
  status: TransferStatus;
  approvalRoute: ApprovalRoute;
  submittedAt: string;
}

export interface ActiveTransferSummary {
  requestId: string;
  status: TransferStatus;
}

export type ProposedReferenceField =
  | 'proposedDepartmentId'
  | 'proposedLocationId'
  | 'proposedJobPositionId';

export interface TransferRequestRepository {
  findEmployeeByPortalUserId(portalUserId: string): Promise<EmployeeContext | null>;
  loadOptions(): Promise<TransferOptions>;
  findInvalidReferences(input: CreateTransferRequestInput): Promise<ProposedReferenceField[]>;
  findActiveRequest(employeeId: string): Promise<ActiveTransferSummary | null>;
  /** True when at least one employee holds the organisation-level authority role. */
  organisationAuthorityExists(): Promise<boolean>;
  createRequest(
    employee: EmployeeContext,
    input: CreateTransferRequestInput,
    route: ApprovalRoute
  ): Promise<CreatedTransferRequest>;
}
