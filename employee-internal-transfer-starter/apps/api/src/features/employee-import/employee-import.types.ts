export const EMPLOYMENT_STATUSES = ['ACTIVE', 'INACTIVE', 'ON_LEAVE'] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

export interface ParsedEmployeeRow {
  rowNumber: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  managerEmployeeCode: string | null;
  departmentCode: string;
  locationCode: string;
  jobPositionCode: string;
  employmentStatus: string;
}

export interface ImportValidationError {
  row: number;
  field: string;
  code: string;
  message: string;
}

export interface ResolvedReferences {
  departments: Map<string, string>;
  locations: Map<string, string>;
  jobPositions: Map<string, string>;
  existingManagers: Map<string, string>;
  existingEmployeeCodes: Set<string>;
  existingEmails: Set<string>;
  employeeRoleId: string | null;
}

export interface EmployeeFileParser {
  parse(buffer: Buffer): Promise<ParsedEmployeeRow[]>;
}

export interface EmployeeImportRepository {
  resolveReferences(rows: ParsedEmployeeRow[]): Promise<ResolvedReferences>;
  persistImport(rows: ParsedEmployeeRow[], references: ResolvedReferences): Promise<number>;
}

export interface AuditEvent {
  event: 'employee_import_started' | 'employee_import_completed' | 'employee_import_failed';
  initiatedBy: string;
  totalRows?: number;
  importedRows?: number;
  failedRows?: number;
  durationMs?: number;
  failureType?: string;
}

export interface EmployeeImportDependencies {
  parser: EmployeeFileParser;
  repository: EmployeeImportRepository;
  audit: { record(event: AuditEvent): void };
}
