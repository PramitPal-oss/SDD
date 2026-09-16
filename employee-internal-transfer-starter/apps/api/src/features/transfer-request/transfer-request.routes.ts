import { Router, type RequestHandler } from 'express';
import { TransferRequestError } from './transfer-request.errors.js';
import type { TransferRequestService } from './transfer-request.service.js';

export function sendTransferRequestError(res: Parameters<RequestHandler>[1], error: TransferRequestError): void {
  res.status(error.status).json({
    code: error.code,
    message: error.message,
    ...(error.fieldErrors.length ? { errors: error.fieldErrors } : {})
  });
}

export function createTransferRequestRouter(service: TransferRequestService, authentication: RequestHandler[]) {
  const router = Router();

  router.get('/options', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.getOptions(req.portalIdentity!.userId));
    } catch (error) {
      if (error instanceof TransferRequestError) return sendTransferRequestError(res, error);
      next(error);
    }
  });

  router.post('/', ...authentication, async (req, res, next) => {
    try {
      // Employee identity comes from the verified portal session, never from the request body.
      const created = await service.submit(req.portalIdentity!.userId, req.body);
      res.status(201).json({ ...created, message: 'Internal transfer request submitted successfully' });
    } catch (error) {
      if (error instanceof TransferRequestError) return sendTransferRequestError(res, error);
      next(error);
    }
  });

  return router;
}
