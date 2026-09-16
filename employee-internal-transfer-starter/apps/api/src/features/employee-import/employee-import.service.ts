import { EmployeeImportError } from './employee-import.errors.js';
import { validateEmployeeRows, validateReferences } from './employee-import.validator.js';
import type { EmployeeImportDependencies } from './employee-import.types.js';

export class EmployeeImportService {
  constructor(private readonly dependencies: EmployeeImportDependencies) {}

  async import(buffer: Buffer, initiatedBy: string) {
    const startedAt = Date.now();
    this.dependencies.audit.record({ event: 'employee_import_started', initiatedBy });
    let totalRows = 0;
    try {
      const rows = await this.dependencies.parser.parse(buffer);
      totalRows = rows.length;
      const rowErrors = validateEmployeeRows(rows);
      if (rowErrors.length) throw new EmployeeImportError(422, 'IMPORT_VALIDATION_FAILED', 'Employee import validation failed', rowErrors, rows.length);
      const references = await this.dependencies.repository.resolveReferences(rows);
      const referenceErrors = validateReferences(rows, references);
      if (referenceErrors.length) throw new EmployeeImportError(422, 'IMPORT_VALIDATION_FAILED', 'Employee import validation failed', referenceErrors, rows.length);
      const importedRows = await this.dependencies.repository.persistImport(rows, references);
      this.dependencies.audit.record({ event: 'employee_import_completed', initiatedBy, totalRows, importedRows, failedRows: 0, durationMs: Date.now() - startedAt });
      return { totalRows, importedRows, failedRows: 0 };
    } catch (cause) {
      const safeError = cause instanceof EmployeeImportError
        ? cause
        : new EmployeeImportError(500, 'IMPORT_PROCESSING_FAILED', 'Employee import could not be completed.', [], totalRows);
      this.dependencies.audit.record({ event: 'employee_import_failed', initiatedBy, totalRows: safeError.totalRows || totalRows, importedRows: 0, failedRows: safeError.failedRows, durationMs: Date.now() - startedAt, failureType: safeError.code });
      throw safeError;
    }
  }
}
