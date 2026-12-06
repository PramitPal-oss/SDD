# Spec: Portal Authentication and Role-Based Access

## Spec ID

`portal-authentication`

## Status

Approved v1.0 — 2026-09-17

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/portal-authentication.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*.

## Linked BRD

`.ai-context/BRD.md#BRD-002`

Business requirements: BR-019, BR-023, BR-024, BR-025, BR-026, BR-027, BR-028.

Business rules: BUS-RULE-018, BUS-RULE-022, BUS-RULE-023, BUS-RULE-024, BUS-RULE-025, BUS-RULE-026.

Architecture decision: `.ai-context/decisions/ADR-0001-portal-session-authentication.md`.

---

## Intent

Provide the sign-in stage of the Internal Transfer journey (BRD §7 Stage 0) so that a user is identified before reaching any Internal Transfer or employee-administration functionality, acts under the organisational roles recorded against them, and can sign out.

The capability establishes the authenticated user context that every other feature in this project already consumes. It does not change any existing workflow, ownership or authorisation rule; it supplies the identity those rules are evaluated against.

This is not an employee-registration, credential-management or identity-provisioning capability.

---

## Context

### Business Context

BRD AS-001 assumes Employee, Manager, HR and Super Administrator users already exist in the organisation and hold valid organisational identities. BRD §15 keeps account creation, password journeys and enterprise identity lifecycle management out of scope.

What the journey nevertheless requires is the ability to establish *which* existing portal user is acting, because:

- BUS-RULE-019 restricts an employee to their own transfer requests;
- BUS-RULE-020 restricts a manager to requests assigned to them;
- BUS-RULE-021 defines which requests HR may action;
- BUS-RULE-025 restricts employee data import to the Super Administrator.

None of these can be demonstrated or tested without a per-user identity.

### Authentication Model

Per ADR-0001, this feature performs **identity selection against existing employee master data**, not credential verification.

A user selects which existing portal user they are signing in as. The system establishes a server-side session for that user and derives permissions from the roles recorded against them in the database.

The mechanism is served only when `PORTAL_SESSION_AUTH_ENABLED=true`. When the hosting One-Point Employee Portal provides its authentication adapter, the mechanism is disabled and the adapter remains the sole source of identity. The interface states plainly that no credential check is performed.

### Builds On

- `.ai-context/constitution.md`
- `.ai-context/architecture.md`
- `.ai-context/BRD.md`
- `.ai-context/decisions/ADR-0001-portal-session-authentication.md`
- `.ai-context/specs/employee-data-import.spec.md` — supplies the employee master data that sign-in resolves against.

### Enables

- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/specs/transfer-completion-notification.spec.md`
- `.ai-context/specs/transfer-downstream-orchestration.spec.md`

---

# Functional Requirements

## Sign-In

The system shall present a sign-in screen to any user who is not signed in.

The sign-in screen shall list the portal users available for selection, showing for each the person's name and their organisational role.

The system shall establish a session only for a portal user that exists in employee master data and holds at least one organisational role.

The system shall not allow a signing-in user to choose, supply or influence the roles or permissions the session receives.

## Session

A session shall carry:

- the portal user identifier;
- the employee record the portal user resolves to;
- the organisational roles recorded against that employee;
- the permissions derived from those roles.

A session shall have an absolute expiry. An expired session shall grant no access.

The session token shall be transported in an `HttpOnly` cookie and shall never be readable by client-side script or returned in a response body.

## Roles and Permissions

The following organisational roles are recognised:

| Role | Description |
|---|---|
| `EMPLOYEE` | Raises and tracks their own Internal Transfer Requests |
| `MANAGER` | Confirms Internal Transfer Requests assigned to them |
| `HR` | Validates and approves Internal Transfer Requests awaiting HR action |
| `SUPER_ADMIN` | Administers employee master data |

Permissions are derived from roles and are not configurable per environment:

| Role | Permissions |
|---|---|
| `EMPLOYEE` | `transfer.request` |
| `MANAGER` | `transfer.approve.manager` |
| `HR` | `transfer.approve.hr` |
| `SUPER_ADMIN` | `employee.import`, `transfer.orchestrate` |

A user may hold more than one role; the session's permissions are the union of the permissions of the roles held.

## Sign-Out

A signed-in user shall be able to sign out.

Sign-out shall revoke the server-side session and clear the session cookie. A revoked session shall grant no further access, including when the token is replayed.

## Role-Based Navigation

The portal shall present each signed-in user only the functionality permitted by the roles they hold:

| Role | Screens presented |
|---|---|
| `EMPLOYEE` | Request a transfer, My transfer progress, Transfer confirmation |
| `MANAGER` | Approvals |
| `HR` | Approvals |
| `SUPER_ADMIN` | Employee import |

Navigation visibility is a usability behaviour only. Every action remains authorised server-side regardless of what the interface displays.

---

# API Contract

All endpoints in this contract are served only when `PORTAL_SESSION_AUTH_ENABLED=true`. When the flag is `false` every endpoint below returns `404 Not Found` and no route is registered.

## portal-authentication.API01 — `GET /api/v1/auth/accounts`

Searches the portal users available for selection on the sign-in screen.

### Request

No request body. No authentication required — this endpoint is reachable before sign-in.

| Query parameter | Type | Default | Description |
|---|---|---|---|
| `q` | string, at most 150 characters | `""` (all) | Filters by display name or portal user identifier |
| `limit` | integer, 1 to 50 | 20 | Maximum accounts returned in one page |

Both are added in v1.2. **The filter and the bound are applied on the server.**

An organisation whose employee master data arrived through an import holds hundreds of sign-in
accounts, so returning all of them would make this screen slower the more employees the portal
holds — and, because the endpoint is reachable before sign-in, would hand an unauthenticated caller
a complete portal-user directory in one response.

The search matches only the two values this endpoint already returns: the display name and the
portal user identifier. It deliberately does **not** match the employee code, the corporate email or
any other employee master data. Searching by a value the endpoint never discloses would let an
unauthenticated caller confirm that value exists without ever seeing it returned, which is the same
data-minimisation concern as AC2 (constitution §6).

`limit` above the maximum is rejected with `400` rather than silently clamped, so a caller is never
misled about how much they received.

### Success Response — `200 OK`

```json
{
  "success": true,
  "total": 501,
  "truncated": true,
  "accounts": [
    {
      "portalUserId": "local-employee",
      "displayName": "Asha Rao",
      "roles": ["EMPLOYEE"],
      "primaryRoleLabel": "Employee"
    }
  ]
}
```

The response shall contain only the name, portal user identifier and roles needed to render the selection list. It shall not contain corporate email, employee code, manager relationships or any other employee master data.

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 404 | Portal session authentication is disabled | Not-found error |
| 500 | Accounts cannot be read | Generic server error without internal details |

---

## portal-authentication.API02 — `POST /api/v1/auth/session`

Signs the selected portal user in and establishes a session.

### Request

```json
{ "portalUserId": "local-employee" }
```

| Field | Type | Required | Description |
|---|---|---|---|
| portalUserId | string | Yes | Identifier of an existing portal user |

### Success Response — `201 Created`

Sets the session cookie:

`Set-Cookie: portal_session=<opaque token>; HttpOnly; SameSite=Lax; Path=/; Max-Age=<session lifetime>`

```json
{
  "success": true,
  "user": {
    "portalUserId": "local-employee",
    "displayName": "Asha Rao",
    "roles": ["EMPLOYEE"],
    "permissions": ["transfer.request"]
  }
}
```

The session token shall not appear in the response body.

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 400 | `portalUserId` missing, empty or not a string | Validation error |
| 401 | Portal user does not exist, or holds no organisational role | Authentication error that does not distinguish between the two causes |
| 404 | Portal session authentication is disabled | Not-found error |
| 500 | Session cannot be created | Generic server error without internal details |

---

## portal-authentication.API03 — `GET /api/v1/auth/session`

Returns the currently signed-in user. Used by the web application on load to decide whether to show the sign-in screen or the portal.

### Request

No request body. The session cookie identifies the caller.

### Success Response — `200 OK`

```json
{
  "success": true,
  "user": {
    "portalUserId": "local-employee",
    "displayName": "Asha Rao",
    "roles": ["EMPLOYEE"],
    "permissions": ["transfer.request"]
  }
}
```

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 401 | No session cookie, unknown token, revoked session, or expired session | Authentication error |
| 404 | Portal session authentication is disabled | Not-found error |
| 500 | Session cannot be read | Generic server error without internal details |

---

## portal-authentication.API04 — `DELETE /api/v1/auth/session`

Signs the current user out.

### Request

No request body. The session cookie identifies the session to revoke.

### Success Response — `204 No Content`

Clears the session cookie. The response is `204` whether or not a valid session was present, so the endpoint does not disclose whether a supplied token was valid.

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 404 | Portal session authentication is disabled | Not-found error |
| 500 | Session cannot be revoked | Generic server error without internal details |

---

# Acceptance Criteria

## portal-authentication.AC1 — Sign-In Screen Presented

**Given** a user who is not signed in

**When** the user opens the portal

**Then** the system shall present the sign-in screen and shall not present any Internal Transfer or employee-administration functionality.

---

## portal-authentication.AC2 — Selectable Portal Users Listed

**Given** the sign-in screen

**When** the screen loads

**Then** the system shall list each portal user available for selection with their name and organisational role, and shall not disclose any further employee master data.

---

## portal-authentication.AC3 — Successful Sign-In

**Given** a portal user that exists in employee master data and holds at least one organisational role

**When** that user is selected and sign-in is confirmed

**Then** the system shall establish a session, shall return the user's identity and role-derived permissions, and shall present the portal functionality permitted by those roles.

---

## portal-authentication.AC4 — Unknown Portal User Rejected

**Given** a sign-in request naming a portal user that does not exist in employee master data, or that holds no organisational role

**When** the sign-in request is processed

**Then** the system shall reject the request, shall not establish a session, and shall return a message that does not reveal which of the two conditions applied.

---

## portal-authentication.AC5 — Roles Are Not Caller-Supplied

**Given** a sign-in request that additionally supplies roles or permissions

**When** the sign-in request is processed

**Then** the session shall receive only the roles recorded against that portal user in employee master data, and the supplied values shall be ignored.

---

## portal-authentication.AC6 — Signed-In Identity Displayed

**Given** a signed-in user

**When** any portal screen is displayed

**Then** the system shall display who is signed in and the organisational role under which they are acting.

---

## portal-authentication.AC7 — Unauthenticated Access Denied

**Given** a caller with no session

**When** the caller invokes any Internal Transfer or employee-administration API

**Then** the system shall deny the request and shall perform no business action.

---

## portal-authentication.AC8 — Sign-Out Ends the Session

**Given** a signed-in user

**When** the user signs out

**Then** the system shall revoke the session, clear the session cookie, and return the user to the sign-in screen; and a subsequent request replaying the revoked token shall be denied.

---

## portal-authentication.AC9 — Expired Session Denied

**Given** a session whose absolute expiry has passed

**When** the session token is presented

**Then** the system shall deny the request as unauthenticated and shall perform no business action.

---

## portal-authentication.AC10 — Role-Based Navigation

**Given** a signed-in user holding a given set of organisational roles

**When** the portal is displayed

**Then** the system shall present only the screens permitted by those roles, and an Employee, Manager or HR user shall not be presented with employee import.

---

## portal-authentication.AC11 — Super Administrator Import Access

**Given** a signed-in user holding the `SUPER_ADMIN` role

**When** the user invokes the employee import or import-template API

**Then** the system shall authorise the request.

---

## portal-authentication.AC12 — Non-Administrator Import Denied

**Given** a signed-in user holding only `EMPLOYEE`, `MANAGER` or `HR` roles

**When** the user invokes the employee import or import-template API directly

**Then** the system shall deny the request and shall not modify employee data, regardless of what the interface displayed.

---

## portal-authentication.AC13 — Session Token Confidentiality

**Given** a session is established

**When** the response and the stored session record are inspected

**Then** the token shall be delivered only in an `HttpOnly` cookie, shall not appear in the response body, and shall be persisted only as a one-way hash.

---

## portal-authentication.AC14 — Mechanism Gated by Configuration

**Given** a deployment where portal session authentication is disabled

**When** any sign-in endpoint is invoked

**Then** the system shall return not-found, shall establish no session, and the hosting portal's authentication adapter shall remain the only source of identity.

---

# Spec-Derived Unit Test Cases

| Test ID | Maps to AC | Scenario | Expected Result |
|---|---|---|---|
| portal-authentication.UT01 | AC2 | Accounts endpoint is called | Selectable portal users returned with name and roles only |
| portal-authentication.UT02 | AC2 | Accounts response is inspected | No email, employee code or manager data present |
| portal-authentication.UT03 | AC3 | Sign-in for an existing portal user with roles | 201, session cookie set, role-derived permissions returned |
| portal-authentication.UT04 | AC3 | `SUPER_ADMIN` signs in | Permissions include `employee.import` and `transfer.orchestrate` |
| portal-authentication.UT05 | AC3 | User holding two roles signs in | Permissions are the union of both roles' permissions |
| portal-authentication.UT06 | AC4 | Sign-in names an unknown portal user | 401, no session created |
| portal-authentication.UT07 | AC4 | Sign-in names a user holding no role | 401, message identical to the unknown-user case |
| portal-authentication.UT08 | AC4 | Sign-in body omits `portalUserId` | 400 validation error |
| portal-authentication.UT09 | AC5 | Sign-in body supplies `roles` and `permissions` | Supplied values ignored; database roles used |
| portal-authentication.UT10 | AC7 | Transfer API called with no session cookie | 401, no business action performed |
| portal-authentication.UT11 | AC7 | Session endpoint called with an unknown token | 401 |
| portal-authentication.UT12 | AC8 | Sign-out is invoked | 204, cookie cleared, session revoked |
| portal-authentication.UT13 | AC8 | Revoked token replayed after sign-out | 401 |
| portal-authentication.UT14 | AC8 | Sign-out invoked with no session | 204 without disclosing token validity |
| portal-authentication.UT15 | AC9 | Expired session token presented | 401 |
| portal-authentication.UT16 | AC13 | Sign-in response body inspected | Token absent from body; cookie is `HttpOnly` |
| portal-authentication.UT17 | AC13 | Stored session record inspected | Only a one-way hash of the token is persisted |
| portal-authentication.UT18 | AC14 | Sign-in endpoints called while the mechanism is disabled | 404, no session established |
| portal-authentication.UT19 | AC11 | `SUPER_ADMIN` session calls employee import | Request authorised |
| portal-authentication.UT20 | AC12 | `EMPLOYEE` session calls employee import | 403, employee data unchanged |
| portal-authentication.UT21 | AC12 | `HR` session calls import template | 403, no workbook returned |
| portal-authentication.UT22 | AC1 | Web application loads with no session | Sign-in screen rendered; no journey screen rendered |
| portal-authentication.UT23 | AC3 | Portal user selected and sign-in confirmed in the web application | Portal is shown for that user |
| portal-authentication.UT24 | AC4 | Sign-in rejected by the API | Error message shown; user remains on the sign-in screen |
| portal-authentication.UT25 | AC6 | Signed-in portal is rendered | Signed-in name and role are displayed |
| portal-authentication.UT26 | AC8 | Sign out is selected in the web application | Sign-in screen returns |
| portal-authentication.UT27 | AC10 | Employee session renders the portal | Request and progress screens offered; import not offered |
| portal-authentication.UT28 | AC10 | Manager session renders the portal | Approvals offered; import and request not offered |
| portal-authentication.UT29 | AC10 | `SUPER_ADMIN` session renders the portal | Employee import offered; transfer journey screens not offered |
| portal-authentication.UT30 | AC9 | Web application receives 401 for an expired session | Sign-in screen returns |

---

# Explicitly Out of Scope

The following are not part of this specification:

- password creation, verification, change or recovery;
- multi-factor authentication;
- federation with an enterprise identity provider;
- employee self-registration or portal account creation;
- administration of role assignments through the portal;
- user profile management;
- session concurrency limits and device management;
- "remember me" and long-lived refresh tokens;
- audit reporting screens for sign-in activity.

Role assignment remains a property of employee master data, loaded through `employee-data-import`.

---

# Security Requirements

- Session tokens shall be generated from a cryptographically secure random source with at least 128 bits of entropy.
- Session tokens shall be persisted only as a one-way hash; the plaintext token shall exist only in the cookie.
- Session cookies shall be `HttpOnly` and `SameSite=Lax`, and shall be marked `Secure` when the portal is served over TLS.
- Permissions shall be derived server-side from persisted role assignments and shall never be taken from the request.
- Authorisation shall be enforced server-side on every endpoint; hiding navigation is not an access control.
- Authentication failures shall not disclose whether a portal user exists.
- Session identifiers, cookies and tokens shall never be written to application logs.
- Sign-in and sign-out events shall be loggable using the portal user identifier only, without employee personal data.
- The accounts endpoint shall expose the minimum data needed to render the selection list.
- The mechanism shall be disabled by a single configuration flag, and when disabled shall register no routes.
- The previously available `x-dev-user` identity header shall be removed so that no request header can assert an identity.

---

# Non-Functional Constraints

The implementation shall comply with `.ai-context/constitution.md`.

In particular:

- test-first development is mandatory;
- PostgreSQL remains the system of record for sessions and role assignments;
- backend implementation shall follow the approved layered architecture;
- frontend implementation shall follow the approved React/TypeScript architecture, with TanStack Query owning session server-state;
- session lookup shall be a single indexed query on the token hash;
- no new datastore shall be introduced; Redis is not used for sessions.

Rate limiting: sign-in is an identity-selection operation with no credential to guess, so no per-credential throttle applies. A general request rate limit remains an open platform decision recorded in the technical plan.

---

# Dependencies

This feature depends on:

- employee master data loaded through `employee-data-import`, including `portal_user_id` and role assignments;
- PostgreSQL persistence;
- the `req.portalIdentity` contract already consumed by every Internal Transfer feature;
- the hosting portal's authentication adapter, which remains the production identity source.

---

# Gate 1 Decisions

Approved 2026-09-17:

1. Sign-in performs identity selection against employee master data, not credential verification (ADR-0001).
2. Sessions are server-side rows in PostgreSQL with an opaque token in an `HttpOnly` cookie; the token is stored hashed.
3. Session lifetime is 8 hours absolute, server-configurable through `PORTAL_SESSION_TTL_HOURS`. There is no sliding renewal.
4. `SUPER_ADMIN` is introduced and is the only role holding `employee.import` and `transfer.orchestrate`.
5. Permissions are derived from a persisted `role_permissions` mapping, replacing the `DEV_AUTH_PERMISSIONS` environment variable.
6. The `x-dev-user` header mechanism is removed.
7. The whole mechanism is gated by `PORTAL_SESSION_AUTH_ENABLED`; when disabled, no sign-in route is registered.
8. Expired sessions are rejected on read. Reaping expired rows is a housekeeping concern and is not required for correctness.

---

# Traceability

| Requirement Area | Business Requirement | Acceptance Criteria |
|---|---|---|
| Sign-in | BR-023 | AC1, AC2, AC3, AC4, AC5 |
| Session identity | BR-024 | AC3, AC6, AC9, AC13 |
| Sign-out | BR-025 | AC8 |
| Role-based navigation | BR-026 | AC10 |
| Super Administrator data access | BR-027 | AC11, AC12 |
| Server-side authorisation | BR-019 | AC7, AC12 |
| Configuration gate | ADR-0001 | AC14 |

---

# Revision v1.2 — Server-Side Account Search (2026-09-18)

## What changed

API01 gained `q` and `limit`, and returns `total` and `truncated` alongside the page. The filter and
the bound are applied in SQL.

## Why

Employee master data arrives through the employee import (BRD AS-002), and revision R2 gave imported
employees a portal user identifier so they can sign in (`employee-data-import.AC17`). A portal
holding a 500-record organisation therefore offers 500-plus sign-in accounts. Returning all of them:

- got slower with every employee imported;
- made the sign-in control unusable — a list of hundreds of names with no way to search;
- handed a complete portal-user directory to an unauthenticated caller in one response.

## What did not change

- The endpoint remains reachable before sign-in, because the sign-in screen must render without a
  session (AC1).
- The projection is unchanged: name, portal user identifier and roles, and nothing else (AC2).
- Only employees holding a portal user identifier **and** at least one organisational role are
  offered (AC3).
- The search matches only values the endpoint already returns, so it discloses nothing new.

## Acceptance criteria

### portal-authentication.AC16 — Account search is applied on the server — v1.2

**Given** a portal holding more sign-in accounts than one page
**When** the sign-in screen requests accounts, with or without a search term
**Then** the system shall return at most the requested page size, capped at 50
**And** shall report how many accounts match in total
**And** the filter shall be applied by the database, not by the caller.

### portal-authentication.AC17 — Account search discloses nothing new — v1.2

**Given** a search term
**When** accounts are searched
**Then** the term shall be matched only against the display name and the portal user identifier
**And** shall not be matched against the employee code, the corporate email or any other employee
master data
**And** the search term shall be bound as a query parameter, never concatenated into SQL.

## Spec-derived unit test cases

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `portal-authentication.UT30` | AC16 | A padded search term is supplied | Trimmed, and the default bound applied |
| `portal-authentication.UT31` | AC16 | `limit` of 10,000, or of 0 | Capped at 50; never below 1 |
| `portal-authentication.UT32` | AC16 | More accounts match than the page holds | `total` reported and `truncated` is true |
| `portal-authentication.UT33` | AC16, AC17 | The query is inspected | Filter and `LIMIT` in SQL; term passed as a parameter and absent from the statement; the count uses the same predicate |
| `portal-authentication.UT34` | AC17 | The searched columns are inspected | Display name and portal user identifier only; no employee code, email or employment status |