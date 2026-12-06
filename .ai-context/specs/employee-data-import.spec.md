# Spec: Employee Data Import

## Spec ID
employee-data-import

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-001

## Intent
Load the employee master data supplied by the third-party HR system (as an Excel file) into the portal, so that every other feature works from one trusted source.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- The portal does not create or edit employees by hand. The Excel file is the only source.
- An empty reporting manager means the employee is on the Bench.
- Skills must come from the skills master list ([skills-master-list](skills-master-list.spec.md)).
- The Super Administrator is preserved by every import.

## API Contract

### employee-data-import.API01 — GET /api/v1/admin/employees/import-template
Returns the Excel template with the required column headings. Roles: SUPER_ADMIN.

### employee-data-import.API02 — POST /api/v1/admin/employees/import
Roles: SUPER_ADMIN. Multipart form, field `file` (.xlsx).

Columns: Employee Code, First Name, Last Name, Email, Department, Location, Role, Reporting Manager (blank = Bench), Assigned HR, HR Vice President (optional), Skills (semicolon-separated), Total Experience (years), Employment Status (ACTIVE / SERVING_NOTICE / INACTIVE), Portal User ID (optional), Portal Roles (optional: CEO, CTO, HEAD_HR, HEAD_OPS).

**Success response — 200**
```json
{ "imported": 500, "created": 480, "updated": 20, "madeInactive": 3, "benchCount": 12 }
```

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | No file, or not an .xlsx | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Caller is not SUPER_ADMIN | `{ "code": "FORBIDDEN", "message": "…" }` |
| 422 | Any row is invalid; body lists `errors:[{row,field,message}]`; nothing is saved | `{ "code": "IMPORT_VALIDATION_FAILED", "message": "…" }` |
| 422 | A skill is not in the master list | `{ "code": "UNKNOWN_SKILL", "message": "…" }` |
| 422 | A skill is retired | `{ "code": "SKILL_RETIRED", "message": "…" }` |
| 422 | Two different HRs are assigned to the same department and location | `{ "code": "HR_ASSIGNMENT_CONFLICT", "message": "…" }` |

## Acceptance Criteria
1. employee-data-import.AC1 — Given a valid file, when the Super Administrator uploads it, then employees are saved and the counts are returned.
2. employee-data-import.AC2 — Given any invalid row, when uploaded, then nothing is saved and every error is listed with its row number.
3. employee-data-import.AC3 — Given a blank Reporting Manager, then the employee is saved as Bench.
4. employee-data-import.AC4 — Given a skill not in the master list, then the file is refused with UNKNOWN_SKILL.
5. employee-data-import.AC5 — Given an employee present earlier but absent from the new file, then the employee becomes inactive and their live applications end.
6. employee-data-import.AC6 — Given a re-import of the same file, then no duplicates are created.
7. employee-data-import.AC7 — Given any import, then the Super Administrator account is kept.
8. employee-data-import.AC8 — Given a non-Super-Administrator caller, then 403 is returned.
9. employee-data-import.AC9 — Given a Reporting Manager code that is not in the file, then the row is rejected.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| employee-data-import.UT01 | AC1 | Valid file | Counts returned, rows saved |
| employee-data-import.UT02 | AC2 | One bad row among many | 422, nothing saved |
| employee-data-import.UT03 | AC3 | Blank manager | Employee on Bench |
| employee-data-import.UT04 | AC4 | Unknown skill | UNKNOWN_SKILL |
| employee-data-import.UT05 | AC5 | Employee missing from file | Marked inactive, applications ended |
| employee-data-import.UT06 | AC6 | Same file twice | Same row count |
| employee-data-import.UT07 | AC7 | Import | Super Administrator preserved |
| employee-data-import.UT08 | AC8 | HR caller | 403 |
| employee-data-import.UT09 | AC9 | Unknown manager code | Row error |

## Explicitly Out of Scope
- Creating or editing a single employee in the portal.
- Live connection to the third-party system.
- Partial imports.

## Non-Functional Constraints (from constitution.md)
- Constitution applies: validate with Zod, parameterised queries, import runs in one database transaction.
- A 500-row file completes within 10 seconds.
