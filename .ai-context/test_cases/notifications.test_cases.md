# Test Cases: Notifications

## Derived From
- `.ai-context/specs/notifications.spec.md`
- `.ai-context/plans/notifications.plan.md`
- `.ai-context/tasks/notifications.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| notifications.UT01 | Unit | AC1 | Each event | Right recipients | Automated |
| notifications.UT02 | Unit | AC2 | Event | Email sent | Automated |
| notifications.UT03 | Unit | AC3 | SMTP error | Business action OK, failure row | Automated |
| notifications.UT04 | Unit | AC4 | Mark read | Count decrements | Automated |
| notifications.UT05 | Unit | AC5 | Rejection | No comment text | Automated |
| notifications.UT06 | Unit | AC6 | Other user's id | 404 | Automated |
| notifications.UT07 | Unit | AC7 | Reminder | One recipient | Automated |
| notifications.UT08 | Unit | AC8 | HR list | Only own employees | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
