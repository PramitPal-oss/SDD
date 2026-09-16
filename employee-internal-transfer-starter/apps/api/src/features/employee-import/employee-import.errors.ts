import type { ImportValidationError } from './employee-import.types.js';

export class EmployeeImportError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly errors: ImportValidationError[] = [],
    public readonly totalRows = 0
  ) {
    super(message);
    this.name = 'EmployeeImportError';
  }

  get failedRows(): number {
    return new Set(this.errors.map((error) => error.row).filter((row) => row > 0)).size;
  }
}
