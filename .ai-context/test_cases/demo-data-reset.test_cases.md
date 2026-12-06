# Test Cases: Demo Environment Reset

## Derived From
- `.ai-context/specs/demo-data-reset.spec.md`
- `.ai-context/plans/demo-data-reset.plan.md`
- `.ai-context/tasks/demo-data-reset.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| demo-data-reset.UT01 | Unit | AC1 | Dry run | No change | Automated |
| demo-data-reset.UT02 | Unit | AC2 | `--yes` | Tables empty | Automated |
| demo-data-reset.UT03 | Integration | AC3 | After reset | Skills still present | Automated |
| demo-data-reset.UT04 | Integration | AC4 | After reset | Super Admin exists | Automated |
| demo-data-reset.UT05 | Unit | AC5 | Remote host | Exit 1 | Automated |
| demo-data-reset.UT06 | Unit | AC6 | Forced failure | Rollback | Automated |
| demo-data-reset.UT07 | Unit | AC7 | New records | Numbering restarted | Automated |
| demo-data-reset.UT08 | Integration | AC8 | Import after reset | Succeeds | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
