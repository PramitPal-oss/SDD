# Test Cases: Job Posting

## Derived From
- `.ai-context/specs/job-posting.spec.md`
- `.ai-context/plans/job-posting.plan.md`
- `.ai-context/tasks/job-posting.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| job-posting.UT01 | Unit | AC1 | Valid draft | 201 DRAFT | Automated |
| job-posting.UT02 | Unit | AC2 | Publish | OPEN | Automated |
| job-posting.UT03 | Unit | AC3 | Edit open posting | 409 | Automated |
| job-posting.UT04 | Unit | AC4 | Withdraw | Applications ended | Automated |
| job-posting.UT05 | Unit | AC5 | Past closing date | CLOSED, pending applications ended | Automated |
| job-posting.UT06 | Unit | AC6 | Last opening filled | CLOSED, others ended | Automated |
| job-posting.UT07 | Unit | AC7 | Owner made inactive | needsReassignment true | Automated |
| job-posting.UT08 | Unit | AC8 | Unknown skill | 422 | Automated |
| job-posting.UT09 | Unit | AC9 | No must-have | 400 | Automated |
| job-posting.UT10 | Unit | AC10 | Plain employee | 403 | Automated |
| job-posting.UT11 | Unit | AC11 | Manager posts for another department; `/me` lists allowed departments | 403 `NOT_ALLOWED_TO_POST`; manager gets own, HR gets served | Automated |
| job-posting.UT12 | Unit | AC12 | Draft without title; change role | Title = role name | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
