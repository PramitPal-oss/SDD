# Test Cases: Who Sees What

## Derived From
- `.ai-context/specs/data-access-control.spec.md`
- `.ai-context/plans/data-access-control.plan.md`
- `.ai-context/tasks/data-access-control.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| data-access-control.UT01 | Unit | AC1 | Has reports | MANAGER | Automated |
| data-access-control.UT02 | Unit | AC2 | In HR mapping | HR | Automated |
| data-access-control.UT03 | Unit | AC3 | Other's application | 404 | Automated |
| data-access-control.UT04 | Unit | AC4 | HR poster | Applicants hidden | Automated |
| data-access-control.UT05 | Unit | AC5 | Head | No individual records | Automated |
| data-access-control.UT06 | Unit | AC6 | HR and manager | Both views | Automated |
| data-access-control.UT07 | Unit | AC7 | Read | Audit row | Automated |
| data-access-control.UT08 | Unit | AC8 | Bench | benched true | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
