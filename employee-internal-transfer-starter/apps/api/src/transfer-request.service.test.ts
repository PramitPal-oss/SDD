import { jest } from '@jest/globals';
import { TransferRequestService } from './features/transfer-request/transfer-request.service.js';
import { TransferRequestError } from './features/transfer-request/transfer-request.errors.js';
import type { EmployeeContext, TransferRequestRepository } from './features/transfer-request/transfer-request.types.js';

const employee: EmployeeContext = {
  id: 'emp-1',
  employeeCode: 'E001',
  employmentStatus: 'ACTIVE',
  departmentId: 'dept-current',
  locationId: 'loc-current',
  jobPositionId: 'role-current',
  managerEmployeeId: 'mgr-1'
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
    createRequest: jest.fn<TransferRequestRepository['createRequest']>().mockResolvedValue({
      requestId: 'TRF-000001',
      status: 'SUBMITTED',
      submittedAt: '2026-09-16T11:00:00.000Z'
    }),
    ...overrides
  } as TransferRequestRepository;
}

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

  it('UT09 — always associates the request with the authenticated employee', async () => {
    const repository = buildRepository();
    const service = new TransferRequestService({ repository });
    await service.submit('portal-user-1', { ...input, employeeId: 'someone-else' });
    const [contextArgument] = (repository.createRequest as jest.Mock).mock.calls[0] as [EmployeeContext];
    expect(contextArgument.id).toBe('emp-1');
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
    const [contextArgument] = (repository.createRequest as jest.Mock).mock.calls[0] as [EmployeeContext];
    expect(contextArgument).toMatchObject({
      departmentId: 'dept-current',
      locationId: 'loc-current',
      jobPositionId: 'role-current',
      managerEmployeeId: 'mgr-1'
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
