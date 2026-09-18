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
  approvalRoute: 'STANDARD',
  employee: {
    employeeId: 'E001',
    name: 'Asha Rao',
    currentDepartment: 'Engineering',
    currentLocation: 'Kolkata',
    currentRole: 'Software Engineer',
    currentManager: 'Vikram Sen',
    assignedHr: 'Meera Iyer'
  },
  proposedTransfer: {
    department: 'Finance',
    location: 'Bengaluru',
    role: 'Analyst',
    effectiveDate: '2999-10-01',
    reason: 'Career growth'
  },
  managerEmployeeId: 'mgr-1',
  hrEmployeeId: 'hr-1',
  hrvpEmployeeId: 'vp-1',
  employeeInternalId: 'emp-1',
  managerApprovalCompleted: false,
  hrApprovalCompleted: false
};

const hrPending: ApprovalTransferView = {
  ...managerPending,
  status: 'PENDING_HR_APPROVAL',
  managerApprovalCompleted: true
};

/** A manager's own transfer: HR validates it, then the organisation-level authority approves. */
const managerTransferHrPending: ApprovalTransferView = {
  ...managerPending,
  approvalRoute: 'MANAGER_TRANSFER',
  status: 'PENDING_HR_APPROVAL'
};

const managerTransferCroPending: ApprovalTransferView = {
  ...managerTransferHrPending,
  status: 'PENDING_CRO_APPROVAL',
  hrApprovalCompleted: true
};

/** An HR user's own transfer: their reporting manager confirms, then the authority approves. */
const hrTransferManagerPending: ApprovalTransferView = {
  ...managerPending,
  approvalRoute: 'HR_TRANSFER'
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
    reportsTo: jest.fn<ApprovalRepository['reportsTo']>().mockResolvedValue(false),
    listHistory: jest.fn<ApprovalRepository['listHistory']>().mockResolvedValue([]),
    ...overrides
  } as ApprovalRepository;
}

const actor = (employeeId: string | null, roles: string[]) =>
  jest.fn<ApprovalRepository['findActorByPortalUserId']>().mockResolvedValue({ employeeId, roles });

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
    expect(view.approvalRoute).toBe('STANDARD');
  });

  it('UT09 — denies an unrelated manager', async () => {
    const repository = buildRepository({
      findActorByPortalUserId: actor('other-manager', ['EMPLOYEE', 'MANAGER'])
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-other', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('denies the requesting employee approving their own transfer', async () => {
    const repository = buildRepository({
      findActorByPortalUserId: actor('emp-1', ['EMPLOYEE', 'MANAGER', 'HR', 'CRO'])
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-self', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403, code: 'SELF_APPROVAL_FORBIDDEN' });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  it('UT14 — denies a manager attempting the HR stage', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: actor('mgr-1', ['EMPLOYEE', 'MANAGER'])
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  // UT18 — holding the HR role is not enough; the approver must be this employee's assigned HR.
  it('denies an HR user who is not the employee assigned HR or department HRVP', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: actor('hr-from-another-department', ['EMPLOYEE', 'HR'])
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-other-hr', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403 });
    expect(repository.recordDecision).not.toHaveBeenCalled();
  });

  // UT19 — the departmental HRVP is the eligible fallback approver for the HR stage.
  it('lets the department HRVP act at the HR stage', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: actor('vp-1', ['EMPLOYEE', 'HRVP'])
    });
    const service = new TransferApprovalService({ repository });
    const result = await service.decide('TRF-000001', 'portal-hrvp', { decision: 'APPROVE' });
    expect(result).toMatchObject({ completedBy: 'HRVP', requestStatus: 'APPROVED' });
  });

  // UT20 — an approver who reports to the employee being transferred is a circular relationship.
  it('denies an approver who reports to the employee being transferred', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrPending),
      findActorByPortalUserId: actor('hr-1', ['EMPLOYEE', 'HR']),
      reportsTo: jest.fn<ApprovalRepository['reportsTo']>().mockResolvedValue(true)
    });
    const service = new TransferApprovalService({ repository });
    await expect(service.decide('TRF-000001', 'portal-hr', { decision: 'APPROVE' }))
      .rejects.toMatchObject({ status: 403, code: 'CIRCULAR_APPROVAL_FORBIDDEN' });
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
      findActorByPortalUserId: actor('hr-1', ['EMPLOYEE', 'HR'])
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
      findActorByPortalUserId: actor('hr-1', ['HR'])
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

describe('transfer-approval-workflow.T26 manager and HR transfer routes', () => {
  // UT21 — a manager's transfer: HR validation then the organisation-level authority.
  it('runs a manager transfer through HR and then the organisation-level authority', async () => {
    const hrStep = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(managerTransferHrPending),
      findActorByPortalUserId: actor('hr-1', ['EMPLOYEE', 'HR'])
    });
    await expect(
      new TransferApprovalService({ repository: hrStep }).decide('TRF-000001', 'portal-hr', { decision: 'APPROVE' })
    ).resolves.toMatchObject({ requestStatus: 'PENDING_CRO_APPROVAL', pendingWith: 'CRO', completedBy: 'HR' });

    const croStep = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(managerTransferCroPending),
      findActorByPortalUserId: actor('cro-1', ['CRO'])
    });
    await expect(
      new TransferApprovalService({ repository: croStep }).decide('TRF-000001', 'portal-cro', { decision: 'APPROVE' })
    ).resolves.toMatchObject({ requestStatus: 'APPROVED', pendingWith: null, completedBy: 'CRO' });
  });

  // UT22 — an HR user's transfer: their own reporting manager, then the authority.
  it('runs an HR transfer through the reporting manager and then the authority', async () => {
    const managerStep = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(hrTransferManagerPending),
      findActorByPortalUserId: actor('mgr-1', ['EMPLOYEE', 'MANAGER'])
    });
    await expect(
      new TransferApprovalService({ repository: managerStep })
        .decide('TRF-000001', 'portal-manager', { decision: 'APPROVE' })
    ).resolves.toMatchObject({ requestStatus: 'PENDING_CRO_APPROVAL', pendingWith: 'CRO' });
  });

  // UT23 — only the organisation-level authority may action the escalated stage.
  it('denies an HR user or manager at the organisation-level stage', async () => {
    for (const roles of [['EMPLOYEE', 'HR'], ['EMPLOYEE', 'MANAGER'], ['EMPLOYEE', 'HRVP']]) {
      const repository = buildRepository({
        findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(managerTransferCroPending),
        findActorByPortalUserId: actor('hr-1', roles)
      });
      await expect(
        new TransferApprovalService({ repository }).decide('TRF-000001', 'portal-x', { decision: 'APPROVE' })
      ).rejects.toMatchObject({ status: 403 });
      expect(repository.recordDecision).not.toHaveBeenCalled();
    }
  });

  // UT24 — the escalated stage is recorded in the approval history like any other decision.
  it('records the organisation-level decision as a CRO_APPROVAL stage action', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<ApprovalRepository['findByRequestId']>().mockResolvedValue(managerTransferCroPending),
      findActorByPortalUserId: actor('cro-1', ['CRO'])
    });
    await new TransferApprovalService({ repository })
      .decide('TRF-000001', 'portal-cro', { decision: 'APPROVE', comment: 'Endorsed' });
    expect(repository.recordDecision).toHaveBeenCalledWith(expect.objectContaining({
      stage: 'CRO_APPROVAL',
      actorRole: 'CRO',
      previousStatus: 'PENDING_CRO_APPROVAL',
      newStatus: 'APPROVED',
      comment: 'Endorsed'
    }));
  });

  it('UT25 — returns the approval history to an authorised approver', async () => {
    const repository = buildRepository({
      listHistory: jest.fn<ApprovalRepository['listHistory']>().mockResolvedValue([
        {
          stage: 'SUBMISSION', action: 'ROUTE', actorRole: 'SYSTEM', actorName: null, comment: null,
          previousStatus: 'SUBMITTED', newStatus: 'PENDING_MANAGER_APPROVAL', actedAt: '2026-09-17T10:00:00.000Z'
        }
      ])
    });
    const view = await new TransferApprovalService({ repository }).getApprovalView('TRF-000001', 'portal-manager');
    expect(view.history).toHaveLength(1);
    expect(view.history[0]).toMatchObject({ stage: 'SUBMISSION', action: 'ROUTE' });
  });
});
