# Plan: Who Sees What

## Derived From
.ai-context/specs/data-access-control.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Capabilities | `access/capabilities.ts` | Derives MANAGER, HR, HRVP, HEAD, SUPER_ADMIN from data |
| Guard | `access/can-view.ts` | One function used by every route; returns 404 when not allowed |
| Audit | `access/audit.ts` | Append-only write |
| Route | `routes/me.routes.ts` | GET /me |

Decisions:
- One shared check, so no route can forget it.
- Not-allowed returns 404 to avoid revealing that a record exists.
- Capabilities are computed per request: manager has reports; HR is in the mapping.

## Data Model
- Reuses `audit_events` for audit and `employee_effective_hr` (a view) to find an employee's HR.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Custom roles, delegation, per-field permissions.

## Sequencing
1. Tests for every UT (RED)
2. Capability derivation and /me
3. Visibility guard
4. Audit writer
