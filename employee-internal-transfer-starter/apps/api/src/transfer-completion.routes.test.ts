import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferCompletionRouter } from './features/transfer-completion/transfer-completion.routes.js';
import type { TransferCompletionService } from './features/transfer-completion/transfer-completion.service.js';
import { TransferCompletionError } from './features/transfer-completion/transfer-completion.errors.js';
import { requireOrchestrationPermission, requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

function testApp(service: TransferCompletionService) {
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
  app.use('/api/v1/internal-transfers', createTransferCompletionRouter(
    service,
    [requirePortalIdentity],
    [requirePortalIdentity, requireOrchestrationPermission]
  ));
  app.use(errorHandler);
  return app;
}

describe('transfer-completion-notification.API01/API02 contract', () => {
  const service = {
    getConfirmation: jest.fn(),
    initiateCompletionNotification: jest.fn()
  } as unknown as TransferCompletionService;
  beforeEach(() => jest.clearAllMocks());

  it('requires authentication on the confirmation endpoint', async () => {
    expect((await request(testApp(service)).get('/api/v1/internal-transfers/TRF-000001/confirmation')).status).toBe(401);
    expect(service.getConfirmation).not.toHaveBeenCalled();
  });

  it('UT05/UT06 — API01 returns the approved transfer outcome', async () => {
    (service.getConfirmation as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001',
      status: 'COMPLETED',
      transfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01' },
      completedAt: '2026-09-16T12:00:00.000Z'
    } as never);
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-000001/confirmation')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      status: 'COMPLETED',
      transfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01' }
    });
  });

  it('UT10 — API01 denies another employee’s confirmation', async () => {
    (service.getConfirmation as jest.Mock).mockRejectedValue(
      new TransferCompletionError(403, 'FORBIDDEN', 'You are not authorised to view this transfer confirmation') as never
    );
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-000001/confirmation')
      .set('x-test-user', 'portal-intruder');
    expect(response.status).toBe(403);
    expect(JSON.stringify(response.body)).not.toMatch(/Finance|Bengaluru|Analyst/);
  });

  it('UT02/UT03 — API01 returns 409 while the transfer is incomplete', async () => {
    (service.getConfirmation as jest.Mock).mockRejectedValue(
      new TransferCompletionError(409, 'NOT_COMPLETED', 'Transfer is not yet completed') as never
    );
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-000001/confirmation')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(409);
    expect(response.body.message).toBe('Transfer is not yet completed');
  });

  it('returns 404 for an unknown request', async () => {
    (service.getConfirmation as jest.Mock).mockRejectedValue(
      new TransferCompletionError(404, 'NOT_FOUND', 'Transfer request not found') as never
    );
    expect((await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-999999/confirmation')
      .set('x-test-user', 'portal-employee')).status).toBe(404);
  });

  it('API02 requires authentication and the orchestrate permission', async () => {
    const app = testApp(service);
    expect((await request(app).post('/api/v1/internal-transfers/TRF-000001/notifications/completion')).status).toBe(401);
    expect((await request(app)
      .post('/api/v1/internal-transfers/TRF-000001/notifications/completion')
      .set('x-test-user', 'portal-employee')).status).toBe(403);
    expect(service.initiateCompletionNotification).not.toHaveBeenCalled();
  });

  it('UT01 — API02 accepts a validly completed transfer with 202', async () => {
    (service.initiateCompletionNotification as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001', transferStatus: 'COMPLETED', notificationStatus: 'PENDING'
    } as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/notifications/completion')
      .set({ 'x-test-user': 'ops-1', 'x-test-permission': 'yes' });
    expect(response.status).toBe(202);
    expect(response.body).toMatchObject({ transferStatus: 'COMPLETED', notificationStatus: 'PENDING' });
  });

  it('UT08 — API02 refuses a transfer whose required work is outstanding', async () => {
    (service.initiateCompletionNotification as jest.Mock).mockRejectedValue(
      new TransferCompletionError(409, 'NOT_COMPLETED', 'Transfer is not eligible for completion notification') as never
    );
    expect((await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/notifications/completion')
      .set({ 'x-test-user': 'ops-1', 'x-test-permission': 'yes' })).status).toBe(409);
  });

  it('hides internal failure detail behind a safe 500', async () => {
    (service.getConfirmation as jest.Mock).mockRejectedValue(
      new Error('relation "transfer_notifications" does not exist') as never
    );
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-000001/confirmation')
      .set('x-test-user', 'portal-employee');
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('transfer_notifications');
  });
});
