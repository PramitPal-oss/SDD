# Spec: Transfer on the Effective Date

## Spec ID
transfer-execution

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-009

## Intent
When the effective date arrives, move the selected employee to the new department, location, role and manager.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Effective date = later of the release date and the selection date (set by [interview-scheduling](interview-scheduling.spec.md)).
- Payroll, IT and facilities steps are not part of the portal.
- The employee's other direct reports are not moved. The source system is the authority for those.
- New Assigned HR comes from the department-and-location HR mapping; if none, the HR Vice President.

## API Contract

### transfer-execution.API01 — POST /api/v1/admin/transfers/process-due
Roles: SUPER_ADMIN (demo trigger; the same job also runs daily).
Request: `{ "asOf": "2027-02-15" }` (optional, demo only). 
Success 200: `{ "processed": 3, "blocked": 1, "cancelled": 0, "alreadyDone": 0 }` (`cancelled`: the employee left before the date)``

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Not SUPER_ADMIN | `{ "code": "FORBIDDEN", "message": "…" }` |

Blocked transfers are not errors; each is recorded with a reason: `NO_HR_FOR_DESTINATION`, `HR_COVERAGE_BREACH`.

## Acceptance Criteria
1. transfer-execution.AC1 — Given a selected employee whose effective date has arrived, then department, location, role and reporting manager (the hiring manager) are updated.
2. transfer-execution.AC2 — Given the effective date is in the future, then nothing changes.
3. transfer-execution.AC3 — Given an HR mapping for the new department and location, then Assigned HR is set from it; otherwise to the HR Vice President.
4. transfer-execution.AC4 — Given neither exists, then the transfer is blocked and HR is notified.
5. transfer-execution.AC5 — Given the move would leave the old department and location with no HR, then it is blocked and HR is notified.
6. transfer-execution.AC6 — Given a run twice on the same day, then the second changes nothing.
7. transfer-execution.AC7 — Given a completed transfer, then employee, old manager, new manager and HR are notified and the application shows Transferred.
8. transfer-execution.AC8 — Given an employee who left before the date, then the transfer is cancelled.
9. transfer-execution.AC9 — Given a Bench employee, then the transfer sets the manager for the first time.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| transfer-execution.UT01 | AC1 | Due today | Fields updated |
| transfer-execution.UT02 | AC2 | Future date | Unchanged |
| transfer-execution.UT03 | AC3 | Mapping present / absent | Correct HR |
| transfer-execution.UT04 | AC4 | No HR at all | Blocked |
| transfer-execution.UT05 | AC5 | Last HR of old pair | Blocked |
| transfer-execution.UT06 | AC6 | Run twice | Idempotent |
| transfer-execution.UT07 | AC7 | Completed | Four notifications |
| transfer-execution.UT08 | AC8 | Employee inactive | Cancelled |
| transfer-execution.UT09 | AC9 | From Bench | Manager set |

## Explicitly Out of Scope
- Payroll, IT, facilities, reassigning other direct reports, undoing a transfer.

## Non-Functional Constraints (from constitution.md)
- Each transfer is atomic. One failure does not stop the others.
