# Spec: Progress and Status Tracking

## Spec ID
application-tracking

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-011

## Intent
Show employee, manager and HR where an application stands, in six plain stages, and who it is waiting on.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Stages: Applied → Current manager → Interviews → Selected → Transferred. Ended applications show the reason instead.
- Views: `mine` (employee), `team` (current manager's reports), `assigned` (HR's employees).

## API Contract

### application-tracking.API01 — GET /api/v1/applications?view=mine|team|assigned&status=&limit=&offset=
_{ items:[...], total }_

### application-tracking.API02 — GET /api/v1/applications/{id}
```json
{ "applicationId":"APP-000001", "posting":{...}, "matchPercent":82, "status":"IN_INTERVIEWS",
  "statusLabel":"Released by the current manager",
  "stages":[{ "name":"Applied","state":"DONE" },{ "name":"Manager review","state":"DONE" },
            { "name":"Shortlist","state":"DONE" }, { "name":"Interviews","state":"CURRENT" },{ "name":"Selected","state":"PENDING" },{ "name":"Transferred","state":"PENDING" }],
  "pendingWith":{ "role":"HR", "name":"Nikhil Rao" }, "ended":false,
  "releaseDate":"2027-02-15", "effectiveDate":null, "interviewRounds":[...] }
```
Stage states: DONE, CURRENT, PENDING, SKIPPED (Bench has no manager step), ENDED. `pendingWith.role` is `CURRENT_MANAGER` (APPLIED), `HIRING_MANAGER` (MANAGER_APPROVED, awaiting shortlist) or `HR` (SHORTLISTED, IN_INTERVIEWS). The hiring manager's decline reason (`shortlistReason`) follows the same rule as the manager's comment: hiring manager and HR only.
The manager's rejection comment (`managerComment`) is returned only to the current manager and the employee's HR, never to the employee.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | `view` not allowed for the caller's role | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Unknown or not visible | `{ "code": "APPLICATION_NOT_FOUND", "message": "…" }` |

## Acceptance Criteria
1. application-tracking.AC1 — Given an employee, then `view=mine` lists only their applications.
2. application-tracking.AC2 — Given a manager, then `view=team` lists applications of their direct reports.
3. application-tracking.AC3 — Given HR, then `view=assigned` lists applications of employees assigned to them.
4. application-tracking.AC4 — Given an application, then exactly one stage is CURRENT unless it has ended.
5. application-tracking.AC5 — Given an ended application, then the reason is shown (Rejected, Not released, Withdrawn, Position filled, Posting withdrawn, Selected elsewhere, Employee left).
6. application-tracking.AC6 — Given a waiting application, then `pendingWith` names the role holding it.
7. application-tracking.AC7 — Given a rejection by the current manager, then the comment is not exposed to the employee or HR.
8. application-tracking.AC8 — Given an unrelated user, then 404 is returned.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| application-tracking.UT01 | AC1 | Mine | Own only |
| application-tracking.UT02 | AC2 | Team | Reports only |
| application-tracking.UT03 | AC3 | Assigned | HR's employees |
| application-tracking.UT04 | AC4 | Each status | One current stage |
| application-tracking.UT05 | AC5 | Each end reason | Label shown |
| application-tracking.UT06 | AC6 | Pending manager | pendingWith correct |
| application-tracking.UT07 | AC7 | Rejected | No comment |
| application-tracking.UT08 | AC8 | Stranger | 404 |

## Explicitly Out of Scope
- Payroll, IT, facilities steps; downloads; analytics.

## Non-Functional Constraints (from constitution.md)
- Paginated, default 20.
