import { z } from 'zod';
import { TransferRequestError, type FieldError } from './transfer-request.errors.js';
import type { CreateTransferRequestInput } from './transfer-request.types.js';

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

const createTransferRequestSchema = z.object({
  proposedDepartmentId: z.string().trim().min(1, 'Proposed department is required'),
  proposedLocationId: z.string().trim().min(1, 'Proposed location is required'),
  proposedJobPositionId: z.string().trim().min(1, 'Proposed role or job position is required'),
  effectiveDate: z
    .string()
    .regex(ISO_DATE, 'Effective date must use the YYYY-MM-DD format')
    // BUS-RULE-007 / Gate 1 decision 2: the current date is valid, earlier dates are not.
    .refine((value) => value >= todayIsoDate(), 'Effective date must be a current or future date'),
  reason: z.string().trim().max(1000, 'Transfer reason must be 1000 characters or fewer').optional()
});

export function parseCreateTransferRequest(payload: unknown): CreateTransferRequestInput {
  const result = createTransferRequestSchema.safeParse(payload);
  if (result.success) return result.data;

  const fieldErrors: FieldError[] = result.error.issues.map((issue) => ({
    field: issue.path.join('.') || 'payload',
    message: issue.message
  }));
  throw new TransferRequestError(400, 'VALIDATION_ERROR', 'Transfer request contains invalid data', fieldErrors);
}
