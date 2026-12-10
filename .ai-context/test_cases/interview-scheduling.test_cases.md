# Test Cases: Interview Scheduling and Selection

## Derived From
- `.ai-context/specs/interview-scheduling.spec.md`
- `.ai-context/plans/interview-scheduling.plan.md`
- `.ai-context/tasks/interview-scheduling.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| interview-scheduling.UT01 | Unit | AC1 | Schedule | Notification and email | Automated |
| interview-scheduling.UT02 | Unit | AC2 | Three rounds | Ordered | Automated |
| interview-scheduling.UT03 | Unit | AC3 | FAILED | Rejected | Automated |
| interview-scheduling.UT04 | Unit | AC4 | Re-apply | Blocked | Automated |
| interview-scheduling.UT05 | Unit | AC5 | Release date later than selection | Effective date = release date | Automated |
| interview-scheduling.UT06 | Unit | AC5 | Selection date later | Effective date = selection date | Automated |
| interview-scheduling.UT07 | Unit | AC6 | Correct result | Audit written | Automated |
| interview-scheduling.UT08 | Unit | AC7 | Change after selection | 409 | Automated |
| interview-scheduling.UT09 | Unit | AC8 | Overlap | Warning returned | Automated |
| interview-scheduling.UT10 | Integration | AC9 | Concurrent selections | One 200, one 409 | Automated |
| interview-scheduling.UT11 | Unit | AC10 | Selected | Others ended | Automated |
| interview-scheduling.UT12 | Unit | AC11 | Reschedule | Notification | Automated |
| interview-scheduling.UT13 | Unit | AC12 | Schedule before shortlist | 409 NOT_IN_INTERVIEW_STAGE | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
