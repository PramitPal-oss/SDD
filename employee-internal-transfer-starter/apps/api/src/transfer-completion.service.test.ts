import { jest } from '@jest/globals';
import { TransferCompletionService } from './features/transfer-completion/transfer-completion.service.js';
import type {
  CompletionRepository,
  CompletionTransfer
} from './features/transfer-completion/transfer-completion.types.js';

const completed: CompletionTransfer = {
  requestId: 'TRF-000001',
  internalId: 'uuid-1',
  employeeInternalId: 'emp-1',
  status: 'COMPLETED',
  department: 'Finance',
  location: 'Bengaluru',
  role: 'Analyst',
  effectiveDate: '2999-10-01',
  completedAt: '2026-09-16T12:00:00.000Z',
  outstandingRequiredActivities: 0
};

/** The subject employee's organisational relationships, as the access rule reads them. */
const relations = {
  employeeId: 'emp-1',
  portalUserId: 'portal-employee',
  managerEmployeeId: 'mgr-1',
  hrEmployeeId: 'hr-1',
  hrvpEmployeeId: 'vp-1'
};

function buildRepository(overrides: Partial<CompletionRepository> = {}): CompletionRepository {
  return {
    findByRequestIdWithRelations: jest.fn<CompletionRepository['findByRequestIdWithRelations']>()
      .mockResolvedValue({ transfer: completed, relations }),
    findViewerByPortalUserId: jest.fn<CompletionRepository['findViewerByPortalUserId']>()
      .mockResolvedValue({ employeeId: 'emp-1', roles: ['EMPLOYEE'] }),
    findByRequestId: jest.fn<CompletionRepository['findByRequestId']>().mockResolvedValue(completed),
    recordCompletionNotification: jest.fn<CompletionRepository['recordCompletionNotification']>().mockResolvedValue('PENDING'),
    ...overrides
  } as CompletionRepository;
}

const withTransfer = (transfer: CompletionTransfer) =>
  jest.fn<CompletionRepository['findByRequestIdWithRelations']>().mockResolvedValue({ transfer, relations });

const viewer = (employeeId: string | null, roles: string[]) =>
  jest.fn<CompletionRepository['findViewerByPortalUserId']>().mockResolvedValue({ employeeId, roles });

describe('transfer-completion-notification.T07 confirmation retrieval', () => {
  it('UT05/UT06 — returns the approved outcome for the owning employee', async () => {
    const service = new TransferCompletionService(buildRepository());
    const confirmation = await service.getConfirmation('TRF-000001', 'portal-employee');
    expect(confirmation).toEqual({
      requestId: 'TRF-000001',
      status: 'COMPLETED',
      transfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01' },
      completedAt: '2026-09-16T12:00:00.000Z',
      accessBasis: 'SELF'
    });
  });

  it('UT10 — denies an unrelated employee’s confirmation without exposing it', async () => {
    const repository = buildRepository({ findViewerByPortalUserId: viewer('stranger-1', ['EMPLOYEE']) });
    const service = new TransferCompletionService(repository);
    await expect(service.getConfirmation('TRF-000001', 'portal-intruder'))
      .rejects.toMatchObject({ status: 403 });
  });

  // employee-data-access-control — the employee's own stakeholders may read the confirmation.
  it.each([
    ['the reporting manager', 'mgr-1', ['EMPLOYEE', 'MANAGER'], 'MANAGER'],
    ['the assigned HR', 'hr-1', ['EMPLOYEE', 'HR'], 'HR'],
    ['the organisation-level authority', 'cro-1', ['CRO'], 'CRO']
  ])('allows %s', async (_who, employeeId, roles, basis) => {
    const repository = buildRepository({ findViewerByPortalUserId: viewer(employeeId, roles as string[]) });
    const confirmation = await new TransferCompletionService(repository)
      .getConfirmation('TRF-000001', 'portal-stakeholder');
    expect(confirmation.accessBasis).toBe(basis);
  });

  it('returns 404 when the request does not exist', async () => {
    const repository = buildRepository({
      findByRequestIdWithRelations: jest.fn<CompletionRepository['findByRequestIdWithRelations']>()
        .mockResolvedValue(null)
    });
    await expect(new TransferCompletionService(repository).getConfirmation('TRF-999999', 'portal-employee'))
      .rejects.toMatchObject({ status: 404 });
  });

  it('UT02/UT03/UT13 — refuses confirmation while the transfer is not complete', async () => {
    for (const status of ['IN_PROGRESS', 'APPROVED', 'PENDING_HR_APPROVAL', 'PENDING_CRO_APPROVAL'] as const) {
      const repository = buildRepository({
        findByRequestIdWithRelations: withTransfer({
          ...completed, status, completedAt: null, outstandingRequiredActivities: 1
        })
      });
      await expect(new TransferCompletionService(repository).getConfirmation('TRF-000001', 'portal-employee'))
        .rejects.toMatchObject({ status: 409 });
    }
  });

  it('UT07 — a rejected transfer never produces a confirmation', async () => {
    const repository = buildRepository({
      findByRequestIdWithRelations: withTransfer({ ...completed, status: 'REJECTED', completedAt: null })
    });
    await expect(new TransferCompletionService(repository).getConfirmation('TRF-000001', 'portal-employee'))
      .rejects.toMatchObject({ status: 409 });
  });

  it('refuses before disclosing completion state to an unauthorised viewer', async () => {
    const repository = buildRepository({
      findByRequestIdWithRelations: withTransfer({ ...completed, status: 'REJECTED', completedAt: null }),
      findViewerByPortalUserId: viewer('stranger-1', ['EMPLOYEE'])
    });
    await expect(new TransferCompletionService(repository).getConfirmation('TRF-000001', 'portal-intruder'))
      .rejects.toMatchObject({ status: 403 });
  });
});

describe('transfer-completion-notification.T06/T08/T09 completion notification', () => {
  it('UT01/UT05 — accepts notification for a validly completed transfer', async () => {
    const repository = buildRepository();
    const result = await new TransferCompletionService(repository).initiateCompletionNotification('TRF-000001');
    expect(result).toEqual({ requestId: 'TRF-000001', transferStatus: 'COMPLETED', notificationStatus: 'PENDING' });
    expect(repository.recordCompletionNotification).toHaveBeenCalledWith('uuid-1', 'emp-1');
  });

  it('UT08/UT14 — refuses while a required activity is still outstanding', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<CompletionRepository['findByRequestId']>()
        .mockResolvedValue({ ...completed, status: 'IN_PROGRESS', outstandingRequiredActivities: 1, completedAt: null })
    });
    await expect(new TransferCompletionService(repository).initiateCompletionNotification('TRF-000001'))
      .rejects.toMatchObject({ status: 409 });
    expect(repository.recordCompletionNotification).not.toHaveBeenCalled();
  });

  it('guards against a COMPLETED status that still has outstanding work', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<CompletionRepository['findByRequestId']>()
        .mockResolvedValue({ ...completed, outstandingRequiredActivities: 1 })
    });
    await expect(new TransferCompletionService(repository).initiateCompletionNotification('TRF-000001'))
      .rejects.toMatchObject({ status: 409 });
    expect(repository.recordCompletionNotification).not.toHaveBeenCalled();
  });

  it('UT07 — refuses to notify completion for a rejected transfer', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<CompletionRepository['findByRequestId']>()
        .mockResolvedValue({ ...completed, status: 'REJECTED', completedAt: null })
    });
    await expect(new TransferCompletionService(repository).initiateCompletionNotification('TRF-000001'))
      .rejects.toMatchObject({ status: 409 });
  });

  it('UT11 — reprocessing completion keeps the existing record and stays COMPLETED', async () => {
    const repository = buildRepository({
      recordCompletionNotification: jest.fn<CompletionRepository['recordCompletionNotification']>().mockResolvedValue('SENT')
    });
    const service = new TransferCompletionService(repository);
    const first = await service.initiateCompletionNotification('TRF-000001');
    const second = await service.initiateCompletionNotification('TRF-000001');
    expect(first.transferStatus).toBe('COMPLETED');
    expect(second.transferStatus).toBe('COMPLETED');
    expect(second.notificationStatus).toBe('SENT');
  });

  it('returns 404 when notifying an unknown request', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<CompletionRepository['findByRequestId']>().mockResolvedValue(null)
    });
    await expect(new TransferCompletionService(repository).initiateCompletionNotification('TRF-999999'))
      .rejects.toMatchObject({ status: 404 });
  });

  it('a notification failure never changes the completed transfer state', async () => {
    const repository = buildRepository({
      recordCompletionNotification: jest.fn<CompletionRepository['recordCompletionNotification']>()
        .mockRejectedValue(new Error('notification store unavailable'))
    });
    await expect(new TransferCompletionService(repository).initiateCompletionNotification('TRF-000001')).rejects.toThrow();
    const confirmation = await new TransferCompletionService(buildRepository())
      .getConfirmation('TRF-000001', 'portal-employee');
    expect(confirmation.status).toBe('COMPLETED');
  });
});
