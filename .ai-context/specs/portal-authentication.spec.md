# Spec: Portal Sign-In and Role-Based Access

## Spec ID
portal-authentication

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-002

## Intent
Let a person sign in as one of the portal accounts and receive the capabilities their role allows.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Demo sign-in: the person picks an account from a list (no password). Sessions use a cookie.
- Sign-in is gated by the setting `PORTAL_SESSION_AUTH_ENABLED`.
- Capabilities (manager, HR, head, super administrator) are derived as defined in [data-access-control](data-access-control.spec.md).

## API Contract

### portal-authentication.API01 — GET /api/v1/auth/accounts
Lists accounts that may sign in: `{ items:[{ userId, displayName, employeeCode, department, roles }], total }`. Searchable with `?q=` by name or employee code.

### portal-authentication.API02 — POST /api/v1/auth/session
Request: `{ "userId": "string" }`
**Success — 201:** `{ "userId", "employeeCode", "displayName", "capabilities":[...] }` and sets the session cookie.

### portal-authentication.API03 — GET /api/v1/auth/session
Returns the current session (same shape), or 401.

### portal-authentication.API04 — DELETE /api/v1/auth/session
Signs out. 204.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | `userId` missing | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 401 | No or expired session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | The employee is inactive | `{ "code": "ACCOUNT_NOT_ACTIVE", "message": "…" }` |
| 404 | Unknown `userId` | `{ "code": "ACCOUNT_NOT_FOUND", "message": "…" }` |
| 503 | Sign-in switched off by setting | `{ "code": "AUTH_DISABLED", "message": "…" }` |

## Acceptance Criteria
1. portal-authentication.AC1 — Given a known active account, when selected, then a session is created and capabilities returned.
2. portal-authentication.AC2 — Given no session, when any protected endpoint is called, then 401 is returned.
3. portal-authentication.AC3 — Given an inactive employee, then sign-in is refused.
4. portal-authentication.AC4 — Given sign-out, then the cookie is cleared and the session is no longer valid.
5. portal-authentication.AC5 — Given an employee who is serving notice, then sign-in is allowed.
6. portal-authentication.AC6 — Given the setting is off, then sign-in returns 503.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| portal-authentication.UT01 | AC1 | Valid account | 201, cookie set |
| portal-authentication.UT02 | AC2 | No cookie | 401 |
| portal-authentication.UT03 | AC3 | Inactive account | 403 |
| portal-authentication.UT04 | AC4 | After DELETE | GET session is 401 |
| portal-authentication.UT05 | AC5 | Serving notice | 201 |
| portal-authentication.UT06 | AC6 | Setting off | 503 |

## Explicitly Out of Scope
- Passwords, single sign-on, multi-factor, account recovery.

## Non-Functional Constraints (from constitution.md)
- Cookie is HttpOnly and SameSite=Lax. Session lifetime 8 hours.
- Constitution security rules apply.
