# Plan: Progress and Status Tracking

## Derived From
.ai-context/specs/application-tracking.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `applications/tracking.routes.ts` | List by view, detail |
| Composer | `tracking.composer.ts` | Turns status into six stages (Applied, Manager review, Shortlist, Interviews, Selected, Transferred), “pending with”, end reason |
| Web | `Progress page with the six-stage bar` |  |

Decisions:
- Stages are derived from the status; nothing extra is stored.
- The composer never reads the rejection comment.

## Data Model
- No schema change.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Payroll, IT, facilities steps; downloads; analytics.

## Sequencing
1. Tests for every UT (RED)
2. Composer
3. Views and filters
4. Visibility
5. Progress page
