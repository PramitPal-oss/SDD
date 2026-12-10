# Spec: Notifications

## Spec ID
notifications

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-010

## Intent
Tell each person what they need to know, in the portal (bell icon) and by email.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Events and recipients are listed in BRD §12 (apply, manager decision, release date earlier, reminder, shortlisted / not shortlisted by the hiring manager, interview scheduled / changed, result, selection, transfer complete, posting withdrawn or closed, and similar).
- Email goes through SMTP (Mailpit for the demo). A failed email is recorded and visible to HR; it never blocks the business action.
- Content contains only what the recipient may see: no rejection comment or decline reason, no other employee's data.

## API Contract

### notifications.API01 — GET /api/v1/notifications?unread=&limit=&offset=
_{ items:[{ id, type, title, body, link, read, createdAt }], total }_

### notifications.API02 — GET /api/v1/notifications/unread-count
_{ count }_

### notifications.API03 — POST /api/v1/notifications/{id}/read
_204_

### notifications.API04 — POST /api/v1/notifications/read-all
_204_

### notifications.API05 — GET /api/v1/hr/notification-failures
_{ items:[{ id, recipient, type, error, createdAt }], total }_

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Failures list requested by a non-HR | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Not the caller's | `{ "code": "NOTIFICATION_NOT_FOUND", "message": "…" }` |

## Acceptance Criteria
1. notifications.AC1 — Given any event in BRD §12, then each listed recipient gets an in-app notification.
2. notifications.AC2 — Given the same event, then an email is sent through SMTP.
3. notifications.AC3 — Given the mail server is down, then the action still succeeds and the failure is recorded.
4. notifications.AC4 — Given a notification, when marked read, then the unread count drops.
5. notifications.AC5 — Given a rejection or a decline at shortlist, then the employee's message does not contain the manager's comment or the hiring manager's reason.
6. notifications.AC6 — Given a user, then they see only their own notifications.
7. notifications.AC7 — Given a manager reminder, then it reaches the manager only.
8. notifications.AC8 — Given HR, then the failures list shows failed emails for their employees.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| notifications.UT01 | AC1 | Each event | Right recipients |
| notifications.UT02 | AC2 | Event | Email sent |
| notifications.UT03 | AC3 | SMTP error | Business action OK, failure row |
| notifications.UT04 | AC4 | Mark read | Count decrements |
| notifications.UT05 | AC5 | Rejection | No comment text |
| notifications.UT06 | AC6 | Other user's id | 404 |
| notifications.UT07 | AC7 | Reminder | One recipient |
| notifications.UT08 | AC8 | HR list | Only own employees |

## Explicitly Out of Scope
- SMS, push, digests, preferences, retries beyond one attempt.

## Non-Functional Constraints (from constitution.md)
- Notification is written in the same transaction as the event. Email is sent afterwards.
