# Test Cases: Interview Scheduling and Selection

## Derived From
- `.ai-context/specs/interview-scheduling.spec.md`
- `.ai-context/plans/interview-scheduling.plan.md`
- `.ai-context/tasks/interview-scheduling.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| interview-scheduling.UT01 | Unit | AC1 | Schedule | Notification and email | Not written |
| interview-scheduling.UT02 | Unit | AC2 | Three rounds | Ordered | Not written |
| interview-scheduling.UT03 | Unit | AC3 | FAILED | Rejected | Not written |
| interview-scheduling.UT04 | Unit | AC4 | Re-apply | Blocked | Not written |
| interview-scheduling.UT05 | Unit | AC5 | Release date later than selection | Effective date = release date | Not written |
| interview-scheduling.UT06 | Unit | AC5 | Selection date later | Effective date = selection date | Not written |
| interview-scheduling.UT07 | Unit | AC6 | Correct result | Audit written | Not written |
| interview-scheduling.UT08 | Unit | AC7 | Change after selection | 409 | Not written |
| interview-scheduling.UT09 | Unit | AC8 | Overlap | Warning returned | Not written |
| interview-scheduling.UT10 | Integration | AC9 | Concurrent selections | One 200, one 409 | Not written |
| interview-scheduling.UT11 | Unit | AC10 | Selected | Others ended | Not written |
| interview-scheduling.UT12 | Unit | AC11 | Reschedule | Notification | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
