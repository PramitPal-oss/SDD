# Test Cases: Job Posting

## Derived From
- `.ai-context/specs/job-posting.spec.md`
- `.ai-context/plans/job-posting.plan.md`
- `.ai-context/tasks/job-posting.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| job-posting.UT01 | Unit | AC1 | Valid draft | 201 DRAFT | Not written |
| job-posting.UT02 | Unit | AC2 | Publish | OPEN | Not written |
| job-posting.UT03 | Unit | AC3 | Edit open posting | 409 | Not written |
| job-posting.UT04 | Unit | AC4 | Withdraw | Applications ended | Not written |
| job-posting.UT05 | Unit | AC5 | Past closing date | CLOSED, pending applications ended | Not written |
| job-posting.UT06 | Unit | AC6 | Last opening filled | CLOSED, others ended | Not written |
| job-posting.UT07 | Unit | AC7 | Owner made inactive | needsReassignment true | Not written |
| job-posting.UT08 | Unit | AC8 | Unknown skill | 422 | Not written |
| job-posting.UT09 | Unit | AC9 | No must-have | 400 | Not written |
| job-posting.UT10 | Unit | AC10 | Plain employee | 403 | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
