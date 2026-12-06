import type { Request } from 'express';
import { z } from 'zod';
import { parse } from './errors.js';

/** `limit` (default 20, at most 100) and `offset` for every list endpoint. */
export function paging(req: Request): { limit: number; offset: number } {
  return parse(
    z.object({
      limit: z.coerce.number().int().min(1).max(100).default(20),
      offset: z.coerce.number().int().min(0).default(0)
    }),
    req.query
  );
}
