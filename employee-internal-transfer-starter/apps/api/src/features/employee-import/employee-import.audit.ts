import type { AuditEvent } from './employee-import.types.js';

export const employeeImportAudit = {
  record(event: AuditEvent) {
    console.info('Employee import operational event', event);
  }
};
