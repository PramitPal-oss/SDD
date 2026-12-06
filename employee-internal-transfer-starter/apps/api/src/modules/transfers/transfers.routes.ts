import { Router } from 'express';
import { z } from 'zod';
import { parse } from '../../lib/errors.js';
import { requireCapability } from '../../middleware/auth.js';
import { processDueTransfers } from './transfers.service.js';

export const transfersRouter = Router();

/** Demonstration trigger: the same job also runs on a timer and whenever progress is read. */
transfersRouter.post('/process-due', requireCapability('SUPER_ADMIN'), async (req, res) => {
  const { asOf } = parse(z.object({ asOf: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2027-02-15.').optional() }), req.body ?? {});
  res.json(await processDueTransfers(asOf));
});
