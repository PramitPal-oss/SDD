import { Router, type RequestHandler } from 'express';
import { TransferCompletionError } from './transfer-completion.errors.js';
import type { TransferCompletionService } from './transfer-completion.service.js';
import { routeParam } from '../../lib/routeParams.js';

function handle(error: unknown, res: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]): void {
  if (error instanceof TransferCompletionError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  next(error);
}

export function createTransferCompletionRouter(
  service: TransferCompletionService,
  employeeAuthentication: RequestHandler[],
  systemAuthentication: RequestHandler[]
) {
  const router = Router();

  // Employee-facing: ownership of the transfer request is required.
  router.get('/:requestId/confirmation', ...employeeAuthentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.getConfirmation(routeParam(req.params.requestId), req.portalIdentity!.userId));
    } catch (error) {
      handle(error, res, next);
    }
  });

  // Operational: initiating completion processing is a system action, not an employee one.
  router.post('/:requestId/notifications/completion', ...systemAuthentication, async (req, res, next) => {
    try {
      res.status(202).json(await service.initiateCompletionNotification(routeParam(req.params.requestId)));
    } catch (error) {
      handle(error, res, next);
    }
  });

  return router;
}
