# Plan: Transfer on the Effective Date

## Derived From
.ai-context/specs/transfer-execution.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Job | `transfers/process-due.ts` | Finds due selected applications and applies each in its own transaction |
| Route | `transfers/transfers.routes.ts` | Demo trigger for Super Administrator |
| Rules | `transfers/hr-resolution.ts` | Mapping then HR Vice President; coverage check |

Decisions:
- Each transfer is its own transaction, so one failure never stops the rest.
- Idempotent: a transferred application is skipped.
- Posting owners whose department changes are flagged for reassignment.

## Data Model
- `applications.blocked_reason` and the effective date; the transfer updates `employees` (department, location, role, manager, HR).

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Payroll, IT, facilities, reassigning other direct reports, undoing a transfer.

## Sequencing
1. Tests for every UT (RED)
2. Field updates and Bench case
3. HR resolution and blocks
4. Idempotence and future dates
5. Left-before-date
6. Notifications
