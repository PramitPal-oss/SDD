# Plan: Notifications

## Derived From
.ai-context/specs/notifications.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Service | `notifications/notifications.service.ts` | `notify(event, recipients)` writes rows in the caller’s transaction |
| Mailer | `notifications/mailer.ts` | SMTP via Mailpit; failure recorded, never thrown |
| Routes | `notifications/notifications.routes.ts` | List, count, read, read-all, HR failures |
| Web | `Bell icon and notifications page` |  |

Decisions:
- One catalogue maps each event to its recipients and wording, matching BRD §12.
- Email is sent after commit; a failure sets `email_status = FAILED` and shows in the HR list.
- Message text is built from fields the recipient is allowed to see.

## Data Model
- Table in `apps/api/migrations/001_schema.sql`: `notifications(id, recipient_id, type, title, body, link, read_at, email_status, email_error, created_at)`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- SMS, push, digests, preferences, retries beyond one attempt.

## Sequencing
1. Tests for every UT (RED)
2. Event catalogue
3. Mailer and failure record
4. Read, count, ownership
5. HR failures list
6. Bell icon
