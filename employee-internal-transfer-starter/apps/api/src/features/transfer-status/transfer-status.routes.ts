import { Router, type RequestHandler } from 'express';
import { TransferStatusError, type TransferStatusService } from './transfer-status.service.js';
import { routeParam } from '../../lib/routeParams.js';

function handle(error: unknown, res: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]): void {
  if (error instanceof TransferStatusError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  next(error);
}

export function createTransferStatusRouter(service: TransferStatusService, authentication: RequestHandler[]) {
  const router = Router();

  router.get('/', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json({ requests: await service.listOwnRequests(req.portalIdentity!.userId) });
    } catch (error) {
      handle(error, res, next);
    }
  });

  router.get('/:requestId/status', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.getStatus(routeParam(req.params.requestId), req.portalIdentity!.userId));
    } catch (error) {
      handle(error, res, next);
    }
  });

  return router;
}
