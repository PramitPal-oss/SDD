# Plan: Applicant Review by the Hiring Manager

## Derived From
.ai-context/specs/applicant-review.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `job-postings/applicants.routes.ts` | List and detail |
| Query | `applicants.query.ts` | Released or Bench only; ordered by match then application time |
| Shortlist decision | `applications/shortlist.routes.ts` | Hiring manager shortlists or declines (with reason) a released applicant; notifies employee and HR; audited |
| Web | `Applicants page of a posting` | Ranked list with counts; Shortlist / Not shortlist (reason) buttons |

Decisions:
- Applicants waiting for their own manager are counted, never listed.
- The visibility check is the shared one from data-access-control.
- Shortlisting (v1.1): a released application (MANAGER_APPROVED) moves to SHORTLISTED or ends as NOT_SHORTLISTED. HR can schedule only from SHORTLISTED. The decision row is re-checked inside the transaction so two clicks cannot both apply.
- NOT_SHORTLISTED counts as a rejection, so the existing "no re-apply after rejection" rule covers it.

## Data Model
- New migration `003_shortlisting.sql`: statuses SHORTLISTED (live) and NOT_SHORTLISTED (ended) added to the `applications` status check and to the one-active-application index; columns `shortlist_decision`, `shortlist_reason`, `shortlisted_by`, `shortlist_decided_at`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Undoing a shortlist decision; exporting; side-by-side comparison; reminders to the hiring manager.

## Sequencing
1. Tests for every UT (RED)
2. Query and ordering
3. Access rule and 404
4. Detail without comment
5. Applicants tab
6. Shortlist decision: tests (RED), migration, route, notifications
7. Shortlist buttons on the Applicants page; HR worklist and progress stages follow
