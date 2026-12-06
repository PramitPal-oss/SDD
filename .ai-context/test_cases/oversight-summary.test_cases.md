# Test Cases: Oversight Summary for the Heads

## Derived From
- `.ai-context/specs/oversight-summary.spec.md`
- `.ai-context/plans/oversight-summary.plan.md`
- `.ai-context/tasks/oversight-summary.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| oversight-summary.UT01 | Unit | AC1 | Sample data | Correct totals | Not written |
| oversight-summary.UT02 | Unit | AC2 | No dates | 90 days | Not written |
| oversight-summary.UT03 | Unit | AC3 | Response scan | No names or IDs | Not written |
| oversight-summary.UT04 | Unit | AC4 | HR caller | 403 | Not written |
| oversight-summary.UT05 | Unit | AC5 | Empty period | Zeros | Not written |
| oversight-summary.UT06 | Unit | AC6 | One transfer | In and out | Not written |
| oversight-summary.UT07 | Unit | AC7 | Bench employees | Counted | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
