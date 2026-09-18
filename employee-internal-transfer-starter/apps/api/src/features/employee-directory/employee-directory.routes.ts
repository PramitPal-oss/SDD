import { Router, type RequestHandler } from 'express';
import { z } from 'zod';
import { EmployeeDirectoryError } from './employee-directory.errors.js';
import {
  DEFAULT_DIRECTORY_RESULTS,
  MAX_DIRECTORY_RESULTS,
  type EmployeeDirectoryService
} from './employee-directory.service.js';
import { routeParam } from '../../lib/routeParams.js';

// The search term is untrusted text bound into an ILIKE pattern as a parameter, never concatenated
// into SQL. Bounding the length keeps a pathological pattern out of the query planner.
const directoryQuerySchema = z.object({
  q: z.string().max(150).default(''),
  limit: z.coerce.number().int().positive().max(MAX_DIRECTORY_RESULTS).default(DEFAULT_DIRECTORY_RESULTS)
});

function handle(
  error: unknown,
  res: Parameters<RequestHandler>[1],
  next: Parameters<RequestHandler>[2]
): void {
  if (error instanceof EmployeeDirectoryError) {
    res.status(error.status).json({ code: error.code, message: error.message });
    return;
  }
  next(error);
}

export function createEmployeeDirectoryRouter(
  service: EmployeeDirectoryService,
  authentication: RequestHandler[]
) {
  const router = Router();

  // API01 — the signed-in employee's own organisational mapping.
  router.get('/me', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(await service.getOwnProfile(req.portalIdentity!.userId));
    } catch (error) {
      handle(error, res, next);
    }
  });

  // API02 — the employees this viewer's organisational relationships entitle them to see.
  // Searched and bounded server-side: `?q=` filters, `?limit=` pages, and the service caps both.
  router.get('/', ...authentication, async (req, res, next) => {
    try {
      const parsed = directoryQuerySchema.safeParse({
        q: req.query.q ?? '',
        limit: req.query.limit ?? DEFAULT_DIRECTORY_RESULTS
      });
      if (!parsed.success) {
        res.status(400).json({ code: 'VALIDATION_ERROR', message: 'Invalid employee search parameters' });
        return;
      }
      res.status(200).json(
        await service.listVisible(req.portalIdentity!.userId, parsed.data.q, parsed.data.limit)
      );
    } catch (error) {
      handle(error, res, next);
    }
  });

  // API03 — one employee, refused unless a relationship exists. Registered last so it cannot
  // shadow `/me`.
  router.get('/:employeeCode', ...authentication, async (req, res, next) => {
    try {
      res.status(200).json(
        await service.getProfile(routeParam(req.params.employeeCode), req.portalIdentity!.userId)
      );
    } catch (error) {
      handle(error, res, next);
    }
  });

  return router;
}
