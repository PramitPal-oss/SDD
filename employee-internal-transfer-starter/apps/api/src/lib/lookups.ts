import { q } from '../db/pool.js';
import { AppError } from './errors.js';

type Table = 'departments' | 'locations' | 'job_roles';

/** Finds a reference row by id, code or name (ignoring case). */
export async function findReference(table: Table, value: string, field: string): Promise<{ id: string; name: string }> {
  const rows = await q(
    `SELECT id, name FROM ${table} WHERE id::text = $1 OR lower(code) = lower($1) OR lower(name) = lower($1)`,
    [value.trim()]
  );
  if (!rows[0]) throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', [{ field, message: `Unknown ${field}: ${value}.` }]);
  return rows[0] as { id: string; name: string };
}
