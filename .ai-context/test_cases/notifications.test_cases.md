# Test Cases: Notifications

## Derived From
- `.ai-context/specs/notifications.spec.md`
- `.ai-context/plans/notifications.plan.md`
- `.ai-context/tasks/notifications.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| notifications.UT01 | Unit | AC1 | Each event | Right recipients | Not written |
| notifications.UT02 | Unit | AC2 | Event | Email sent | Not written |
| notifications.UT03 | Unit | AC3 | SMTP error | Business action OK, failure row | Not written |
| notifications.UT04 | Unit | AC4 | Mark read | Count decrements | Not written |
| notifications.UT05 | Unit | AC5 | Rejection | No comment text | Not written |
| notifications.UT06 | Unit | AC6 | Other user's id | 404 | Not written |
| notifications.UT07 | Unit | AC7 | Reminder | One recipient | Not written |
| notifications.UT08 | Unit | AC8 | HR list | Only own employees | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
