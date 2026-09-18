import { resolveAccessBasis } from './employee-directory.access.js';
import { EmployeeDirectoryError } from './employee-directory.errors.js';
import type {
  EmployeeDirectoryRepository,
  EmployeeOrgProfileView,
  ViewerContext,
  VisibleEmployees
} from './employee-directory.types.js';

/** Hard ceiling on one page of the employee directory, whatever the caller asks for. */
export const MAX_DIRECTORY_RESULTS = 50;
export const DEFAULT_DIRECTORY_RESULTS = 25;

export class EmployeeDirectoryService {
  constructor(private readonly repository: EmployeeDirectoryRepository) {}

  async getOwnProfile(portalUserId: string): Promise<EmployeeOrgProfileView> {
    const found = await this.repository.findProfileByPortalUserId(portalUserId);
    if (!found) throw new EmployeeDirectoryError(404, 'NOT_FOUND', 'Employee record not found');
    return { ...found.profile, accessBasis: 'SELF' };
  }

  async getProfile(employeeCode: string, portalUserId: string): Promise<EmployeeOrgProfileView> {
    const viewer = await this.resolveViewer(portalUserId);
    const found = await this.repository.findProfileByEmployeeCode(employeeCode);

    /*
     * An unknown employee and an employee the viewer has no relationship with produce the same
     * response. Otherwise the endpoint becomes an oracle: an unrelated manager could enumerate
     * which employee identifiers exist even though they can read none of them
     * (employee-data-access-control.AC6).
     */
    const basis = found ? resolveAccessBasis(viewer, found.relations) : null;
    if (!found || !basis) {
      throw new EmployeeDirectoryError(
        404,
        'NOT_FOUND',
        'Employee record not found or not accessible'
      );
    }

    return { ...found.profile, accessBasis: basis };
  }

  /**
   * Searches the employees this viewer's relationships entitle them to see.
   *
   * Bounded, because an organisation-level authority may see every employee and an imported
   * organisation has hundreds. The filter and the bound are applied in the same query as the
   * visibility predicate, so an employee the viewer may not see is never read, searched or counted.
   */
  async listVisible(portalUserId: string, search = '', limit = DEFAULT_DIRECTORY_RESULTS): Promise<VisibleEmployees> {
    const viewer = await this.resolveViewer(portalUserId);
    const trimmed = search.trim();
    const bounded = Math.min(Math.max(Math.trunc(limit) || 0, 1), MAX_DIRECTORY_RESULTS);
    const [employees, total] = await Promise.all([
      this.repository.listVisibleFor(viewer, { search: trimmed, limit: bounded }),
      this.repository.countVisibleFor(viewer, trimmed)
    ]);
    return { employees, total, truncated: total > employees.length };
  }

  private async resolveViewer(portalUserId: string): Promise<ViewerContext> {
    const viewer = await this.repository.findViewerByPortalUserId(portalUserId);
    if (!viewer) {
      throw new EmployeeDirectoryError(
        403,
        'EMPLOYEE_CONTEXT_REQUIRED',
        'You are not permitted to view employee information'
      );
    }
    return viewer;
  }
}
