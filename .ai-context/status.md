# Project Status Board
_Last updated: 2026-12-07_

Spec lifecycle: Draft → In Peer Review → Changes Requested → Approved → Plan Drafted → Plan Reviewed → Tasks Generated → In Development → In QA → Ready for Release → Released. Task states: Not Started, In Progress, In Review, Merged.

## Build state
The code in `employee-internal-transfer-starter/` still implements the earlier transfer-request design (ADR-0004). The BRD, specs, plans, tasks and test cases have been rewritten for the internal job mobility design. No new code is written yet.

## Active Specs
| Spec ID | Title | Status | Owner | Last Updated | Notes |
|---|---|---|---|---|---|
| employee-data-import | Employee Data Import | Tasks Generated | P. Pal | 2026-12-07 | Existing import to be extended; spec still Draft v1.0 |
| portal-authentication | Portal Sign-In and Role-Based Access | Tasks Generated | P. Pal | 2026-12-07 | Existing code largely reusable |
| skills-master-list | Skills Master List | Tasks Generated | P. Pal | 2026-12-07 | New; first to build |
| job-posting | Job Posting | Tasks Generated | P. Pal | 2026-12-07 | New |
| job-application | Job Discovery and Application | Tasks Generated | P. Pal | 2026-12-07 | New |
| manager-release-decision | Current Manager Decision and Reminder | Tasks Generated | P. Pal | 2026-12-07 | New |
| applicant-review | Applicant Review by the Hiring Manager | Tasks Generated | P. Pal | 2026-12-07 | New |
| interview-scheduling | Interview Scheduling and Selection | Tasks Generated | P. Pal | 2026-12-07 | New |
| transfer-execution | Transfer on the Effective Date | Tasks Generated | P. Pal | 2026-12-07 | New |
| notifications | Notifications | Tasks Generated | P. Pal | 2026-12-07 | New |
| application-tracking | Progress and Status Tracking | Tasks Generated | P. Pal | 2026-12-07 | New |
| data-access-control | Who Sees What | Tasks Generated | P. Pal | 2026-12-07 | Existing logic to be reworked |
| demo-data-reset | Demo Environment Reset | Tasks Generated | P. Pal | 2026-12-07 | Existing tool; table list to change |
| oversight-summary | Oversight Summary for the Heads | Tasks Generated | P. Pal | 2026-12-07 | New |

## Next
1. Build order: skills-master-list, employee-data-import, portal-authentication, data-access-control, job-posting, job-application, manager-release-decision, applicant-review, interview-scheduling, transfer-execution, notifications, application-tracking, oversight-summary, demo-data-reset.
2. Each feature starts with its tests (RED), then the code, one task at a time.

## Daily Execution Log

### 2026-12-07
- **All specs**: BRD rewritten for the internal job mobility design. 14 specs written, one per BRD-001 to BRD-014, then aligned to the blueprint template (API IDs, exceptions table, numbered acceptance criteria).
- **All specs**: plans, tasks and test cases generated; data-model, api-contracts, architecture and project_context rewritten.
- **Decisions**: ADR-0004 added; ADR-0003 marked superseded.
