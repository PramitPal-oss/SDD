# Test Cases: Applicant Review by the Hiring Manager

## Derived From
- `.ai-context/specs/applicant-review.spec.md`
- `.ai-context/plans/applicant-review.plan.md`
- `.ai-context/tasks/applicant-review.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| applicant-review.UT01 | Unit | AC1 | Three released | Ordered | Automated |
| applicant-review.UT02 | Unit | AC2 | One pending | Counted only | Automated |
| applicant-review.UT03 | Unit | AC3 | One rejected | Absent | Automated |
| applicant-review.UT04 | Unit | AC4 | Bench | Listed | Automated |
| applicant-review.UT05 | Unit | AC5 | Other manager, HR poster | 404 | Automated |
| applicant-review.UT06 | Unit | AC6 | Tie | Earlier first | Automated |
| applicant-review.UT07 | Unit | AC7 | Detail | No comment field | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
