import { apiClient } from '../../lib/apiClient';

export type AccessBasis = 'SELF' | 'MANAGER' | 'HR' | 'HRVP' | 'CRO';

export interface ReferenceRef {
  code: string;
  name: string;
}

export interface PersonRef {
  employeeId: string;
  name: string;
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

export async function loadOwnProfile(): Promise<EmployeeOrgProfile> {
  const response = await apiClient.get<EmployeeOrgProfile>('/v1/employees/me');
  return response.data;
}

export interface VisibleEmployeePage {
  employees: EmployeeDirectoryEntry[];
  /** How many the viewer may see in total, so the screen can say the list is truncated. */
  total: number;
  truncated: boolean;
}

/**
 * Searches the employees this viewer's relationships entitle them to see.
 *
 * The filter and the bound are applied on the server, in the same query as the visibility
 * predicate. An organisation-level authority may see every employee, so after an import an
 * unbounded list would be hundreds of rows.
 */
export async function searchVisibleEmployees(search = '', limit = 25): Promise<VisibleEmployeePage> {
  const response = await apiClient.get<VisibleEmployeePage>('/v1/employees', {
    params: { q: search, limit }
  });
  return response.data;
}

export async function loadEmployeeProfile(employeeId: string): Promise<EmployeeOrgProfile> {
  const response = await apiClient.get<EmployeeOrgProfile>(
    `/v1/employees/${encodeURIComponent(employeeId)}`
  );
  return response.data;
}
