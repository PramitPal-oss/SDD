import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferApprovalRouter } from './features/transfer-approval/transfer-approval.routes.js';
import type { TransferApprovalService } from './features/transfer-approval/transfer-approval.service.js';
import { TransferApprovalError } from './features/transfer-approval/transfer-approval.errors.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

function testApp(service: TransferApprovalService) {
  const app = express();
  app.use(express.json());
  const identity: RequestHandler = (req, _res, next) => {
    if (req.header('x-test-user')) req.portalIdentity = { userId: req.header('x-test-user')!, permissions: [] };
    next();
  };
  app.use(identity);
  app.use('/api/v1/internal-transfers', createTransferApprovalRouter(service, [requirePortalIdentity]));
  app.use(errorHandler);
  return app;
}

describe('transfer-approval-workflow.API01/API02/API03 contract', () => {
  const service = {
    getApprovalView: jest.fn(),
    decide: jest.fn(),
    listPendingApprovals: jest.fn()
  } as unknown as TransferApprovalService;
  beforeEach(() => jest.clearAllMocks());

  it('UT09 — requires authentication on every approval endpoint', async () => {
    const app = testApp(service);
    expect((await request(app).get('/api/v1/internal-transfers/TRF-000001/approval')).status).toBe(401);
    expect((await request(app).post('/api/v1/internal-transfers/TRF-000001/approval').send({ decision: 'APPROVE' })).status).toBe(401);
    expect((await request(app).post('/api/v1/internal-transfers/TRF-000001/rejection').send({ decision: 'REJECT', comment: 'no' })).status).toBe(401);
    expect(service.decide).not.toHaveBeenCalled();
  });

  it('UT02 — API01 returns the approval view for the current approver', async () => {
    (service.getApprovalView as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001',
      employee: { employeeId: 'E001', name: 'Asha Rao', currentDepartment: 'Engineering', currentLocation: 'Kolkata', currentRole: 'Software Engineer' },
      proposedTransfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01', reason: null },
      requestStatus: 'PENDING_MANAGER_APPROVAL',
      pendingWith: 'MANAGER',
      managerApprovalCompleted: false
    } as never);
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-000001/approval')
      .set('x-test-user', 'portal-manager');
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ requestStatus: 'PENDING_MANAGER_APPROVAL', pendingWith: 'MANAGER' });
  });

  it('UT03 — API02 records an approval decision', async () => {
    (service.decide as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001', decision: 'APPROVE', completedBy: 'MANAGER',
      requestStatus: 'PENDING_HR_APPROVAL', pendingWith: 'HR'
    } as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/approval')
      .set('x-test-user', 'portal-manager')
      .send({ decision: 'APPROVE', comment: null });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ completedBy: 'MANAGER', requestStatus: 'PENDING_HR_APPROVAL', pendingWith: 'HR' });
    expect(service.decide).toHaveBeenCalledWith('TRF-000001', 'portal-manager', { decision: 'APPROVE', comment: null });
  });

  it('UT04 — API03 records a rejection with its comment', async () => {
    (service.decide as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001', decision: 'REJECT', rejectedBy: 'MANAGER',
      requestStatus: 'REJECTED', pendingWith: null
    } as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/rejection')
      .set('x-test-user', 'portal-manager')
      .send({ decision: 'REJECT', comment: 'Team capacity' });
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ requestStatus: 'REJECTED', rejectedBy: 'MANAGER' });
    expect(service.decide).toHaveBeenCalledWith('TRF-000001', 'portal-manager', { decision: 'REJECT', comment: 'Team capacity' });
  });

  it('UT05 — surfaces the 400 contract for a missing rejection comment', async () => {
    (service.decide as jest.Mock).mockRejectedValue(
      new TransferApprovalError(400, 'REJECTION_COMMENT_REQUIRED', 'Rejection comment is required') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/rejection')
      .set('x-test-user', 'portal-manager')
      .send({ decision: 'REJECT' });
    expect(response.status).toBe(400);
    expect(response.body.message).toBe('Rejection comment is required');
  });

  it('UT09 — surfaces 403 for an unauthorised approver', async () => {
    (service.decide as jest.Mock).mockRejectedValue(
      new TransferApprovalError(403, 'FORBIDDEN', 'You are not authorised to approve this request') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/approval')
      .set('x-test-user', 'portal-intruder')
      .send({ decision: 'APPROVE' });
    expect(response.status).toBe(403);
  });

  it('surfaces 404 for an unknown request', async () => {
    (service.getApprovalView as jest.Mock).mockRejectedValue(
      new TransferApprovalError(404, 'NOT_FOUND', 'Transfer request not found') as never
    );
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/TRF-999999/approval')
      .set('x-test-user', 'portal-manager');
    expect(response.status).toBe(404);
  });

  it('UT10/UT11 — surfaces 409 for a stale or duplicate decision', async () => {
    (service.decide as jest.Mock).mockRejectedValue(
      new TransferApprovalError(409, 'STALE_APPROVAL_ACTION', 'Request is not available for approval') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/approval')
      .set('x-test-user', 'portal-manager')
      .send({ decision: 'APPROVE' });
    expect(response.status).toBe(409);
  });

  it('returns the pending approval queue for the authenticated approver', async () => {
    (service.listPendingApprovals as jest.Mock).mockResolvedValue([
      { requestId: 'TRF-000001', employeeName: 'Asha Rao', requestStatus: 'PENDING_MANAGER_APPROVAL', pendingWith: 'MANAGER' }
    ] as never);
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/pending-approvals')
      .set('x-test-user', 'portal-manager');
    expect(response.status).toBe(200);
    expect(response.body.requests).toHaveLength(1);
  });

  it('hides internal failure detail behind a safe 500', async () => {
    (service.decide as jest.Mock).mockRejectedValue(
      new Error('update transfer_approval_actions failed: deadlock detected') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers/TRF-000001/approval')
      .set('x-test-user', 'portal-manager')
      .send({ decision: 'APPROVE' });
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('deadlock');
  });
});
