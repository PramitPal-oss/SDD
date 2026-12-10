# Plan: Portal Sign-In and Role-Based Access

## Derived From
.ai-context/specs/portal-authentication.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Routes | `routes/auth.routes.ts` | accounts, session create, read, delete |
| Service | `portal-session.service.ts` | Create and validate sessions |
| Gate | `middleware/require-session.ts` | 401 when no valid session; reads setting `PORTAL_SESSION_AUTH_ENABLED` |
| Web | `apps/web sign-in page` | Account picker; shows capabilities after sign-in |

Decisions:
- Kept from ADR-0001: cookie session for the demo, gated by a setting.
- Capabilities are computed per request from the data, see data-access-control.

## Data Model
- Table in `apps/api/migrations/001_schema.sql`: `sessions` (SHA-256 hash of the token, employee, expiry, revoked time). The cookie holds the raw token; it is never stored.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Passwords, single sign-on, multi-factor, account recovery.

## Sequencing
1. Tests for every UT (RED)
2. Session create, read, delete
3. Active-status checks
4. Setting gate and 401 guard
5. Sign-in page
