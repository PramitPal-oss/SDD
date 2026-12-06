# Plan: Applicant Review by the Hiring Manager

## Derived From
.ai-context/specs/applicant-review.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/features/` and `apps/web/src/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `job-postings/applicants.routes.ts` | List and detail |
| Query | `applicants.query.ts` | Released or Bench only; ordered by match then application time |
| Web | `Applicants tab on a posting` | Ranked table with counts |

Decisions:
- Applicants waiting for their own manager are counted, never listed.
- The visibility check is the shared one from data-access-control.

## Data Model
- No schema change. Reads `applications` and `interview_rounds`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Accepting or rejecting from this screen, exporting, comparing candidates.

## Sequencing
1. Tests for every UT (RED)
2. Query and ordering
3. Access rule and 404
4. Detail without comment
5. Applicants tab
