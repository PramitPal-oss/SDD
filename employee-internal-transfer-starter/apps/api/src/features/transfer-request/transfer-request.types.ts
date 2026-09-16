export type TransferStatus =
  | 'SUBMITTED'
  | 'PENDING_MANAGER_APPROVAL'
  | 'PENDING_HR_APPROVAL'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'REJECTED';

// Gate 1 decision: COMPLETED and REJECTED are terminal; everything else blocks a second request (BUS-RULE-011).
export const ACTIVE_TRANSFER_STATUSES: TransferStatus[] = [
  'SUBMITTED',
  'PENDING_MANAGER_APPROVAL',
  'PENDING_HR_APPROVAL',
  'APPROVED',
  'IN_PROGRESS'
];

export interface EmployeeContext {
  id: string;
  employeeCode: string;
  employmentStatus: string;
  departmentId: string;
  locationId: string;
  jobPositionId: string;
  managerEmployeeId: string | null;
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
  createRequest(employee: EmployeeContext, input: CreateTransferRequestInput): Promise<CreatedTransferRequest>;
}
