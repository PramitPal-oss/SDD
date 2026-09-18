import { apiClient } from '../../lib/apiClient';

export interface ReferenceOption { id: string; name: string }
/**
 * The employee's present assignment.
 *
 * The identifiers let the form refuse an unchanged request before submitting; the names and
 * relationships let it show the employee the details they are transferring from (BR-029, BR-030).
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
export interface TransferOptions {
  departments: ReferenceOption[];
  locations: ReferenceOption[];
  jobPositions: ReferenceOption[];
  currentAssignment: CurrentAssignment;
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
  status: string;
  submittedAt?: string;
}
export interface FieldErrorDetail { field: string; message: string }

export async function loadTransferOptions(): Promise<TransferOptions> {
  const response = await apiClient.get<TransferOptions>('/v1/internal-transfers/options');
  return response.data;
}

export async function submitTransferRequest(input: CreateTransferRequestInput): Promise<CreatedTransferRequest> {
  const response = await apiClient.post<CreatedTransferRequest>('/v1/internal-transfers', input);
  return response.data;
}
