# Project Status Board
_Last updated: 2026-12-07_

Spec lifecycle: Draft → In Peer Review → Changes Requested → Approved → Plan Drafted → Plan Reviewed → Tasks Generated → In Development → In QA → Ready for Release → Released. Task states: Not Started, In Progress, In Review, Merged.

## Build state
Backend and frontend are built for all 14 specs and the API tests pass. Swagger is at `/api/docs`. Nothing is committed yet; the work is waiting for review.

## Active Specs
| Spec ID | Title | Status | Owner | Last Updated | Notes |
|---|---|---|---|---|---|
| employee-data-import | Employee Data Import | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| portal-authentication | Portal Sign-In and Role-Based Access | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| skills-master-list | Skills Master List | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| job-posting | Job Posting | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| job-application | Job Discovery and Application | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| manager-release-decision | Current Manager Decision and Reminder | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| applicant-review | Applicant Review by the Hiring Manager | In Review | P. Pal | 2026-12-07 | v1.1: hiring manager shortlists before HR interviews; built and tested |
| interview-scheduling | Interview Scheduling and Selection | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| transfer-execution | Transfer on the Effective Date | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| notifications | Notifications | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| application-tracking | Progress and Status Tracking | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| data-access-control | Who Sees What | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| demo-data-reset | Demo Environment Reset | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |
| oversight-summary | Oversight Summary for the Heads | In Review | P. Pal | 2026-12-07 | Built and tested; awaiting review |

## Next
1. Review the specs and code, then commit.
2. Rehearse the demo journey end to end (README, "Try the demo").
3. Map each test to its spec test ID one-to-one.

## Daily Execution Log

### 2026-12-07
- **All specs**: BRD rewritten for the internal job mobility design. 14 specs written, one per BRD-001 to BRD-014, then aligned to the blueprint template (API IDs, exceptions table, numbered acceptance criteria).
- **All specs**: plans, tasks and test cases generated; data-model, api-contracts, architecture and project_context rewritten.
- **Decisions**: ADR-0004 added; ADR-0003 marked superseded.

### 2026-12-07 (build)
- **Backend**: all 14 specs implemented with plain SQL (`pg`), one schema migration, Swagger UI at `/api/docs`, Mailpit for email. API tests pass.
- **Frontend**: new React screens for every role (openings, applications, approvals, postings, applicants, interviews, notifications, overview, admin).
- **Docs**: specs, plans, tasks, test cases, data-model, api-contracts, architecture and README updated to match the code.
- **job-posting**: fixed the post-a-job form offering every department. Added job-posting.AC11 / UT11 (manager posts for own department, HR for served ones); `/me` returns `postableDepartments`.

### 2026-12-07 (shortlisting)
- **BRD v1.1**: the hiring manager shortlists released applicants for interview, or declines them with a reason (BR-007.6 to BR-007.9, BUS-RULE-019). HR interviews only the shortlisted. Progress view now has six stages.
- **Specs**: applicant-review v1.1 (API03, AC8–AC13), interview-scheduling AC12, application-tracking, notifications, oversight-summary and data-access-control updated. Data-access matrix corrected: HR sees the manager's comment; the Super Administrator sees no individual application (BR-011.5).
- **Code**: migration `003_shortlisting.sql`, `POST /applications/{id}/shortlist-decision`, statuses SHORTLISTED / NOT_SHORTLISTED, Shortlist buttons on the Applicants page. 150 API tests pass.
- **job-posting (UI)**: posting form reworked: role replaces the separate title (AC12), searchable role and location, two searchable skill dropdowns with overlap blocked (AC13), per-field validation, label spacing fixed across screens. Skills master list grown to 91 (`004_more_skills.sql`).

### 2026-12-07 (counts)
- **applicant-review AC14**: "Shortlisted" now counts everyone ever shortlisted, not only those waiting for interview. New counts: not selected after interview, and closed (position filled / posting ended) before or after shortlisting. The numbers add up.
- **oversight-summary AC7–AC9**: `benchCount` was in the spec but missing from the API; added. New `applications.reached` (how far the period's applications got). Overview labels now say which figures are "in the period" and which are "right now".
