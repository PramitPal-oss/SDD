# Test Cases: Demo Environment Reset

## Derived From
- `.ai-context/specs/demo-data-reset.spec.md`
- `.ai-context/plans/demo-data-reset.plan.md`
- `.ai-context/tasks/demo-data-reset.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| demo-data-reset.UT01 | Unit | AC1 | Dry run | No change | Not written |
| demo-data-reset.UT02 | Unit | AC2 | `--yes` | Tables empty | Not written |
| demo-data-reset.UT03 | Integration | AC3 | After reset | Skills still present | Not written |
| demo-data-reset.UT04 | Integration | AC4 | After reset | Super Admin exists | Not written |
| demo-data-reset.UT05 | Unit | AC5 | Remote host | Exit 1 | Not written |
| demo-data-reset.UT06 | Unit | AC6 | Forced failure | Rollback | Not written |
| demo-data-reset.UT07 | Unit | AC7 | New records | Numbering restarted | Not written |
| demo-data-reset.UT08 | Integration | AC8 | Import after reset | Succeeds | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
