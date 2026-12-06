# Plan: Job Discovery and Application

## Derived From
.ai-context/specs/job-application.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/features/` and `apps/web/src/`. No new service or datastore is added.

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
- New migration 015: `applications` (public id `APP-nnnnnn`, posting, employee, status, match_percent, experience_met, matched and missing skill snapshot, release_date, effective_date, ended_reason, timestamps).
- Partial unique index: one live application per employee and posting.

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
