export const EMPLOYMENT_STATUSES = ['ACTIVE', 'INACTIVE', 'ON_LEAVE'] as const;
export type EmploymentStatus = (typeof EMPLOYMENT_STATUSES)[number];

/**
 * Portal roles an import may grant.
 *
 * `SUPER_ADMIN` is deliberately absent: it administers employee master data, so granting it through
 * the very file it administers would let one import widen the set of people who can import. Portal
 * administration accounts are provisioned outside this feature (BRD AS-015).
 */
export const IMPORTABLE_ROLES = ['EMPLOYEE', 'MANAGER', 'HR', 'HRVP', 'CRO'] as const;
export type ImportableRole = (typeof IMPORTABLE_ROLES)[number];

/** Roles whose holder must themselves have a Department, Location and Reporting Manager. */
export const HR_ROLES: readonly string[] = ['HR', 'HRVP'];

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
  assignedHrEmployeeCode: string;
  assignedHrvpEmployeeCode: string | null;
  /** Raw cell text; `;` or `,` separated. Empty means the default `EMPLOYEE` role. */
  portalRoles: string;
  /** Raw cell text. Empty means "derive from the corporate email" — see `resolvePortalUserId`. */
  portalUserId: string;
}

/**
 * The portal identity an imported employee signs in as.
 *
 * BRD §11.1 lists Portal User Identifier as required employee master data. A blank cell is
 * therefore not "no identity" but "use the obvious one": the corporate email, which is already
 * required and already unique, so the derived identifier inherits both properties.
 */
export function resolvePortalUserId(row: ParsedEmployeeRow): string {
  const supplied = (row.portalUserId ?? '').trim();
  return supplied.length > 0 ? supplied : row.email.trim().toLowerCase();
}

export interface ImportValidationError {
  row: number;
  field: string;
  code: string;
  message: string;
}

/** An employee already in PostgreSQL that a row may legitimately reference. */
export interface ExistingEmployeeRef {
  id: string;
  employeeCode: string;
  roles: string[];
}

/** A department/location -> HR mapping already held in PostgreSQL. */
export interface ExistingHrAssignment {
  departmentCode: string;
  /** Null for a department-wide mapping. */
  locationCode: string | null;
  assignmentType: 'HR' | 'HRVP';
  employeeCode: string;
}

export interface ResolvedReferences {
  departments: Map<string, string>;
  locations: Map<string, string>;
  jobPositions: Map<string, string>;
  /** Every employee already in PostgreSQL that this workbook refers to, by upper-case code. */
  existingEmployees: Map<string, ExistingEmployeeRef>;
  existingEmployeeCodes: Set<string>;
  existingEmails: Set<string>;
  /** Portal user identifiers already taken, so an import cannot collide with an existing identity. */
  existingPortalUserIds: Set<string>;
  existingHrAssignments: ExistingHrAssignment[];
  /** Role id by role code, for every importable role. */
  roleIds: Map<string, string>;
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

/** Splits the Portal Roles cell. An empty or absent cell means the default `EMPLOYEE` role. */
export function parsePortalRoles(cell: string | null | undefined): string[] {
  const roles = (cell ?? '')
    .split(/[;,]/)
    .map((role) => role.trim().toUpperCase())
    .filter((role) => role.length > 0);
  return roles.length > 0 ? [...new Set(roles)] : ['EMPLOYEE'];
}
