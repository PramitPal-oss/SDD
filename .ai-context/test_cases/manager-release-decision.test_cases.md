# Test Cases: Current Manager Decision and Reminder

## Derived From
- `.ai-context/specs/manager-release-decision.spec.md`
- `.ai-context/plans/manager-release-decision.plan.md`
- `.ai-context/tasks/manager-release-decision.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| manager-release-decision.UT01 | Unit | AC1 | Approve with date | Moves to interview stage | Automated |
| manager-release-decision.UT02 | Unit | AC2 | Reject with comment | Ended | Automated |
| manager-release-decision.UT03 | Unit | AC3 | Wrong manager | 403 | Automated |
| manager-release-decision.UT04 | Unit | AC4 | Earlier date | Saved, three notifications | Automated |
| manager-release-decision.UT05 | Unit | AC5 | Later date | 422 | Automated |
| manager-release-decision.UT06 | Unit | AC6 | Reminder | Notification created | Automated |
| manager-release-decision.UT07 | Unit | AC7 | Second reminder at day 3 | 429 | Automated |
| manager-release-decision.UT08 | Unit | AC8 | Two applications | Independent | Automated |
| manager-release-decision.UT09 | Unit | AC9 | Past date | 400 | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
