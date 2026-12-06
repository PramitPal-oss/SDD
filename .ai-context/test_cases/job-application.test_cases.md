# Test Cases: Job Discovery and Application

## Derived From
- `.ai-context/specs/job-application.spec.md`
- `.ai-context/plans/job-application.plan.md`
- `.ai-context/tasks/job-application.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| job-application.UT01 | Unit | AC1 | Three postings | Sorted by match | Not written |
| job-application.UT02 | Unit | AC2 | Example above | 62 | Not written |
| job-application.UT03 | Unit | AC3 | Apply | PENDING_MANAGER | Not written |
| job-application.UT04 | Unit | AC4 | After rejection | Not listed, apply 409 | Not written |
| job-application.UT05 | Unit | AC5 | Serving notice | 403 | Not written |
| job-application.UT06 | Unit | AC6 | Bench employee | Status goes to HR | Not written |
| job-application.UT07 | Unit | AC7 | Second apply | 409 | Not written |
| job-application.UT08 | Unit | AC8 | Withdraw | WITHDRAWN, reappears | Not written |
| job-application.UT09 | Unit | AC9 | Skill added after applying | Match unchanged | Not written |
| job-application.UT10 | Unit | AC10 | Same department and location | Hidden | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
