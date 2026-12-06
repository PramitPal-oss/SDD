import type { ZodType } from 'zod';

export interface FieldError { field: string; message: string }

/** An error the API deliberately reports: it carries the HTTP status and the machine-readable code. */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly errors?: unknown[]
  ) {
    super(message);
  }
}

export const notFound = (code: string, message = 'Not found.') => new AppError(404, code, message);
export const forbidden = (message = 'You are not allowed to do this.', code = 'FORBIDDEN') => new AppError(403, code, message);
export const conflict = (code: string, message: string) => new AppError(409, code, message);
export const unprocessable = (code: string, message: string) => new AppError(422, code, message);

/** Validates input with a Zod schema and reports every problem as { field, message }. */
export function parse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const errors: FieldError[] = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || '(body)',
    message: issue.message
  }));
  throw new AppError(400, 'VALIDATION_ERROR', 'The request is not valid.', errors);
}
