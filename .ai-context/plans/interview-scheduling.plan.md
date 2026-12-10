# Plan: Interview Scheduling and Selection

## Derived From
.ai-context/specs/interview-scheduling.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `applications/interviews.routes.ts` | Worklist, rounds, result, selection |
| Service | `interviews.service.ts` | Round rules, result correction with audit, selection with row lock |
| Mailer | `Notification service` | Calendar-style email on schedule changes |
| Web | `HR interviews page` | Add round, record result, select |

Decisions:
- Selection locks the posting row, counts selected, then writes; this is what makes two simultaneous selections safe.
- Effective date = later of release date and selection date.
- Overlap warning is returned to HR only.

## Data Model
- Table in `apps/api/migrations/001_schema.sql`: `interview_rounds(id, application_id, seq, name, scheduled_at, mode, venue_or_link, interviewers, notes, result, feedback, cancelled)`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Calendar integration, panel members, scoring sheets, offer letters, accept/decline by the employee.

## Sequencing
1. Tests for every UT (RED)
2. Rounds: add, move, cancel
3. Results and rejection
4. Selection and effective date
5. Concurrency
6. Overlap warning
7. HR interviews page
