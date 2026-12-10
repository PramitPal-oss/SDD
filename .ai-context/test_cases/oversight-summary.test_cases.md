# Test Cases: Oversight Summary for the Heads

## Derived From
- `.ai-context/specs/oversight-summary.spec.md`
- `.ai-context/plans/oversight-summary.plan.md`
- `.ai-context/tasks/oversight-summary.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| oversight-summary.UT01 | Unit | AC1, AC9 | One transfer, one manager reject | Correct totals; reached: 2 applied, 1 at every later step | Automated |
| oversight-summary.UT02 | Unit | AC2 | No dates | 90 days | Automated |
| oversight-summary.UT03 | Unit | AC3 | Response scan | No names or IDs | Automated |
| oversight-summary.UT04 | Unit | AC4 | HR caller | 403 | Automated |
| oversight-summary.UT05 | Unit | AC5 | Empty period | Zeros | Automated |
| oversight-summary.UT06 | Unit | AC6 | One transfer | In and out | Automated |
| oversight-summary.UT07 | Unit | AC7 | One more Bench employee | benchCount + 1 | Automated |
| oversight-summary.UT08 | Unit | AC8 | `from` after `to`, or not a date | 400 | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
