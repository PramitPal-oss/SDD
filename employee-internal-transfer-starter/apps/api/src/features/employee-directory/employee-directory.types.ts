/**
 * Employee organisational mapping and relationship-based access control.
 *
 * See .ai-context/specs/employee-organisation-mapping.spec.md and
 * .ai-context/specs/employee-data-access-control.spec.md.
 */

/** Why a viewer is allowed to see an employee. Null is the only other answer: no access. */
export type AccessBasis = 'SELF' | 'MANAGER' | 'HR' | 'HRVP' | 'CRO';

export interface ReferenceRef {
  code: string;
  name: string;
}

export interface PersonRef {
  employeeId: string;
  name: string;
}

/** The organisational facts an access decision is made from. Nothing here comes from the client. */
export interface EmployeeRelationFacts {
  employeeId: string;
  portalUserId: string | null;
  managerEmployeeId: string | null;
  hrEmployeeId: string | null;
  hrvpEmployeeId: string | null;
}

export interface ViewerContext {
  employeeId: string | null;
  portalUserId: string;
  roles: string[];
}

export interface EmployeeOrgProfile {
  employeeId: string;
  name: string;
  email: string;
  employmentStatus: string;
  location: ReferenceRef;
  department: ReferenceRef;
  role: ReferenceRef;
  reportingManager: PersonRef | null;
  assignedHr: PersonRef | null;
  assignedHrvp: PersonRef | null;
}

export interface EmployeeOrgProfileView extends EmployeeOrgProfile {
  /** Recorded on the response so an authorisation decision is never invisible to review. */
  accessBasis: AccessBasis;
}

export interface EmployeeDirectoryEntry {
  employeeId: string;
  name: string;
  department: ReferenceRef;
  location: ReferenceRef;
  role: ReferenceRef;
  reportingManager: PersonRef | null;
  assignedHr: PersonRef | null;
  accessBasis: AccessBasis;
}

/** A bounded, optionally filtered request for the employees a viewer may see. */
export interface DirectoryQuery {
  search: string;
  limit: number;
}

export interface VisibleEmployees {
  employees: EmployeeDirectoryEntry[];
  /** How many the viewer may see in total, so the screen can say the list is truncated. */
  total: number;
  truncated: boolean;
}

export interface EmployeeDirectoryRepository {
  findViewerByPortalUserId(portalUserId: string): Promise<ViewerContext | null>;
  findProfileByPortalUserId(
    portalUserId: string
  ): Promise<{ profile: EmployeeOrgProfile; relations: EmployeeRelationFacts } | null>;
  /** Loads the profile and the relation facts together; the access decision is made in the service. */
  findProfileByEmployeeCode(
    employeeCode: string
  ): Promise<{ profile: EmployeeOrgProfile; relations: EmployeeRelationFacts } | null>;
  /** Returns only employees the viewer may see. The predicate mirrors `resolveAccessBasis`. */
  listVisibleFor(viewer: ViewerContext, query: DirectoryQuery): Promise<EmployeeDirectoryEntry[]>;
  /** How many employees the viewer may see under the same filter. */
  countVisibleFor(viewer: ViewerContext, search: string): Promise<number>;
}
