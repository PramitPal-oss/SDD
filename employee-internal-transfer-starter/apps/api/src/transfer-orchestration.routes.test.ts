import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferOrchestrationRouter } from './features/transfer-orchestration/transfer-orchestration.routes.js';
import type { TransferOrchestrationService } from './features/transfer-orchestration/transfer-orchestration.service.js';
import { TransferOrchestrationError } from './features/transfer-orchestration/transfer-orchestration.errors.js';
import { requireOrchestrationPermission, requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

function testApp(service: TransferOrchestrationService) {
  const app = express();
  app.use(express.json());
  const identity: RequestHandler = (req, _res, next) => {
    if (req.header('x-test-user')) {
      req.portalIdentity = {
        userId: req.header('x-test-user')!,
        permissions: req.header('x-test-permission') ? ['transfer.orchestrate'] : []
      };
    }
    next();
  };
  app.use(identity);
  app.use('/api/v1/internal-transfers', createTransferOrchestrationRouter(service, [
    requirePortalIdentity,
    requireOrchestrationPermission
  ]));
  app.use(errorHandler);
  return app;
}

const authorised = { 'x-test-user': 'ops-1', 'x-test-permission': 'yes' };

describe('transfer-downstream-orchestration.API01/API02 contract', () => {
  const service = { start: jest.fn(), recordActivityOutcome: jest.fn() } as unknown as TransferOrchestrationService;
  beforeEach(() => jest.clearAllMocks());

  it('requires authentication and the orchestrate permission', async () => {
    const app = testApp(service);
    expect((await app && await request(app).post('/api/v1/internal-transfers/TRF-000001/orchestration')).status).toBe(401);
    expect((await request(app)
      .post('/api/v1/internal-transfers/TRF-000001/orchestration')
      .set('x-test-user', 'employee-1')).status).toBe(403);
    expect((await request(app)
      .patch('/api/v1/internal-transfers/TRF-000001/activities/IT_ACCESS_UPDATE')
      .set('x-test-user', 'employee-1')
      .send({ status: 'COMPLETED' })).status).toBe(403);
    expect(service.start).not.toHaveBeenCalled();
    expect(service.recordActivityOutcome).not.toHaveBeenCalled();
  });

  it('UT01 — API01 returns 202 with the resolved activity set', async () => {
    (service.start as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001',
      orchestrationStatus: 'IN_PROGRESS',
      activities: [
        { activity: 'ORGANISATIONAL_UPDATE', status: 'COMPLETED' },
        { activity: 'PAYROLL_UPDATE', status: 'NOT_REQUIRED' },
        { activity: 'IT_ACCESS_UPDATE', status: 'PENDING' },
        { activity: 'FACILITIES_UPDATE', status: 'PENDING' }
      ]
    } as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/orchestration')
      .set(authorised);
    expect(response.status).toBe(202);
    expect(response.body.orchestrationStatus).toBe('IN_PROGRESS');
    expect(response.body.activities).toHaveLength(4);
  });

  it('UT02 — refuses orchestration for an unapproved request with 409', async () => {
    (service.start as jest.Mock).mockRejectedValue(
      new TransferOrchestrationError(409, 'NOT_APPROVED', 'Transfer request is not approved for processing') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/orchestration')
      .set(authorised);
    expect(response.status).toBe(409);
    expect(response.body.message).toMatch(/not approved/i);
  });

  it('UT14 — refuses a duplicate orchestration start with 409', async () => {
    (service.start as jest.Mock).mockRejectedValue(
      new TransferOrchestrationError(409, 'ALREADY_INITIATED', 'Transfer processing has already been initiated') as never
    );
    expect((await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/orchestration')
      .set(authorised)).status).toBe(409);
  });

  it('returns 404 for an unknown transfer request', async () => {
    (service.start as jest.Mock).mockRejectedValue(
      new TransferOrchestrationError(404, 'NOT_FOUND', 'Transfer request not found') as never
    );
    expect((await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-999999/orchestration')
      .set(authorised)).status).toBe(404);
  });

  it('UT10 — API02 records an activity outcome', async () => {
    (service.recordActivityOutcome as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001', activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED', orchestrationStatus: 'IN_PROGRESS'
    } as never);
    const response = await request(testApp(service))
      .patch('/api/v1/internal-transfers/TRF-000001/activities/IT_ACCESS_UPDATE')
      .set(authorised)
      .send({ status: 'COMPLETED', referenceId: 'IT-9001' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ activity: 'IT_ACCESS_UPDATE', status: 'COMPLETED' });
    expect(service.recordActivityOutcome).toHaveBeenCalledWith('TRF-000001', 'IT_ACCESS_UPDATE', 'COMPLETED', 'IT-9001');
  });

  it('UT12 — reports completion when the final required activity lands', async () => {
    (service.recordActivityOutcome as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001', activity: 'FACILITIES_UPDATE', status: 'COMPLETED', orchestrationStatus: 'COMPLETED'
    } as never);
    const response = await request(testApp(service))
      .patch('/api/v1/internal-transfers/TRF-000001/activities/FACILITIES_UPDATE')
      .set(authorised)
      .send({ status: 'COMPLETED' });
    expect(response.body.orchestrationStatus).toBe('COMPLETED');
  });

  it('rejects an invalid activity or status with 400', async () => {
    (service.recordActivityOutcome as jest.Mock).mockRejectedValue(
      new TransferOrchestrationError(400, 'INVALID_ACTIVITY_UPDATE', 'Invalid downstream activity update') as never
    );
    expect((await request(testApp(service))
      .patch('/api/v1/internal-transfers/TRF-000001/activities/UNKNOWN')
      .set(authorised)
      .send({ status: 'COMPLETED' })).status).toBe(400);
  });

  it('UT15 — refuses a contradictory activity transition with 409', async () => {
    (service.recordActivityOutcome as jest.Mock).mockRejectedValue(
      new TransferOrchestrationError(409, 'INVALID_ACTIVITY_TRANSITION', 'Invalid activity state transition') as never
    );
    expect((await request(testApp(service))
      .patch('/api/v1/internal-transfers/TRF-000001/activities/IT_ACCESS_UPDATE')
      .set(authorised)
      .send({ status: 'FAILED' })).status).toBe(409);
  });

  it('never leaks downstream technical detail through a failure', async () => {
    (service.start as jest.Mock).mockRejectedValue(
      new Error('payroll adapter: ECONNREFUSED 10.2.3.4:8443 token=abc123') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/orchestration')
      .set(authorised);
    expect(response.status).toBe(500);
    const body = JSON.stringify(response.body);
    expect(body).not.toContain('ECONNREFUSED');
    expect(body).not.toContain('10.2.3.4');
    expect(body).not.toContain('abc123');
  });
});
