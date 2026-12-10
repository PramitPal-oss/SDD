# Plan: Oversight Summary for the Heads

## Derived From
.ai-context/specs/oversight-summary.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Route | `oversight/oversight.routes.ts` | One endpoint, head roles only |
| Query | `oversight.query.ts` | Aggregates by department with COUNT; no row-level data leaves |
| Web | `Summary page` | Cards and a department table |

Decisions:
- Totals are computed in SQL so no personal data reaches the service.

## Data Model
- No schema change.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Individual drill-down, exports, charts, trends.

## Sequencing
1. Tests for every UT (RED)
2. Aggregation query
3. Period default and validation
4. Role guard and no-personal-data check
5. Summary page
