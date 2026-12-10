# Plan: Employee Data Import

## Derived From
.ai-context/specs/employee-data-import.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Route | `apps/api/src/features/employee-import/employee-import.routes.ts` | Multipart upload, Super Administrator only |
| Parser | `employee-file.parser.ts` | Reads the .xlsx into rows; no business rules |
| Validator | `employee-import.validator.ts` | Zod row rules, skill lookup, manager and HR checks; returns every error |
| Service | `employee-import.service.ts` | One transaction: upsert, make absent employees inactive, end their applications |
| Template | `employee-import.template.ts` | Generates the template file |

Decisions:
- All-or-nothing: validate every row first, then write in one transaction.
- Skills are matched by normalised name against the master list; unknown or retired skills fail the file.
- Absent employees become INACTIVE rather than deleted, so history stays.
- The Super Administrator row is never touched by an import.

## Data Model
- Tables in `apps/api/migrations/001_schema.sql`: `employees` (with `total_experience_years`, `employment_status`, `manager_id` null = Bench, `hr_employee_id`), `employee_skills`, `portal_roles`, `hr_assignments`, `department_hrvp`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Creating or editing a single employee in the portal.
- Live connection to the third-party system.
- Partial imports.

## Sequencing
1. Tests for every UT (RED)
2. Parser and template
3. Validator: rows, skills, manager and HR rules
4. Service: upsert, Bench, inactive handling, idempotence
5. Route and role guard
