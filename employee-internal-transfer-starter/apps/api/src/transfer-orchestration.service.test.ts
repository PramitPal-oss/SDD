import { jest } from '@jest/globals';
import { TransferOrchestrationService } from './features/transfer-orchestration/transfer-orchestration.service.js';
import type {
  ActivityState,
  DownstreamAdapter,
  OrchestrationRepository,
  OrchestrationTransfer
} from './features/transfer-orchestration/transfer-orchestration.types.js';

const approvedTransfer: OrchestrationTransfer = {
  requestId: 'TRF-000001',
  internalId: 'uuid-1',
  employeeId: 'emp-1',
  status: 'APPROVED',
  hasActivities: false,
  currentDepartmentId: 'dept-1',
  currentLocationId: 'loc-1',
  currentJobPositionId: 'role-1',
  proposedDepartmentId: 'dept-2',
  proposedLocationId: 'loc-2',
  proposedJobPositionId: 'role-2'
};

function buildRepository(overrides: Partial<OrchestrationRepository> = {}): OrchestrationRepository {
  return {
    findByRequestId: jest.fn<OrchestrationRepository['findByRequestId']>().mockResolvedValue(approvedTransfer),
    initialiseOrchestration: jest.fn<OrchestrationRepository['initialiseOrchestration']>().mockResolvedValue(true),
    listActivities: jest.fn<OrchestrationRepository['listActivities']>().mockResolvedValue([
      { activity: 'ORGANISATIONAL_UPDATE', status: 'COMPLETED' },
      { activity: 'PAYROLL_UPDATE', status: 'PENDING' },
      { activity: 'IT_ACCESS_UPDATE', status: 'PENDING' },
      { activity: 'FACILITIES_UPDATE', status: 'PENDING' }
    ]),
    findActivity: jest.fn<OrchestrationRepository['findActivity']>()
      .mockResolvedValue({ activity: 'IT_ACCESS_UPDATE', status: 'PENDING' }),
    updateActivity: jest.fn<OrchestrationRepository['updateActivity']>().mockResolvedValue(undefined),
    markTransferCompleted: jest.fn<OrchestrationRepository['markTransferCompleted']>().mockResolvedValue(undefined),
    markTransferInProgress: jest.fn<OrchestrationRepository['markTransferInProgress']>().mockResolvedValue(undefined),
    ...overrides
  } as OrchestrationRepository;
}

function stubAdapter(activity: DownstreamAdapter['activity'], status: 'COMPLETED' | 'FAILED' = 'COMPLETED'): DownstreamAdapter {
  return {
    activity,
    execute: jest.fn<DownstreamAdapter['execute']>().mockResolvedValue({
      status,
      referenceId: `${activity}-ref`,
      ...(status === 'FAILED' ? { errorCode: 'ADAPTER_REJECTED' } : {})
    })
  };
}

function buildService(repository: OrchestrationRepository, adapters?: DownstreamAdapter[]) {
  return new TransferOrchestrationService({
    repository,
    adapters: adapters ?? [
      stubAdapter('PAYROLL_UPDATE'),
      stubAdapter('IT_ACCESS_UPDATE'),
      stubAdapter('FACILITIES_UPDATE')
    ]
  });
}

describe('transfer-downstream-orchestration.T03/T05/T06 initialisation', () => {
  it('UT01 — starts orchestration for a fully approved request', async () => {
    const repository = buildRepository();
    const result = await buildService(repository).start('TRF-000001');
    expect(repository.initialiseOrchestration).toHaveBeenCalledWith(approvedTransfer, expect.objectContaining({
      ORGANISATIONAL_UPDATE: true,
      PAYROLL_UPDATE: true,
      IT_ACCESS_UPDATE: true,
      FACILITIES_UPDATE: true
    }));
    expect(result.requestId).toBe('TRF-000001');
    expect(result.activities).toHaveLength(4);
  });

  it('UT02/UT03/UT04 — refuses a request that has not completed approvals', async () => {
    for (const status of ['PENDING_MANAGER_APPROVAL', 'PENDING_HR_APPROVAL', 'REJECTED', 'SUBMITTED'] as const) {
      const repository = buildRepository({
        findByRequestId: jest.fn<OrchestrationRepository['findByRequestId']>()
          .mockResolvedValue({ ...approvedTransfer, status })
      });
      await expect(buildService(repository).start('TRF-000001')).rejects.toMatchObject({ status: 409 });
      expect(repository.initialiseOrchestration).not.toHaveBeenCalled();
    }
  });

  it('returns 404 for an unknown transfer request', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<OrchestrationRepository['findByRequestId']>().mockResolvedValue(null)
    });
    await expect(buildService(repository).start('TRF-999999')).rejects.toMatchObject({ status: 404 });
  });

  it('UT14 — a duplicate start creates no second activity set', async () => {
    const repository = buildRepository({
      findByRequestId: jest.fn<OrchestrationRepository['findByRequestId']>()
        .mockResolvedValue({ ...approvedTransfer, hasActivities: true }),
      initialiseOrchestration: jest.fn<OrchestrationRepository['initialiseOrchestration']>().mockResolvedValue(false)
    });
    await expect(buildService(repository).start('TRF-000001')).rejects.toMatchObject({ status: 409 });
    expect(repository.initialiseOrchestration).not.toHaveBeenCalled();
  });

  it('UT07 — marks a non-applicable activity NOT_REQUIRED instead of running it', async () => {
    const locationOnly = {
      ...approvedTransfer,
      proposedDepartmentId: 'dept-1',
      proposedJobPositionId: 'role-1'
    };
    const repository = buildRepository({
      findByRequestId: jest.fn<OrchestrationRepository['findByRequestId']>().mockResolvedValue(locationOnly)
    });
    const payroll = stubAdapter('PAYROLL_UPDATE');
    await buildService(repository, [payroll, stubAdapter('IT_ACCESS_UPDATE'), stubAdapter('FACILITIES_UPDATE')])
      .start('TRF-000001');
    expect(repository.initialiseOrchestration).toHaveBeenCalledWith(locationOnly, expect.objectContaining({
      PAYROLL_UPDATE: false, FACILITIES_UPDATE: true
    }));
    expect(payroll.execute).not.toHaveBeenCalled();
  });

  it('UT06/UT08/UT09 — runs each applicable adapter behind its boundary', async () => {
    const payroll = stubAdapter('PAYROLL_UPDATE');
    const it = stubAdapter('IT_ACCESS_UPDATE');
    const facilities = stubAdapter('FACILITIES_UPDATE');
    await buildService(buildRepository(), [payroll, it, facilities]).start('TRF-000001');
    expect(payroll.execute).toHaveBeenCalled();
    expect(it.execute).toHaveBeenCalled();
    expect(facilities.execute).toHaveBeenCalled();
  });

  it('UT11 — records an adapter failure without failing the whole orchestration call', async () => {
    const repository = buildRepository();
    const failing = stubAdapter('FACILITIES_UPDATE', 'FAILED');
    await buildService(repository, [stubAdapter('PAYROLL_UPDATE'), stubAdapter('IT_ACCESS_UPDATE'), failing])
      .start('TRF-000001');
    expect(repository.updateActivity).toHaveBeenCalledWith(expect.objectContaining({
      activity: 'FACILITIES_UPDATE', status: 'FAILED'
    }));
    expect(repository.markTransferCompleted).not.toHaveBeenCalled();
  });

  it('treats an adapter that throws as a failure rather than a success', async () => {
    const repository = buildRepository();
    const throwing: DownstreamAdapter = {
      activity: 'IT_ACCESS_UPDATE',
      execute: jest.fn<DownstreamAdapter['execute']>().mockRejectedValue(new Error('socket hang up'))
    };
    await buildService(repository, [throwing]).start('TRF-000001');
    expect(repository.updateActivity).toHaveBeenCalledWith(expect.objectContaining({
      activity: 'IT_ACCESS_UPDATE', status: 'FAILED'
    }));
  });
});

describe('transfer-downstream-orchestration.T12/T14/T15 activity updates and completion', () => {
  it('UT10 — records a completion reported for an activity', async () => {
    const repository = buildRepository();
    await buildService(repository).recordActivityOutcome('TRF-000001', 'IT_ACCESS_UPDATE', 'COMPLETED', 'IT-9001');
    expect(repository.updateActivity).toHaveBeenCalledWith(expect.objectContaining({
      activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED', referenceId: 'IT-9001'
    }));
  });

  it('rejects an unsupported activity or status value', async () => {
    const service = buildService(buildRepository());
    await expect(service.recordActivityOutcome('TRF-000001', 'PAYROLL' as never, 'COMPLETED', null))
      .rejects.toMatchObject({ status: 400 });
    await expect(service.recordActivityOutcome('TRF-000001', 'IT_ACCESS_UPDATE', 'DONE' as never, null))
      .rejects.toMatchObject({ status: 400 });
  });

  it('returns 404 when the activity does not exist for the request', async () => {
    const repository = buildRepository({
      findActivity: jest.fn<OrchestrationRepository['findActivity']>().mockResolvedValue(null)
    });
    await expect(buildService(repository).recordActivityOutcome('TRF-000001', 'PAYROLL_UPDATE', 'COMPLETED', null))
      .rejects.toMatchObject({ status: 404 });
  });

  it('UT15 — refuses a contradictory activity transition', async () => {
    const repository = buildRepository({
      findActivity: jest.fn<OrchestrationRepository['findActivity']>()
        .mockResolvedValue({ activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED' })
    });
    await expect(buildService(repository).recordActivityOutcome('TRF-000001', 'IT_ACCESS_UPDATE', 'FAILED', null))
      .rejects.toMatchObject({ status: 409 });
    expect(repository.updateActivity).not.toHaveBeenCalled();
  });

  it('UT12 — completes the transfer when the final required activity completes', async () => {
    const repository = buildRepository({
      listActivities: jest.fn<OrchestrationRepository['listActivities']>().mockResolvedValue([
        { activity: 'ORGANISATIONAL_UPDATE', status: 'COMPLETED' },
        { activity: 'PAYROLL_UPDATE', status: 'COMPLETED' },
        { activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED' },
        { activity: 'FACILITIES_UPDATE', status: 'NOT_REQUIRED' }
      ] as ActivityState[])
    });
    const result = await buildService(repository).recordActivityOutcome('TRF-000001', 'IT_ACCESS_UPDATE', 'COMPLETED', null);
    expect(result.orchestrationStatus).toBe('COMPLETED');
    expect(repository.markTransferCompleted).toHaveBeenCalledWith('uuid-1');
  });

  it('UT13/UT16 — leaves the transfer incomplete while any required activity is outstanding', async () => {
    const repository = buildRepository({
      listActivities: jest.fn<OrchestrationRepository['listActivities']>().mockResolvedValue([
        { activity: 'ORGANISATIONAL_UPDATE', status: 'COMPLETED' },
        { activity: 'PAYROLL_UPDATE', status: 'FAILED' },
        { activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED' },
        { activity: 'FACILITIES_UPDATE', status: 'NOT_REQUIRED' }
      ] as ActivityState[])
    });
    const result = await buildService(repository).recordActivityOutcome('TRF-000001', 'IT_ACCESS_UPDATE', 'COMPLETED', null);
    expect(result.orchestrationStatus).toBe('IN_PROGRESS');
    expect(repository.markTransferCompleted).not.toHaveBeenCalled();
  });
});
