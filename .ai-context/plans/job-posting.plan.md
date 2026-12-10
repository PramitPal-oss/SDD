# Plan: Job Posting

## Derived From
.ai-context/specs/job-posting.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `job-postings/job-postings.routes.ts` | Create, list, read, patch, delete, publish, withdraw, reassign |
| Service | `job-postings.service.ts` | State rules: DRAFT → OPEN → CLOSED or WITHDRAWN |
| Closer | `job-postings.closer.ts` | Daily check and on-read check for closing dates; ends pending applications |
| Web | `Post-a-job form and My postings list` | Draft, publish, withdraw |

Decisions:
- Published postings are read-only; the only changes are withdraw and reassign.
- A posting is flagged `needs_reassignment` by the import or transfer when its owner leaves or changes department.
- Closing is a state check run on read and by a timer inside the API, so the demo needs no external scheduler.

## Data Model
- Tables in `apps/api/migrations/001_schema.sql`: `job_postings` (public id sequence `JOB-nnnnnn`, poster, hiring manager, department, location, role, openings, min and max experience, closing date, status, closed reason, `needs_reassignment`) and `job_posting_skills(posting_id, skill_id, kind MUST|GOOD)`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Budget or headcount approval, backfill rules, editing after publishing, salary, external candidates.

## Sequencing
1. Tests for every UT (RED)
2. Tables and sequence
3. Draft create, edit, delete and validation
4. Publish, edit lock, withdraw
5. Closing and positions filled
6. Reassignment flag and HR reassign
7. Post-a-job form and list
