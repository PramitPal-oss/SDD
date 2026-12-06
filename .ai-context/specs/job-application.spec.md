# Spec: Job Discovery and Application

## Spec ID
job-application

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-005

## Intent
Show an employee the openings they could apply for, ranked by how well their skills match, and let them apply.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Match percentage = 70% must-have skills matched + 30% good-to-have skills matched, rounded to a whole number. Experience is shown as a met / not met flag, not part of the percentage.
- The match is frozen when the employee applies.
- Employees who are serving notice or inactive cannot apply.
- Application ID format `APP-000001`.

## API Contract

### job-application.API01 — GET /api/v1/job-openings?limit=&offset=
Open postings only, highest match first. Excludes postings the employee was rejected from, withdrew from, or that match their current department and location.
Success 200: `{ items:[{ id, title, department, location, matchPercent, experienceMet, closingDate }], total }`

### job-application.API02 — GET /api/v1/job-openings/{id}
Detail with matched and missing skills.

### job-application.API03 — POST /api/v1/job-openings/{id}/applications
Request: `{}` · Success 201: `{ applicationId, status:"APPLIED", matchPercent, experienceMet, bench }` — a Bench employee gets `status:"MANAGER_APPROVED"` (no manager step) and `bench:true`

### job-application.API04 — POST /api/v1/applications/{id}/withdrawal
Success 200: `{ status:"WITHDRAWN" }`

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Serving notice or inactive | `{ "code": "NOT_ELIGIBLE", "message": "…" }` |
| 404 | Unknown or not the caller's | `{ "code": "POSTING_NOT_FOUND / APPLICATION_NOT_FOUND", "message": "…" }` |
| 409 | Closed, withdrawn or draft | `{ "code": "POSTING_NOT_OPEN", "message": "…" }` |
| 409 | A live application exists | `{ "code": "ALREADY_APPLIED", "message": "…" }` |
| 409 | Already ended or selected | `{ "code": "APPLICATION_NOT_WITHDRAWABLE", "message": "…" }` |
| 422 | Posting matches own department and location | `{ "code": "SAME_ASSIGNMENT", "message": "…" }` |

## Acceptance Criteria
1. job-application.AC1 — Given an employee, when the openings are listed, then they are ordered by match percentage, highest first.
2. job-application.AC2 — Given 2 of 3 must-have and 1 of 2 good-to-have skills, then the match is 67×0.7 + 50×0.3 = 62%.
3. job-application.AC3 — Given an open posting, when the employee applies, then an application is created waiting for the current manager.
4. job-application.AC4 — Given a posting the employee was rejected from, then it does not appear and cannot be applied to.
5. job-application.AC5 — Given an employee serving notice, then apply is refused.
6. job-application.AC6 — Given a Bench employee, when applying, then the manager step is skipped and the application goes straight to HR.
7. job-application.AC7 — Given a live application, when applying again, then ALREADY_APPLIED is returned.
8. job-application.AC8 — Given the employee withdraws, then the application ends and the posting returns to their list.
9. job-application.AC9 — Given later skill changes, then the frozen match on an existing application does not change.
10. job-application.AC10 — Given a posting for the employee's own department and location, then it is not shown.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| job-application.UT01 | AC1 | Three postings | Sorted by match |
| job-application.UT02 | AC2 | Example above | 62 |
| job-application.UT03 | AC3 | Apply | APPLIED |
| job-application.UT04 | AC4 | After rejection | Not listed, apply 409 |
| job-application.UT05 | AC5 | Serving notice | 403 |
| job-application.UT06 | AC6 | Bench employee | Status MANAGER_APPROVED, waiting for HR |
| job-application.UT07 | AC7 | Second apply | 409 |
| job-application.UT08 | AC8 | Withdraw | WITHDRAWN, reappears |
| job-application.UT09 | AC9 | Skill added after applying | Match unchanged |
| job-application.UT10 | AC10 | Same department and location | Hidden |

## Explicitly Out of Scope
- Saved searches, job alerts, applying for others, cover letters or attachments.

## Non-Functional Constraints (from constitution.md)
- Match is computed on the server. List responds within 1 second for 500 employees.
