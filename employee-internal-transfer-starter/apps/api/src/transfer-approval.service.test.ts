import { jest } from '@jest/globals';
import { TransferApprovalService } from './features/transfer-approval/transfer-approval.service.js';
import type {
  ApprovalRepository,
  ApprovalTransferView
} from './features/transfer-approval/transfer-approval.types.js';

const managerPending: ApprovalTransferView = {
  requestId: 'TRF-000001',
  internalId: 'uuid-1',
  status: 'PENDING_MANAGER_APPROVAL',
  employee: {
    employeeId: 'E001',
    name: 'Asha Rao',
    currentDepartment: 'Engineering',
    currentLocation: 'Kolkata',
    currentRole: 'Software Engineer'
  },
  proposedTransfer: {
    department: 'Finance',
    location: 'Bengaluru',
    role: 'Analyst',
    effectiveDate: '2999-10-01',
    reason: 'Career growth'
  },
  managerEmployeeId: 'mgr-1',
  employeeInternalId: 'emp-1',
  managerApprovalCompleted: false
};

const hrPending: ApprovalTransferView = {
  ...managerPending,
  status: 'PENDING_HR_APPROVAL',
  managerApprovalCompleted: true
};

function buildRepository(overrides: Partial<ApprovalRepository> = {}): ApprovalRepository {
  return {
    findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(managerPending),
    findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>().mockResolvedValue({
      employeeId: 'mgr-1',
      roles: ['EMPLOYEE', 'MANAGER']
    }),
    recordDecision: jest.fn<ApprovalRepository['recordDecision']>().mockResolvedValue(true),
    routeSubmitted: jest.fn<ApprovalRepository['routeSubmitted']>().mockResolvedValue(true),
    listPendingFor: jest.fn<ApprovalRepository['listPendingFor']>().mockResolvedValue([]),
    ...overrides
  } as ApprovalRepository;
}

describe('transfer-approval-workflow.T07 workflow entry', () => {
  it('UT01 — routes a submitted request to manager approval', async () => {
    const repository = buildRepository();
    const service = new TransferApprovalService({ repository });
    await service.routeSubmittedRequest('TRF-000001');
    expect(repository.routeSubmitted).toHaveBeenCalledWith('TRF-000001');
  });
});

describe('transfer-approval-workflow.T04/T05/T06 authorization', () => {
  it('UT02 — lets the assigned manager read the approval view', async () => {
    const service = new TransferApprovalService({ repository: buildRepository() });
    const view = await service.getApprovalView('TRF-000001', 'portal-manager');
    expect(view.requestStatus).toBe('PENDING_MANAGER_APPROVAL');
    expect(view.pendingWith).toBe('MANAGER');
    expect(view.proposedTransfer.department).toBe('Finance');
  });

  it('UT09 — denies an unrelated manager', async () => {
    const repository = buildRepository({
      findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>()
        .mockResolvedValue({ employeeId: 'other-manager', roles: ['EMPLOYEE', 'MANAGER'] })
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-other', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('denies the requesting employee approving their own transfer', async () => {
    const repository = buildRepository({
      findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>()
        .mockResolvedValue({ employeeId: 'emp-1', roles: ['EMPLOYEE', 'MANAGER', 'HR'] })
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-self', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('UT14 — denies a manager attempting the HR stage', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>()
        .mockResolvedValue({ employeeId: 'mgr-1', roles: ['EMPLOYEE', 'MANAGER'] })
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('returns 404 for an unknown request without leaking existence detail', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(null)
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.getApprovalView('TRF-999999', 'portal-manager')).rejects.toMatchObject({ status: 404 });
  });
});

describe('transfer-approval-workflow.T08-T11 decisions', () => {
  it('UT03 — manager approval moves the request to HR', async () => {
    const repository = buildRepository();
    const service = new TransferApprovalService({ repository });
    const result = await service.decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' });
    expect(result).toMatchObject({
      requestId: 'TRF-000001',
      decision: 'APPROVE',
      completedBy: 'MANAGER',
      requestStatus: 'PENDING_HR_APPROVAL',
      pendingWith: 'HR'
    });
    expect(repository.recordDecision).toHaveBeenCalledWith(expect.objectContaining({
      stage: 'MANAGER_APPROVAL',
      action: 'APPROVE',
      previousStatus: 'PENDING_MANAGER_APPROVAL',
      newStatus: 'PENDING_HR_APPROVAL'
    }));
  });

  it('UT07 — HR approval completes the approval workflow', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>()
        .mockResolvedValue({ employeeId: 'hr-1', roles: ['EMPLOYEE', 'HR'] })
    });
    const service = new TransferApprovalService({ repository });
    const result = await service.decide('TRF-000001', 'portal-hr', { decision: 'APPROVE' });
    expect(result).toMatchObject({ requestStatus: 'APPROVED', completedBy: 'HR', pendingWith: null });
  });

  it('UT04/UT13 — manager rejection terminates the journey and retains the comment', async () => {
    const repository = buildRepository();
    const service = new TransferApprovalService({ repository });
    const result = await service.decide('TRF-000001', 'portal-manager', { decision: 'REJECT', comment: 'Team capacity' });
    expect(result).toMatchObject({ requestStatus: 'REJECTED', pendingWith: null });
    expect(repository.recordDecision).toHaveBeenCalledWith(expect.objectContaining({
      action: 'REJECT', comment: 'Team capacity', newStatus: 'REJECTED'
    }));
  });

  it('UT05 — rejection without a comment is refused and changes nothing', async () => {
    const repository = buildRepository();
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'REJECT' }))
      .rejects.toMatchObject({ status: 400 });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'REJECT', comment: '   ' }))
      .rejects.toMatchObject({ status: 400 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('rejects an unsupported decision value', async () => {
    const repository = buildRepository();
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'MAYBE' } as never))
      .rejects.toMatchObject({ status: 400 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('UT10 — a stale or duplicate decision loses the conditional update and returns 409', async () => {
    const repository = buildRepository({
      recordDecision: jest.fn<ApprovalRepository['recordDecision']>().mockResolvedValue(false)
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 409 });
  });

  it('UT11 — an already rejected request cannot be actioned again', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>()
        .mockResolvedValue({ ...managerPending, status: 'REJECTED' })
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 409 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('notifies the downstream hook only after a successful final approval', async () => {
    const onApproved = jest.fn<(requestId: string) => Promise<void>>().mockResolvedValue(undefined);
    const hrRepository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: jest.fn<ApprovalRepository['findActorByPortalUserId']>()
        .mockResolvedValue({ employeeId: 'hr-1', roles: ['HR'] })
    });
    await new TransferApprovalService({ repository: hrRepository, onApproved })
      .decide('TRF-000001', 'portal-hr', { decision: 'APPROVE' });
    expect(onApproved).toHaveBeenCalledWith('TRF-000001');

    onApproved.mockClear();
    await new TransferApprovalService({ repository: buildRepository(), onApproved })
      .decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' });
    expect(onApproved).not.toHaveBeenCalled();
  });
});
