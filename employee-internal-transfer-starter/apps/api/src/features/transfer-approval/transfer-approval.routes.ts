import { Router, type RequestHandler } from 'express';
import { TransferApprovalError } from './transfer-approval.errors.js';
import type { TransferApprovalService } from './transfer-approval.service.js';
import { routeParam } from '../../lib/routeParams.js';

function handle(error: unknown, res: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]): void {
  if (error instanceof TransferApprovalError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  next(error);
}

export function createTransferApprovalRouter(service: TransferApprovalService, authentication: RequestHandler[]) {
  const router = Router();

  router.get('/pending-approvals', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json({ requests: await service.listPendingApprovals(req.portalIdentity!.userId) });
    } catch (error) {
      handle(error, res, next);
    }
  });

  router.get('/:requestId/approval', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.getApprovalView(routeParam(req.params.requestId), req.portalIdentity!.userId));
    } catch (error) {
      handle(error, res, next);
    }
  });

  router.post('/:requestId/approval', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.decide(routeParam(req.params.requestId), req.portalIdentity!.userId, {
        decision: req.body?.decision,
        comment: req.body?.comment ?? null
      }));
    } catch (error) {
      handle(error, res, next);
    }
  });

  router.post('/:requestId/rejection', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.decide(routeParam(req.params.requestId), req.portalIdentity!.userId, {
        decision: req.body?.decision ?? 'REJECT',
        comment: req.body?.comment ?? null
      }));
    } catch (error) {
      handle(error, res, next);
    }
  });

  return router;
}
