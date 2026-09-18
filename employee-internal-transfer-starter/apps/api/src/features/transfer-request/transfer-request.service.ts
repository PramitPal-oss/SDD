import { TransferRequestError } from './transfer-request.errors.js';
import { parseCreateTransferRequest } from './transfer-request.validator.js';
import { routeForSubjectRoles } from '../transfer-approval/transfer-approval.workflow.js';
import type { ApprovalRoute } from '../transfer-approval/transfer-approval.types.js';
import type {
  CreatedTransferRequest,
  CreateTransferRequestInput,
  CurrentAssignment,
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

const UNCHANGED_MESSAGE =
  'A transfer must change at least one of location, department or role or job position';

export interface TransferOptionsResponse extends TransferOptions {
  currentAssignment: CurrentAssignment;
}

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

  /**
   * Returns the selectable reference data together with the employee's current assignment.
   *
   * The identifiers let the form refuse an unchanged selection before submitting — a rule the
   * server enforces again, and a database constraint after that. The names and relationships let
   * the form show the employee the details they are transferring *from*, which is what BR-030 asks
   * for wherever employee details are applicable.
   */
  async getOptions(portalUserId: string): Promise<TransferOptionsResponse> {
    const employee = await this.resolveEmployee(portalUserId);
    const options = await this.repository.loadOptions();
    return {
      ...options,
      currentAssignment: {
        departmentId: employee.departmentId,
        locationId: employee.locationId,
        jobPositionId: employee.jobPositionId,
        employeeId: employee.employeeCode,
        employeeName: employee.employeeName,
        departmentName: employee.departmentName,
        locationName: employee.locationName,
        jobPositionName: employee.jobPositionName,
        reportingManagerName: employee.managerName,
        assignedHrName: employee.hrName,
        assignedHrvpName: employee.hrvpName,
        employmentStatus: employee.employmentStatus
      }
    };
  }

  async submit(portalUserId: string, payload: unknown): Promise<CreatedTransferRequest> {
    const employee = await this.resolveEmployee(portalUserId);
    this.assertEligible(employee);

    const input = parseCreateTransferRequest(payload);
    this.assertAssignmentChanges(employee, input);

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

    const route = routeForSubjectRoles(employee.roles);
    await this.assertApproversAvailable(employee, route);

    const created = await this.repository.createRequest(employee, input, route);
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

  /**
   * An internal transfer to the assignment the employee already holds is not a transfer. All three
   * of location, department and role must match the current assignment for this to trigger;
   * changing any one of them is an accepted transfer (Gate 1 decisions 4 and 5 are unchanged).
   */
  private assertAssignmentChanges(employee: EmployeeContext, input: CreateTransferRequestInput): void {
    const unchanged =
      input.proposedDepartmentId === employee.departmentId &&
      input.proposedLocationId === employee.locationId &&
      input.proposedJobPositionId === employee.jobPositionId;

    if (!unchanged) return;

    throw new TransferRequestError(400, 'UNCHANGED_ASSIGNMENT', UNCHANGED_MESSAGE, [
      { field: 'proposedDepartmentId', message: UNCHANGED_MESSAGE },
      { field: 'proposedLocationId', message: UNCHANGED_MESSAGE },
      { field: 'proposedJobPositionId', message: UNCHANGED_MESSAGE }
    ]);
  }

  /**
   * A request whose approval chain has no reachable approver would be submitted and then stall
   * silently. Refusing at submission keeps the failure visible and keeps the employee's one active
   * request slot free.
   */
  private async assertApproversAvailable(
    employee: EmployeeContext,
    route: ApprovalRoute
  ): Promise<void> {
    const hasManager = Boolean(employee.managerEmployeeId) && employee.managerEmployeeId !== employee.id;
    // An employee who happens to be their own department's HR cannot approve their own transfer;
    // the HRVP is then the eligible approver.
    const hasHr =
      (Boolean(employee.hrEmployeeId) && employee.hrEmployeeId !== employee.id) ||
      (Boolean(employee.hrvpEmployeeId) && employee.hrvpEmployeeId !== employee.id);

    const missing: string[] = [];
    if (route !== 'MANAGER_TRANSFER' && !hasManager) missing.push('reporting manager');
    if (route !== 'HR_TRANSFER' && !hasHr) missing.push('assigned HR');
    if (route !== 'STANDARD' && !(await this.repository.organisationAuthorityExists())) {
      missing.push('organisation-level authority');
    }

    if (missing.length > 0) {
      throw new TransferRequestError(
        409,
        'APPROVER_UNAVAILABLE',
        `Your organisational mapping is incomplete: no ${missing.join(' and no ')} is assigned. Contact employee data administration.`
      );
    }
  }
}
