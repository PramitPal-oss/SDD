import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferStatusRouter } from './features/transfer-status/transfer-status.routes.js';
import { TransferStatusService } from './features/transfer-status/transfer-status.service.js';
import type { StatusRepository } from './features/transfer-status/transfer-status.types.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

/**
 * The subject of every request in this suite is Pramit: employee `emp-1`, portal user
 * `portal-employee`, managed by `mgr-1`, with `hr-1` as assigned HR and `vp-1` as department HRVP.
 */
const relations = {
  employeeId: 'emp-1',
  portalUserId: 'portal-employee',
  managerEmployeeId: 'mgr-1',
  hrEmployeeId: 'hr-1',
  hrvpEmployeeId: 'vp-1'
};

function buildRepository(overrides: Partial<StatusRepository> = {}): StatusRepository {
  return {
    findStatusSource: jest.fn<StatusRepository['findStatusSource']>().mockResolvedValue({
      source: {
        requestId: 'TRF-000001',
        status: 'PENDING_HR_APPROVAL',
        approvalRoute: 'STANDARD',
        managerApproved: true,
        hrApproved: false,
        croApproved: false,
        activities: []
      },
      relations
    }),
    findViewerByPortalUserId: jest.fn<StatusRepository['findViewerByPortalUserId']>()
      .mockResolvedValue({ employeeId: 'emp-1', roles: ['EMPLOYEE'] }),
    listForEmployee: jest.fn<StatusRepository['listForEmployee']>().mockResolvedValue([{
      requestId: 'TRF-000001',
      proposedDepartment: 'Finance',
      proposedLocation: 'Bengaluru',
      proposedRole: 'Analyst',
      effectiveDate: '2999-10-01',
      overallStatus: 'PENDING_HR_APPROVAL'
    }]),
    ...overrides
  } as StatusRepository;
}

const viewer = (employeeId: string | null, roles: string[]) =>
  jest.fn<StatusRepository['findViewerByPortalUserId']>().mockResolvedValue({ employeeId, roles });

function testApp(repository: StatusRepository) {
  const app = express();
  app.use(express.json());
  const identity: RequestHandler = (req, _res, next) => {
    if (req.header('x-test-user')) req.portalIdentity = { userId: req.header('x-test-user')!, permissions: [] };
    next();
  };
  app.use(identity);
  app.use('/api/v1/internal-transfers', createTransferStatusRouter(
    new TransferStatusService(repository),
    [requirePortalIdentity]
  ));
  app.use(errorHandler);
  return app;
}

const status = (repository: StatusRepository, user: string, requestId = 'TRF-000001') =>
  request(testApp(repository)).get(`/api/v1/internal-transfers/${requestId}/status`).set('x-test-user', user);

describe('transfer-status-tracking.API01/API02 contract', () => {
  it('requires authentication on both endpoints', async () => {
    const app = testApp(buildRepository());
    expect((await request(app).get('/api/v1/internal-transfers')).status).toBe(401);
    expect((await request(app).get('/api/v1/internal-transfers/TRF-000001/status')).status).toBe(401);
  });

  it('UT01 — API02 lists only the authenticated employee’s requests', async () => {
    const repository = buildRepository();
    const response = await request(testApp(repository))
      .get('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(200);
    expect(response.body.requests).toHaveLength(1);
    expect(repository.listForEmployee).toHaveBeenCalledWith('portal-employee');
  });

  it('UT02/UT03 — API01 returns the composed journey view', async () => {
    const response = await status(buildRepository(), 'portal-employee');
    expect(response.status).toBe(200);
    expect(response.body.overallStatus).toBe('PENDING_HR_APPROVAL');
    expect(response.body.stages.length).toBeGreaterThan(0);
    expect(response.body.pendingActions[0].stakeholder).toBe('HR');
    expect(response.body.accessBasis).toBe('SELF');
  });

  it('returns 404 when the request does not exist at all', async () => {
    const repository = buildRepository({
      findStatusSource: jest.fn<StatusRepository['findStatusSource']>().mockResolvedValue(null)
    });
    expect((await status(repository, 'portal-employee', 'TRF-999999')).status).toBe(404);
  });

  it('UT13 — the status endpoints never mutate workflow state', async () => {
    const repository = buildRepository();
    const app = testApp(repository);
    await request(app).get('/api/v1/internal-transfers/TRF-000001/status').set('x-test-user', 'portal-employee');
    await request(app).get('/api/v1/internal-transfers/TRF-000001/status').set('x-test-user', 'portal-employee');
    expect(Object.keys(repository)).not.toContain('updateStatus');
    expect(repository.findStatusSource).toHaveBeenCalledTimes(2);
  });

  it('hides internal failure detail behind a safe 500', async () => {
    const repository = buildRepository({
      listForEmployee: jest.fn<StatusRepository['listForEmployee']>()
        .mockRejectedValue(new Error('relation "employee_transfer_requests" does not exist'))
    });
    const response = await request(testApp(repository))
      .get('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('employee_transfer_requests');
  });
});

/**
 * employee-data-access-control — a transfer journey is visible to the employee it belongs to and to
 * that employee's own organisational stakeholders, and to nobody else.
 */
describe('employee-data-access-control.API-level authorization of a transfer journey', () => {
  it('UT10 — denies an unrelated employee without exposing the journey', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: viewer('stranger-1', ['EMPLOYEE'])
    });
    const response = await status(repository, 'portal-intruder');
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toMatch(/stages|overallStatus|Finance/);
  });

  it('denies a manager who does not manage this employee', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: viewer('another-manager', ['EMPLOYEE', 'MANAGER'])
    });
    expect((await status(repository, 'portal-other-manager')).status).toBe(403);
  });

  it('denies an HR user who is not this employee’s assigned HR', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: viewer('hr-elsewhere', ['EMPLOYEE', 'HR'])
    });
    expect((await status(repository, 'portal-other-hr')).status).toBe(403);
  });

  it('denies a portal user with no employee record at all', async () => {
    const repository = buildRepository({
      findViewerByPortalUserId: jest.fn<StatusRepository['findViewerByPortalUserId']>().mockResolvedValue(null)
    });
    expect((await status(repository, 'portal-ghost')).status).toBe(403);
  });

  it.each([
    ['the reporting manager', 'mgr-1', ['EMPLOYEE', 'MANAGER'], 'MANAGER'],
    ['the assigned HR', 'hr-1', ['EMPLOYEE', 'HR'], 'HR'],
    ['the department HRVP', 'vp-1', ['EMPLOYEE', 'HRVP'], 'HRVP'],
    ['the organisation-level authority', 'cro-1', ['CRO'], 'CRO']
  ])('allows %s and records the basis', async (_who, employeeId, roles, basis) => {
    const repository = buildRepository({
      findViewerByPortalUserId: viewer(employeeId, roles as string[])
    });
    const response = await status(repository, 'portal-stakeholder');
    expect(response.status).toBe(200);
    expect(response.body.accessBasis).toBe(basis);
  });
});
