# Plan: Current Manager Decision and Reminder

## Derived From
.ai-context/specs/manager-release-decision.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `applications/manager-decision.routes.ts` | Queue, decision, release-date change, reminder |
| Service | `manager-decision.service.ts` | Checks the caller is the current manager; writes audit |
| Web | `Decisions page with approve/reject dialogs; bell button for HR` |  |

Decisions:
- The five-day rule is read from the latest reminder row, with no timer.
- A rejection comment is stored but only returned to the manager and Super Administrator.

## Data Model
- Tables in `apps/api/migrations/001_schema.sql`: `application_reminders(application_id, sent_by, sent_at)` and `audit_events` (the audit trail).

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Escalation to HR or heads, delegated approval, extending the release date.

## Sequencing
1. Tests for every UT (RED)
2. Queue and decision rules
3. Release date earlier
4. Reminder with 5-day rule
5. Decisions page and bell button
