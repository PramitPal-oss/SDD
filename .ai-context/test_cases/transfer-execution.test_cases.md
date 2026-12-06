# Test Cases: Transfer on the Effective Date

## Derived From
- `.ai-context/specs/transfer-execution.spec.md`
- `.ai-context/plans/transfer-execution.plan.md`
- `.ai-context/tasks/transfer-execution.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| transfer-execution.UT01 | Unit | AC1 | Due today | Fields updated | Not written |
| transfer-execution.UT02 | Unit | AC2 | Future date | Unchanged | Not written |
| transfer-execution.UT03 | Unit | AC3 | Mapping present / absent | Correct HR | Not written |
| transfer-execution.UT04 | Unit | AC4 | No HR at all | Blocked | Not written |
| transfer-execution.UT05 | Unit | AC5 | Last HR of old pair | Blocked | Not written |
| transfer-execution.UT06 | Unit | AC6 | Run twice | Idempotent | Not written |
| transfer-execution.UT07 | Unit | AC7 | Completed | Four notifications | Not written |
| transfer-execution.UT08 | Unit | AC8 | Employee inactive | Cancelled | Not written |
| transfer-execution.UT09 | Unit | AC9 | From Bench | Manager set | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
