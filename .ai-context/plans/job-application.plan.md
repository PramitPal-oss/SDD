# Plan: Job Discovery and Application

## Derived From
.ai-context/specs/job-application.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Match | `applications/match.ts` | Pure function: 70% must-have + 30% good-to-have, rounded |
| Routes | `applications/openings.routes.ts, applications.routes.ts` | Opening list and detail, apply, withdraw |
| Service | `applications.service.ts` | Eligibility, Bench shortcut, freeze the match |
| Web | `Openings page and detail` | Ranked list, match, apply button |

Decisions:
- The match is a pure function, so it is unit tested without a database.
- Match and skill lists are stored on the application, so later skill edits do not change it.
- Bench employees skip the manager step: the application is created already waiting for HR.

## Data Model
- Table in `apps/api/migrations/001_schema.sql`: `applications` (public id `APP-nnnnnn`, posting, employee, status, frozen match percent, experience flag and skill snapshot, manager decision, release and effective dates, previous manager, blocked reason).
- Partial unique index `applications_one_active_per_employee`: one live application per employee.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Saved searches, job alerts, applying for others, cover letters or attachments.

## Sequencing
1. Tests for every UT (RED)
2. Match function
3. Opening list filters and ordering
4. Apply and eligibility
5. Withdraw
6. Openings pages
