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
| applicant-review.UT08 | Unit | AC8 | Shortlist a released applicant | SHORTLISTED; employee and HR notified | Automated |
| applicant-review.UT09 | Unit | AC9 | Decline with reason | NOT_SHORTLISTED; employee sees no reason; HR sees reason | Automated |
| applicant-review.UT10 | Unit | AC10 | Decline without reason | 400 | Automated |
| applicant-review.UT11 | Unit | AC11 | HR or current manager tries to decide | 403 or 404 | Automated |
| applicant-review.UT12 | Unit | AC12 | Decide on APPLIED, or twice | 404, then 409 NOT_AWAITING_SHORTLIST | Automated |
| applicant-review.UT13 | Unit | AC13 | Re-apply after decline | 409 PREVIOUSLY_REJECTED | Automated |
| applicant-review.UT14 | Unit | AC14 | 4 released: 1 declined, 3 shortlisted → 1 not selected, 1 selected (fills the post), 1 closed | shortlisted 3 = 0 + 1 + 1 + 1 | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
