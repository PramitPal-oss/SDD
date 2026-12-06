# Test Cases: Progress and Status Tracking

## Derived From
- `.ai-context/specs/application-tracking.spec.md`
- `.ai-context/plans/application-tracking.plan.md`
- `.ai-context/tasks/application-tracking.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| application-tracking.UT01 | Unit | AC1 | Mine | Own only | Automated |
| application-tracking.UT02 | Unit | AC2 | Team | Reports only | Automated |
| application-tracking.UT03 | Unit | AC3 | Assigned | HR's employees | Automated |
| application-tracking.UT04 | Unit | AC4 | Each status | One current stage | Automated |
| application-tracking.UT05 | Unit | AC5 | Each end reason | Label shown | Automated |
| application-tracking.UT06 | Unit | AC6 | Pending manager | pendingWith correct | Automated |
| application-tracking.UT07 | Unit | AC7 | Rejected | No comment | Automated |
| application-tracking.UT08 | Unit | AC8 | Stranger | 404 | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
