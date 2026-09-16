import { Router, type RequestHandler } from 'express';
import { TransferOrchestrationError } from './transfer-orchestration.errors.js';
import type { TransferOrchestrationService } from './transfer-orchestration.service.js';
import type { ActivityStatus, ActivityType } from './transfer-orchestration.types.js';
import { routeParam } from '../../lib/routeParams.js';

function handle(error: unknown, res: Parameters<RequestHandler>[1], next: Parameters<RequestHandler>[2]): void {
  if (error instanceof TransferOrchestrationError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  next(error);
}

export function createTransferOrchestrationRouter(
  service: TransferOrchestrationService,
  authentication: RequestHandler[]
) {
  const router = Router();

  router.post('/:requestId/orchestration', ...authentication, async (req, res, next) => {
    try {
      const result = await service.start(routeParam(req.params.requestId));
      res.status(202).json(result);
    } catch (error) {
      handle(error, res, next);
    }
  });

  router.patch('/:requestId/activities/:activity', ...authentication, async (req, res, next) => {
    try {
      const result = await service.recordActivityOutcome(
        routeParam(req.params.requestId),
        routeParam(req.params.activity) as ActivityType,
        req.body?.status as ActivityStatus,
        req.body?.referenceId ?? null
      );
      res.status(200).json(result);
    } catch (error) {
      handle(error, res, next);
    }
  });

  return router;
}
