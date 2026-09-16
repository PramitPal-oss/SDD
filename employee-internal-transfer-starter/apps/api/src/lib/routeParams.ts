/**
 * Express 5 types a route parameter as `string | string[]`. Internal Transfer routes always declare
 * single-value parameters, so this narrows to the first value and never trusts an unexpected array.
 */
export function routeParam(value: string | string[] | undefined): string {
  if (Array.isArray(value)) return value[0] ?? '';
  return value ?? '';
}
