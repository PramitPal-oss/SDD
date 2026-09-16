/**
 * Formats a PostgreSQL DATE value as YYYY-MM-DD.
 *
 * A DATE has no time zone. node-postgres materialises it as a JS Date at local midnight, so
 * `toISOString()` would shift it to the previous day in any zone ahead of UTC. Reading the local
 * components keeps the calendar date the employee actually submitted.
 */
export function toIsoDate(value: Date | string): string {
  if (typeof value === 'string') return value.slice(0, 10);
  const year = value.getFullYear();
  const month = String(value.getMonth() + 1).padStart(2, '0');
  const day = String(value.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
