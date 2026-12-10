# Spec: Interview Scheduling and Selection

## Spec ID
interview-scheduling

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-008

## Intent
Let the employee's assigned HR schedule any number of interview rounds, record each result, and mark the employee as selected.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Rounds are dynamic: one, two or more.
- The employee's Assigned HR schedules. A calendar email goes to the employee and the interviewer.
- Results: PASSED, FAILED, NO_SHOW. A FAILED or NO_SHOW result ends the application as Rejected, and the employee cannot apply to that posting again.
- Selection is final. When several people are selected for the last opening, the first selection wins.

## API Contract

### interview-scheduling.API01 — GET /api/v1/hr/interviews?status=
HR worklist: applications the hiring manager has shortlisted (SHORTLISTED), in interviews (IN_INTERVIEWS) or selected. Released applicants still awaiting the hiring manager's shortlist are not on it.

### interview-scheduling.API02 — POST /api/v1/applications/{id}/interview-rounds
`{ "name":"Technical", "scheduledAt":"2027-01-20T10:00:00Z", "mode":"ONLINE|IN_PERSON", "venueOrLink":"string?", "interviewers":["Ravi","Sana"], "notes":"string?" }` — 201: the round plus `warnings:[{code:"INTERVIEW_OVERLAP",message}]` when it overlaps another interview (a warning, never a block)

### interview-scheduling.API03 — PATCH /api/v1/applications/{id}/interview-rounds/{roundId}
Reschedule (`name`, `scheduledAt`, `mode`, `venueOrLink`, `interviewers`, `notes`) or cancel `{ "cancelled": true }` — 200

### interview-scheduling.API04 — POST /api/v1/applications/{id}/interview-rounds/{roundId}/result
`{ "result":"PASSED|FAILED|NO_SHOW", "feedback":"string?" }` — 200. May be corrected until the employee is selected; the change is audited.

### interview-scheduling.API05 — POST /api/v1/applications/{id}/selection
Success 200: `{ status:"SELECTED", effectiveDate }`

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Time in the past or bad shape | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 403 | Caller is not the Assigned HR | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Unknown or not visible | `{ "code": "APPLICATION_NOT_FOUND", "message": "…" }` |
| 409 | Not shortlisted yet, or already ended | `{ "code": "NOT_IN_INTERVIEW_STAGE", "message": "…" }` |
| 409 | Result change after selection | `{ "code": "ALREADY_SELECTED", "message": "…" }` |
| 409 | Selecting with no passed round or a pending round | `{ "code": "NO_PASSED_ROUND", "message": "…" }` |
| 409 | All openings already filled | `{ "code": "POSITION_FILLED", "message": "…" }` |

## Acceptance Criteria
1. interview-scheduling.AC1 — Given a shortlisted application, when HR schedules a round, then the employee gets an in-app notification and an email.
2. interview-scheduling.AC2 — Given any number of rounds, then each is recorded in order.
3. interview-scheduling.AC3 — Given a FAILED or NO_SHOW result, then the application ends as Rejected and the employee is notified.
4. interview-scheduling.AC4 — Given a rejected application, then the employee cannot apply to that posting again and it no longer appears for them.
5. interview-scheduling.AC5 — Given all rounds passed, when HR selects the employee, then the status is SELECTED and the effective date is set to the later of the release date and the selection date.
6. interview-scheduling.AC6 — Given a result entered wrongly, then HR may correct it until selection, with an audit entry.
7. interview-scheduling.AC7 — Given a selection, then a result can no longer be changed.
8. interview-scheduling.AC8 — Given the employee has another interview at the same time, then HR is warned and may continue; the hiring manager is not told.
9. interview-scheduling.AC9 — Given two selections racing for the last opening, then exactly one succeeds and the other gets POSITION_FILLED.
10. interview-scheduling.AC10 — Given the employee is selected, then their other live applications end as "Selected elsewhere".
11. interview-scheduling.AC11 — Given a reschedule or cancel, then the employee is notified.
12. interview-scheduling.AC12 — Given a released application the hiring manager has not shortlisted, then scheduling a round is refused with 409 `NOT_IN_INTERVIEW_STAGE` (BR-007.9).

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| interview-scheduling.UT01 | AC1 | Schedule | Notification and email |
| interview-scheduling.UT02 | AC2 | Three rounds | Ordered |
| interview-scheduling.UT03 | AC3 | FAILED | Rejected |
| interview-scheduling.UT04 | AC4 | Re-apply | Blocked |
| interview-scheduling.UT05 | AC5 | Release date later than selection | Effective date = release date |
| interview-scheduling.UT06 | AC5 | Selection date later | Effective date = selection date |
| interview-scheduling.UT07 | AC6 | Correct result | Audit written |
| interview-scheduling.UT08 | AC7 | Change after selection | 409 |
| interview-scheduling.UT09 | AC8 | Overlap | Warning returned |
| interview-scheduling.UT10 | AC9 | Concurrent selections | One 200, one 409 |
| interview-scheduling.UT11 | AC10 | Selected | Others ended |
| interview-scheduling.UT12 | AC11 | Reschedule | Notification |
| interview-scheduling.UT13 | AC12 | Schedule before shortlist | 409 NOT_IN_INTERVIEW_STAGE |

## Explicitly Out of Scope
- Calendar integration, panel members, scoring sheets, offer letters, accept/decline by the employee.

## Non-Functional Constraints (from constitution.md)
- Selection runs in one transaction with a row lock on the posting.
