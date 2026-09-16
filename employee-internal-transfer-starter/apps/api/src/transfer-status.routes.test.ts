import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferStatusRouter } from './features/transfer-status/transfer-status.routes.js';
import { TransferStatusService } from './features/transfer-status/transfer-status.service.js';
import type { StatusRepository } from './features/transfer-status/transfer-status.types.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

function buildRepository(overrides: Partial<StatusRepository> = {}): StatusRepository {
  return {
    findOwnedStatusSource: jest.fn<StatusRepository['findOwnedStatusSource']>().mockResolvedValue({
      requestId: 'TRF-000001',
      status: 'PENDING_HR_APPROVAL',
      managerApproved: true,
      hrApproved: false,
      activities: []
    }),
    requestExists: jest.fn<StatusRepository['requestExists']>().mockResolvedValue(true),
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
    const response = await request(testApp(buildRepository()))
      .get('/api/v1/internal-transfers/TRF-000001/status')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(200);
    expect(response.body.overallStatus).toBe('PENDING_HR_APPROVAL');
    expect(response.body.stages.length).toBeGreaterThan(0);
    expect(response.body.pendingActions[0].stakeholder).toBe('HR');
  });

  it('UT12 — denies access to another employee’s request without exposing its content', async () => {
    const repository = buildRepository({
      findOwnedStatusSource: jest.fn<StatusRepository['findOwnedStatusSource']>().mockResolvedValue(null),
      requestExists: jest.fn<StatusRepository['requestExists']>().mockResolvedValue(true)
    });
    const response = await request(testApp(repository))
      .get('/api/v1/internal-transfers/TRF-000002/status')
      .set('x-test-user', 'portal-intruder');
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toMatch(/stages|overallStatus|Finance/);
  });

  it('returns 404 when the request does not exist at all', async () => {
    const repository = buildRepository({
      findOwnedStatusSource: jest.fn<StatusRepository['findOwnedStatusSource']>().mockResolvedValue(null),
      requestExists: jest.fn<StatusRepository['requestExists']>().mockResolvedValue(false)
    });
    const response = await request(testApp(repository))
      .get('/api/v1/internal-transfers/TRF-999999/status')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(404);
  });

  it('UT13 — the status endpoints never mutate workflow state', async () => {
    const repository = buildRepository();
    const app = testApp(repository);
    await request(app).get('/api/v1/internal-transfers/TRF-000001/status').set('x-test-user', 'portal-employee');
    await request(app).get('/api/v1/internal-transfers/TRF-000001/status').set('x-test-user', 'portal-employee');
    expect(Object.keys(repository)).not.toContain('updateStatus');
    expect(repository.findOwnedStatusSource).toHaveBeenCalledTimes(2);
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
