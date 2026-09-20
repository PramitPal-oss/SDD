import { jest } from '@jest/globals';
import { TransferRequestService } from './features/transfer-request/transfer-request.service.js';
import { TransferRequestError } from './features/transfer-request/transfer-request.errors.js';
import {
  ACTIVE_TRANSFER_STATUSES,
  TRANSFER_STATUSES
} from './features/transfer-request/transfer-request.types.js';
import type { EmployeeContext, TransferRequestRepository } from './features/transfer-request/transfer-request.types.js';

const employee: EmployeeContext = {
  id: 'emp-1',
  employeeCode: 'E001',
  employmentStatus: 'ACTIVE',
  departmentId: 'dept-current',
  locationId: 'loc-current',
  jobPositionId: 'role-current',
  managerEmployeeId: 'mgr-1',
  hrEmployeeId: 'hr-1',
  hrvpEmployeeId: 'vp-1',
  roles: ['EMPLOYEE'],
  employeeName: 'Pramit Pal',
  departmentName: 'Research & Development',
  locationName: 'Kolkata',
  jobPositionName: 'Software Engineer',
  managerName: 'Aditya Saha',
  hrName: 'Ankita Dutta',
  hrvpName: 'Sanjana Ghosh'
};

const input = {
  proposedDepartmentId: 'dept-new',
  proposedLocationId: 'loc-new',
  proposedJobPositionId: 'role-new',
  effectiveDate: '2999-10-01',
  reason: 'Career growth'
};

function buildRepository(overrides: Partial<TransferRequestRepository> = {}): TransferRequestRepository {
  return {
    findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
      .mockResolvedValue(employee),
    loadOptions: jest.fn<TransferRequestRepository['loadOptions']>().mockResolvedValue({
      departments: [{ id: 'dept-new', name: 'Engineering' }],
      locations: [{ id: 'loc-new', name: 'Bengaluru' }],
      jobPositions: [{ id: 'role-new', name: 'Senior Engineer' }]
    }),
    findInvalidReferences: jest.fn<TransferRequestRepository['findInvalidReferences']>().mockResolvedValue([]),
    findActiveRequest: jest.fn<TransferRequestRepository['findActiveRequest']>().mockResolvedValue(null),
    organisationAuthorityExists: jest.fn<TransferRequestRepository['organisationAuthorityExists']>()
      .mockResolvedValue(true),
    createRequest: jest.fn<TransferRequestRepository['createRequest']>().mockResolvedValue({
      requestId: 'TRF-000001',
      status: 'SUBMITTED',
      approvalRoute: 'STANDARD',
      submittedAt: '2026-09-16T11:00:00.000Z'
    }),
    ...overrides
  } as TransferRequestRepository;
}

const employeeArgument = (repository: TransferRequestRepository): EmployeeContext =>
  (repository.createRequest as jest.Mock).mock.calls[0][0] as EmployeeContext;

describe('employee-transfer-request.T02/T03 employee context and options', () => {
  it('UT01 — resolves the authenticated employee before allowing creation', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await service.getOptions('portal-user-1');
    expect(repository.findEmployeeByPortalUserId).toHaveBeenCalledWith('portal-user-1');
  });

  it('UT01 — refuses when the portal identity does not map to an employee record', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>().mockResolvedValue(null)
    });
    const service = new TransferRequestService({ repository });
    await expect(service.getOptions('ghost')).rejects.toMatchObject({ status: 403 });
    await expect(service.submit('ghost', input)).rejects.toMatchObject({ status: 403 });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('refuses an employee who is not ACTIVE, per the approved eligibility decision', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, employmentStatus: 'INACTIVE' })
    });
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', input)).rejects.toMatchObject({ status: 403 });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('UT02 — returns department, location and job-position options', async () => {
    const service = new TransferRequestService({ repository: buildRepository() });
    const options = await service.getOptions('portal-user-1');
    expect(options.departments).toHaveLength(1);
    expect(options.locations).toHaveLength(1);
    expect(options.jobPositions).toHaveLength(1);
  });

  // UT14 — the form needs the current assignment to refuse an unchanged selection before submitting.
  it('returns the employee current assignment alongside the options', async () => {
    const service = new TransferRequestService({ repository: buildRepository() });
    const options = await service.getOptions('portal-user-1');
    expect(options.currentAssignment).toEqual({
      departmentId: 'dept-current',
      locationId: 'loc-current',
      jobPositionId: 'role-current',
      employeeId: 'E001',
      employeeName: 'Pramit Pal',
      departmentName: 'Research & Development',
      locationName: 'Kolkata',
      jobPositionName: 'Software Engineer',
      reportingManagerName: 'Aditya Saha',
      assignedHrName: 'Ankita Dutta',
      assignedHrvpName: 'Sanjana Ghosh',
      employmentStatus: 'ACTIVE'
    });
  });
});

describe('employee-transfer-request.T06/T07/T08 submission rules', () => {
  it('UT07 — rejects an unknown organisational reference and creates nothing', async () => {
    const repository = buildRepository({
      findInvalidReferences: jest.fn<TransferRequestRepository['findInvalidReferences']>()
        .mockResolvedValue(['proposedDepartmentId'])
    });
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', input)).rejects.toMatchObject({ status: 404 });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('UT08 — rejects a second request while one is active and creates nothing', async () => {
    const repository = buildRepository({
      findActiveRequest: jest.fn<TransferRequestRepository['findActiveRequest']>()
        .mockResolvedValue({ requestId: 'TRF-000001', status: 'PENDING_MANAGER_APPROVAL' })
    });
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', input)).rejects.toMatchObject({
      status: 409,
      code: 'ACTIVE_TRANSFER_EXISTS'
    });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  /**
   * BUS-RULE-011 / AC7, spec decisions 18 and 19. Every test above reaches the rule through a mocked
   * repository, so nothing pinned the status set itself: `PENDING_CRO_APPROVAL` was added to the
   * workflow without any test failing. These two assert the rule's shape instead of its wording.
   */
  it('UT08 — every non-terminal status blocks a second request', () => {
    for (const status of TRANSFER_STATUSES) {
      const terminal = status === 'COMPLETED' || status === 'REJECTED';
      expect(ACTIVE_TRANSFER_STATUSES.includes(status)).toBe(!terminal);
    }
  });

  it('UT08 — an approval stage awaiting the organisation-level authority still blocks', async () => {
    const repository = buildRepository({
      findActiveRequest: jest.fn<TransferRequestRepository['findActiveRequest']>()
        .mockResolvedValue({ requestId: 'TRF-000003', status: 'PENDING_CRO_APPROVAL' })
    });
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', input)).rejects.toMatchObject({
      status: 409,
      code: 'ACTIVE_TRANSFER_EXISTS'
    });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('UT09 — always associates the request with the authenticated employee', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await service.submit('portal-user-1', { ...input, employeeId: 'someone-else' });
    expect(employeeArgument(repository).id).toBe('emp-1');
  });

  it('UT10/UT11 — creates exactly one request in SUBMITTED status', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    const result = await service.submit('portal-user-1', input);
    expect(repository.createRequest).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ requestId: 'TRF-000001', status: 'SUBMITTED' });
  });

  it('UT12 — passes the current organisational snapshot to persistence', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await service.submit('portal-user-1', input);
    expect(employeeArgument(repository)).toMatchObject({
      departmentId: 'dept-current',
      locationId: 'loc-current',
      jobPositionId: 'role-current',
      managerEmployeeId: 'mgr-1',
      hrEmployeeId: 'hr-1',
      hrvpEmployeeId: 'vp-1'
    });
  });

  it('UT13 — surfaces a persistence failure without reporting a created request', async () => {
    const repository = buildRepository({
      createRequest: jest.fn<TransferRequestRepository['createRequest']>()
        .mockRejectedValue(new Error('connection terminated unexpectedly'))
    });
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', input)).rejects.toThrow();
  });

  it('validates the payload before touching persistence', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', { ...input, effectiveDate: '2000-01-01' }))
      .rejects.toBeInstanceOf(TransferRequestError);
    expect(repository.createRequest).not.toHaveBeenCalled();
  });
});

describe('employee-transfer-request.T09 same-assignment prevention', () => {
  const unchanged = {
    ...input,
    proposedDepartmentId: 'dept-current',
    proposedLocationId: 'loc-current',
    proposedJobPositionId: 'role-current'
  };

  // UT15 — a request for the assignment the employee already holds is not a transfer.
  it('refuses a request whose location, department and role all match the current assignment', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await expect(service.submit('portal-user-1', unchanged)).rejects.toMatchObject({
      status: 400,
      code: 'UNCHANGED_ASSIGNMENT'
    });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('names every field the employee must change', async () => {
    const service = new TransferRequestService({ repository: buildRepository() });
    await expect(service.submit('portal-user-1', unchanged)).rejects.toMatchObject({
      fieldErrors: expect.arrayContaining([
        expect.objectContaining({ field: 'proposedDepartmentId' }),
        expect.objectContaining({ field: 'proposedLocationId' }),
        expect.objectContaining({ field: 'proposedJobPositionId' })
      ])
    });
  });

  // UT16 — changing any single dimension remains a valid transfer (Gate 1 decisions 4 and 5).
  it.each([
    ['location', { ...unchanged, proposedLocationId: 'loc-new' }],
    ['department', { ...unchanged, proposedDepartmentId: 'dept-new' }],
    ['role', { ...unchanged, proposedJobPositionId: 'role-new' }]
  ])('accepts a request that changes only the %s', async (_dimension, payload) => {
    const repository = buildRepository();
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', payload))
      .resolves.toMatchObject({ requestId: 'TRF-000001' });
    expect(repository.createRequest).toHaveBeenCalledTimes(1);
  });

  it('refuses the unchanged assignment before consulting persistence', async () => {
    const repository = buildRepository();
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', unchanged)).rejects.toThrow();
    expect(repository.findInvalidReferences).not.toHaveBeenCalled();
    expect(repository.findActiveRequest).not.toHaveBeenCalled();
  });
});

describe('employee-transfer-request.T10 approval route selection', () => {
  // UT17 — the approval chain is fixed at submission from the employee's own roles.
  it.each([
    [['EMPLOYEE'], 'STANDARD'],
    [['EMPLOYEE', 'MANAGER'], 'MANAGER_TRANSFER'],
    [['EMPLOYEE', 'HR'], 'HR_TRANSFER'],
    [['EMPLOYEE', 'HRVP'], 'HR_TRANSFER']
  ])('records the %j employee on the %s route', async (roles, route) => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, roles: roles as string[] })
    });
    await new TransferRequestService({ repository }).submit('portal-user-1', input);
    expect((repository.createRequest as jest.Mock).mock.calls[0][2]).toBe(route);
  });

  // UT18 — a request whose chain has no reachable approver is refused rather than left stalled.
  it('refuses a standard transfer when the employee has no reporting manager', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, managerEmployeeId: null })
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .rejects.toMatchObject({ status: 409, code: 'APPROVER_UNAVAILABLE' });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('refuses a standard transfer when no HR is mapped to the employee', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, hrEmployeeId: null, hrvpEmployeeId: null })
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .rejects.toMatchObject({ status: 409, code: 'APPROVER_UNAVAILABLE' });
  });

  it('falls back to the HRVP when the employee is their own department HR', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, hrEmployeeId: 'emp-1' })
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .resolves.toMatchObject({ requestId: 'TRF-000001' });
  });

  it('refuses an escalated route when no organisation-level authority exists', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, roles: ['EMPLOYEE', 'MANAGER'] }),
      organisationAuthorityExists: jest.fn<TransferRequestRepository['organisationAuthorityExists']>()
        .mockResolvedValue(false)
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .rejects.toMatchObject({ status: 409, code: 'APPROVER_UNAVAILABLE' });
    expect(repository.createRequest).not.toHaveBeenCalled();
  });

  it('does not require a reporting manager for a manager transfer', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, roles: ['EMPLOYEE', 'MANAGER'], managerEmployeeId: null })
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .resolves.toMatchObject({ requestId: 'TRF-000001' });
  });

  it('does not require an assigned HR for an HR transfer', async () => {
    const repository = buildRepository({
      findEmployeeByPortalUserId: jest.fn<TransferRequestRepository['findEmployeeByPortalUserId']>()
        .mockResolvedValue({ ...employee, roles: ['EMPLOYEE', 'HR'], hrEmployeeId: null, hrvpEmployeeId: null })
    });
    await expect(new TransferRequestService({ repository }).submit('portal-user-1', input))
      .resolves.toMatchObject({ requestId: 'TRF-000001' });
  });
});
