# Spec: Current Manager Decision and Reminder

## Spec ID
manager-release-decision

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-006

## Intent
Let an employee's current manager approve (with a release date) or reject an application, and let HR nudge a manager who has not replied.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Only the employee's current manager decides. Bench employees skip this step.
- Approving means "I will release this person on this date".
- The release date may later be moved earlier, never later.
- HR may remind the manager (a bell button) no more than once every 5 days. No escalation.

## API Contract

### manager-release-decision.API01 — GET /api/v1/manager/decisions?scope=pending|history
`scope=pending` (default): applications waiting for the caller. `scope=history`: the caller's past decisions. `{ items:[...], total }`

### manager-release-decision.API02 — POST /api/v1/applications/{id}/manager-decision
Approve: `{ "decision": "APPROVED", "releaseDate": "2027-02-15" }`
Reject: `{ "decision": "REJECTED", "comment": "string (1–500)" }`
Success 200: updated application.

### manager-release-decision.API03 — PATCH /api/v1/applications/{id}/release-date
`{ "releaseDate": "2027-01-31" }` — earlier than the current one only. Success 200.

### manager-release-decision.API04 — POST /api/v1/applications/{id}/reminders
_(HR)_
Success 201: `{ sentAt }`

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Date missing, in the past, or comment empty on rejection | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 403 | Caller is not the current manager (decision) or not the assigned HR (reminder) | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Unknown or not visible | `{ "code": "APPLICATION_NOT_FOUND", "message": "…" }` |
| 409 | Already decided or ended | `{ "code": "NOT_PENDING_MANAGER", "message": "…" }` |
| 422 | New date is not earlier | `{ "code": "RELEASE_DATE_NOT_EARLIER", "message": "…" }` |
| 422 | Employee already selected and transferred | `{ "code": "RELEASE_DATE_LOCKED", "message": "…" }` |
| 429 | Last reminder under 5 days ago | `{ "code": "REMINDER_TOO_SOON", "message": "…" }` |

## Acceptance Criteria
1. manager-release-decision.AC1 — Given a pending application, when the manager approves with a date, then it moves to HR for interviews and the date is saved.
2. manager-release-decision.AC2 — Given a rejection with a comment, then the application ends as "Not released" and the employee may apply to other postings.
3. manager-release-decision.AC3 — Given a manager who is not the employee's current manager, then 403 is returned.
4. manager-release-decision.AC4 — Given an approved date, when moved earlier, then it is saved and employee, hiring manager and HR are notified.
5. manager-release-decision.AC5 — Given a later date than the current one, then 422 is returned.
6. manager-release-decision.AC6 — Given a pending application, when HR sends a reminder, then the manager is notified by email and in app.
7. manager-release-decision.AC7 — Given a reminder sent less than 5 days ago, then REMINDER_TOO_SOON is returned.
8. manager-release-decision.AC8 — Given the employee has other live applications, then approval of one does not affect the others.
9. manager-release-decision.AC9 — Given a release date in the past, then 400 is returned.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| manager-release-decision.UT01 | AC1 | Approve with date | Moves to interview stage |
| manager-release-decision.UT02 | AC2 | Reject with comment | Ended |
| manager-release-decision.UT03 | AC3 | Wrong manager | 403 |
| manager-release-decision.UT04 | AC4 | Earlier date | Saved, three notifications |
| manager-release-decision.UT05 | AC5 | Later date | 422 |
| manager-release-decision.UT06 | AC6 | Reminder | Notification created |
| manager-release-decision.UT07 | AC7 | Second reminder at day 3 | 429 |
| manager-release-decision.UT08 | AC8 | Two applications | Independent |
| manager-release-decision.UT09 | AC9 | Past date | 400 |

## Explicitly Out of Scope
- Escalation to HR or heads, delegated approval, extending the release date.

## Non-Functional Constraints (from constitution.md)
- Decisions are written with an audit entry (who, when, outcome).
