import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { jest } from '@jest/globals';
import { createTransferRequestRouter } from './features/transfer-request/transfer-request.routes.js';
import type { TransferRequestService } from './features/transfer-request/transfer-request.service.js';
import { TransferRequestError } from './features/transfer-request/transfer-request.errors.js';
import { requirePortalIdentity } from './middleware/portalAuth.js';
import { errorHandler } from './middleware/errorHandler.js';

const validBody = {
  proposedDepartmentId: 'dept-new',
  proposedLocationId: 'loc-new',
  proposedJobPositionId: 'role-new',
  effectiveDate: '2999-10-01'
};

function testApp(service: TransferRequestService) {
  const app = express();
  app.use(express.json());
  const testIdentity: RequestHandler = (req, _res, next) => {
    if (req.header('x-test-user')) req.portalIdentity = { userId: req.header('x-test-user')!, permissions: [] };
    next();
  };
  app.use(testIdentity);
  app.use('/api/v1/internal-transfers', createTransferRequestRouter(service, [requirePortalIdentity]));
  app.use(errorHandler);
  return app;
}

describe('employee-transfer-request.API01/API02 contract', () => {
  const service = { getOptions: jest.fn(), submit: jest.fn() } as unknown as TransferRequestService;
  beforeEach(() => jest.clearAllMocks());

  it('requires authentication on both endpoints', async () => {
    expect((await request(testApp(service)).get('/api/v1/internal-transfers/options')).status).toBe(401);
    expect((await request(testApp(service)).post('/api/v1/internal-transfers').send(validBody)).status).toBe(401);
    expect(service.getOptions).not.toHaveBeenCalled();
    expect(service.submit).not.toHaveBeenCalled();
  });

  it('UT02 — API01 returns reference data for the transfer form', async () => {
    (service.getOptions as jest.Mock).mockResolvedValue({
      departments: [{ id: 'dept-1', name: 'Engineering' }],
      locations: [{ id: 'loc-1', name: 'Bengaluru' }],
      jobPositions: [{ id: 'role-1', name: 'Senior Engineer' }]
    } as never);
    const response = await request(testApp(service))
      .get('/api/v1/internal-transfers/options')
      .set('x-test-user', 'portal-user-1');
    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      departments: [{ id: 'dept-1', name: 'Engineering' }],
      locations: [{ id: 'loc-1', name: 'Bengaluru' }],
      jobPositions: [{ id: 'role-1', name: 'Senior Engineer' }]
    });
  });

  it('UT10 — API02 returns 201 with the created request reference', async () => {
    (service.submit as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000001',
      status: 'SUBMITTED',
      submittedAt: '2026-09-16T11:00:00.000Z'
    } as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send(validBody);
    expect(response.status).toBe(201);
    expect(response.body).toMatchObject({
      requestId: 'TRF-000001',
      status: 'SUBMITTED',
      message: 'Internal transfer request submitted successfully'
    });
  });

  it('UT09 — passes the authenticated identity, never a client-supplied employee id', async () => {
    (service.submit as jest.Mock).mockResolvedValue({
      requestId: 'TRF-000002', status: 'SUBMITTED', submittedAt: '2026-09-16T11:00:00.000Z'
    } as never);
    await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send({ ...validBody, employeeId: 'victim-employee' });
    expect(service.submit).toHaveBeenCalledWith('portal-user-1', expect.anything());
  });

  it('UT05/UT06 — maps validation failures to the 400 contract shape', async () => {
    (service.submit as jest.Mock).mockRejectedValue(new TransferRequestError(
      400, 'VALIDATION_ERROR', 'Transfer request contains invalid data',
      [{ field: 'effectiveDate', message: 'Effective date must be a current or future date' }]
    ) as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send({ ...validBody, effectiveDate: '2000-01-01' });
    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({
      code: 'VALIDATION_ERROR',
      errors: [{ field: 'effectiveDate', message: 'Effective date must be a current or future date' }]
    });
  });

  it('UT08 — maps an active request conflict to the 409 contract shape', async () => {
    (service.submit as jest.Mock).mockRejectedValue(new TransferRequestError(
      409, 'ACTIVE_TRANSFER_EXISTS', 'An active internal transfer request already exists'
    ) as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send(validBody);
    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: 'ACTIVE_TRANSFER_EXISTS',
      message: 'An active internal transfer request already exists'
    });
  });

  it('UT07 — maps an invalid organisational reference to 404', async () => {
    (service.submit as jest.Mock).mockRejectedValue(new TransferRequestError(
      404, 'INVALID_REFERENCE', 'Selected organisational reference does not exist',
      [{ field: 'proposedDepartmentId', message: 'Department is not available' }]
    ) as never);
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send(validBody);
    expect(response.status).toBe(404);
    expect(response.body.code).toBe('INVALID_REFERENCE');
  });

  it('UT13 — hides internal failure detail behind a safe 500', async () => {
    (service.submit as jest.Mock).mockRejectedValue(
      new Error('insert into "employee_transfer_requests" failed: connection terminated') as never
    );
    const response = await request(testApp(service))
      .post('/api/v1/internal-transfers')
      .set('x-test-user', 'portal-user-1')
      .send(validBody);
    expect(response.status).toBe(500);
    expect(JSON.stringify(response.body)).not.toContain('employee_transfer_requests');
    expect(JSON.stringify(response.body)).not.toContain('connection terminated');
  });
});
