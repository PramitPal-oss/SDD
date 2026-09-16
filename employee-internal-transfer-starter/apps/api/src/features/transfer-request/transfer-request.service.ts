import { TransferRequestError } from './transfer-request.errors.js';
import { parseCreateTransferRequest } from './transfer-request.validator.js';
import type {
  CreatedTransferRequest,
  EmployeeContext,
  ProposedReferenceField,
  TransferOptions,
  TransferRequestRepository
} from './transfer-request.types.js';

const REFERENCE_LABELS: Record<ProposedReferenceField, string> = {
  proposedDepartmentId: 'Selected department is not available',
  proposedLocationId: 'Selected location is not available',
  proposedJobPositionId: 'Selected role or job position is not available'
};

export interface TransferRequestServiceDependencies {
  repository: TransferRequestRepository;
  onSubmitted?: (requestId: string) => Promise<void>;
}

export class TransferRequestService {
  private readonly repository: TransferRequestRepository;
  private readonly onSubmitted?: (requestId: string) => Promise<void>;

  constructor({ repository, onSubmitted }: TransferRequestServiceDependencies) {
    this.repository = repository;
    this.onSubmitted = onSubmitted;
  }

  async getOptions(portalUserId: string): Promise<TransferOptions> {
    await this.resolveEmployee(portalUserId);
    return this.repository.loadOptions();
  }

  async submit(portalUserId: string, payload: unknown): Promise<CreatedTransferRequest> {
    const employee = await this.resolveEmployee(portalUserId);
    this.assertEligible(employee);

    const input = parseCreateTransferRequest(payload);

    const invalidReferences = await this.repository.findInvalidReferences(input);
    if (invalidReferences.length > 0) {
      throw new TransferRequestError(
        404,
        'INVALID_REFERENCE',
        'Selected organisational reference does not exist',
        invalidReferences.map((field) => ({ field, message: REFERENCE_LABELS[field] }))
      );
    }

    const active = await this.repository.findActiveRequest(employee.id);
    if (active) {
      throw new TransferRequestError(
        409,
        'ACTIVE_TRANSFER_EXISTS',
        'An active internal transfer request already exists'
      );
    }

    const created = await this.repository.createRequest(employee, input);
    if (this.onSubmitted) await this.onSubmitted(created.requestId);
    return created;
  }

  private async resolveEmployee(portalUserId: string): Promise<EmployeeContext> {
    const employee = await this.repository.findEmployeeByPortalUserId(portalUserId);
    if (!employee) {
      throw new TransferRequestError(
        403,
        'EMPLOYEE_CONTEXT_REQUIRED',
        'You are not permitted to use the Internal Transfer journey'
      );
    }
    return employee;
  }

  private assertEligible(employee: EmployeeContext): void {
    if (employee.employmentStatus.toUpperCase() !== 'ACTIVE') {
      throw new TransferRequestError(
        403,
        'EMPLOYEE_NOT_ELIGIBLE',
        'You are not currently eligible to initiate an internal transfer'
      );
    }
  }
}
