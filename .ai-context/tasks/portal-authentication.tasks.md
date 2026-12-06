# Tasks: Portal Authentication and Role-Based Access

## Task Set ID

`portal-authentication`

## Status

Implemented — T01–T18 complete, RED/GREEN evidence captured, verified against live PostgreSQL on 2026-09-17.

## Derived From

- `.ai-context/specs/portal-authentication.spec.md`
- `.ai-context/plans/portal-authentication.plan.md`
- `.ai-context/decisions/ADR-0001-portal-session-authentication.md`
- `.ai-context/decisions/ADR-0002-tailwind-shadcn-design-system.md`

## Execution Rules

- Execute one task at a time.
- Follow Red → Green for every behaviour-bearing task: write the mapped test first and confirm it fails for the expected reason.
- Identity and permissions must always come from the server-side session or the hosting portal adapter. A request header, body field or query parameter must never assert either.
- Hiding navigation is never an access control. Every authorisation claim must be proved by a backend test.
- Do not implement credential verification, password journeys, role administration or identity provisioning; these are out of scope per the specification.
- Do not weaken any existing ownership or stakeholder rule while wiring the new identity source.
- Do not invent unresolved business rules. Stop and surface any decision the specification does not answer.
- Update task checkboxes only after implementation, tests and self-review for that task are complete.

---

## Sequence

### Phase 1 — Persistence Foundation

- [x] **portal-authentication.T01 — Add roles, permission mapping and session storage**
  - **Scope**
    - Add the `SUPER_ADMIN` role.
    - Add the `role_permissions` table and seed the role → permission mapping from the plan §4.1.
    - Add the `portal_sessions` table with a unique `token_hash`, `expires_at` and `revoked_at`, plus the indexes from plan §4.3.
    - Keep the migration idempotent so the compose stack can re-apply it.
  - **Acceptance:** `portal-authentication.AC3`, `portal-authentication.AC11`
  - **Tests:** exercised through T05–T07; schema itself is verified against live PostgreSQL in T17.
  - **Done when:** migration `008_portal_sessions.sql` applies cleanly twice in a row.
  - **Depends on:** nothing.

- [x] **portal-authentication.T02 — Add the local demo Super Administrator fixture**
  - **Scope**
    - Add a demo Super Administrator employee with a `portal_user_id` and the `SUPER_ADMIN` role assignment.
    - Carry the same "local demo fixtures only" warning as migration 007.
  - **Acceptance:** `portal-authentication.AC11`
  - **Tests:** exercised through T17.
  - **Done when:** migration `009_local_demo_super_admin.sql` applies cleanly twice in a row and the demo administrator can be selected at sign-in.
  - **Depends on:** T01.

---

### Phase 2 — Token, Cookie and Permission Primitives

- [x] **portal-authentication.T03 — Implement session token generation and hashing**
  - **Scope**
    - Generate an opaque token from a cryptographically secure source with at least 128 bits of entropy.
    - Hash the token with SHA-256 for storage; never persist the plaintext.
  - **Acceptance:** `portal-authentication.AC13`
  - **Tests:** `portal-authentication.UT17`
  - **Red first:** assert that the hash differs from the token, that hashing is stable, and that two generated tokens differ.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** nothing.

- [x] **portal-authentication.T04 — Implement session cookie serialisation and parsing**
  - **Scope**
    - Serialise the session cookie with `HttpOnly`, `SameSite=Lax`, `Path=/` and `Max-Age`, adding `Secure` when configured.
    - Parse the request `Cookie` header, including the absent-header, single-cookie and multiple-cookie cases.
    - Provide the cleared-cookie form used by sign-out.
  - **Acceptance:** `portal-authentication.AC8`, `portal-authentication.AC13`
  - **Tests:** `portal-authentication.UT16`
  - **Red first:** assert flags are present and that a malformed or absent header yields no token rather than throwing.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** nothing.

---

### Phase 3 — Session Service and Persistence

- [x] **portal-authentication.T05 — Implement the session repository**
  - **Scope**
    - List selectable portal accounts with display name, portal user identifier and role codes only.
    - Create a session row from a token hash, employee and absolute expiry.
    - Resolve an active session by token hash in a single query that excludes revoked and expired rows and returns the role-derived permissions.
    - Revoke a session by token hash.
    - Use parameterised SQL throughout.
  - **Acceptance:** `portal-authentication.AC2`, `portal-authentication.AC3`, `portal-authentication.AC8`, `portal-authentication.AC9`
  - **Tests:** `portal-authentication.UT01`, `portal-authentication.UT02`
  - **Red first:** assert the accounts projection contains no email, employee code or manager data, and that resolution filters revoked and expired rows in SQL.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T01.

- [x] **portal-authentication.T06 — Implement the sign-in service**
  - **Scope**
    - Sign in a portal user that exists and holds at least one role.
    - Reject an unknown user and a role-less user with the same failure, so neither can be distinguished.
    - Derive permissions as the union of the permissions of the roles held.
    - Return the established identity without the session token.
  - **Acceptance:** `portal-authentication.AC3`, `portal-authentication.AC4`, `portal-authentication.AC5`
  - **Tests:** `portal-authentication.UT03`, `portal-authentication.UT04`, `portal-authentication.UT05`, `portal-authentication.UT06`, `portal-authentication.UT07`
  - **Red first:** assert the two failure causes are indistinguishable, and that a multi-role user receives the union of permissions.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T03, T05.

- [x] **portal-authentication.T07 — Implement session resolution and sign-out**
  - **Scope**
    - Resolve a presented token to an identity, rejecting unknown, revoked and expired sessions.
    - Revoke the session on sign-out.
    - Never throw on an invalid token; produce no identity so the existing deny-by-default guards apply.
  - **Acceptance:** `portal-authentication.AC8`, `portal-authentication.AC9`
  - **Tests:** `portal-authentication.UT12`, `portal-authentication.UT13`, `portal-authentication.UT15`
  - **Red first:** assert that a revoked token and an expired token each resolve to no identity.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T05.

---

### Phase 4 — API Surface and Middleware

- [x] **portal-authentication.T08 — Implement API01–API04**
  - **Scope**
    - `GET /api/v1/auth/accounts`, `POST /api/v1/auth/session`, `GET /api/v1/auth/session`, `DELETE /api/v1/auth/session`.
    - Validate the sign-in payload with a strict schema so caller-supplied roles or permissions are discarded.
    - Set the session cookie on sign-in and clear it on sign-out; never place the token in a response body.
    - Return `204` from sign-out whether or not a session was present.
  - **Acceptance:** `portal-authentication.AC2`, `portal-authentication.AC3`, `portal-authentication.AC4`, `portal-authentication.AC5`, `portal-authentication.AC8`, `portal-authentication.AC13`
  - **API:** `portal-authentication.API01`, `API02`, `API03`, `API04`
  - **Tests:** `portal-authentication.UT01`, `UT02`, `UT03`, `UT06`, `UT07`, `UT08`, `UT09`, `UT11`, `UT12`, `UT14`, `UT16`
  - **Red first:** assert that a body supplying `roles`/`permissions` does not influence the session, and that the token never appears in the response body.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T06, T07.

- [x] **portal-authentication.T09 — Implement session authentication middleware**
  - **Scope**
    - Read the session cookie, resolve it, and populate `req.portalIdentity` with the portal user identifier, roles and derived permissions.
    - Leave the identity absent when no usable session exists.
    - Register the middleware in the position previously occupied by the development header shim.
  - **Acceptance:** `portal-authentication.AC7`
  - **Tests:** `portal-authentication.UT10`, `portal-authentication.UT11`
  - **Red first:** assert that a protected route returns 401 with no cookie and with an unknown cookie.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T07.

- [x] **portal-authentication.T10 — Remove the development identity header**
  - **Scope**
    - Delete `createDevelopmentPortalIdentity` and the `x-dev-user` header path.
    - Remove `DEV_AUTH_ENABLED`, `DEV_AUTH_USER_ID` and `DEV_AUTH_PERMISSIONS` from the environment schema and from the compose configuration.
    - Add `PORTAL_SESSION_AUTH_ENABLED`, `PORTAL_SESSION_TTL_HOURS` and `PORTAL_SESSION_COOKIE_SECURE`.
    - Leave `requirePortalIdentity` and the permission guards unchanged.
  - **Acceptance:** `portal-authentication.AC7`
  - **Tests:** `portal-authentication.UT10`
  - **Red first:** assert that a request carrying `x-dev-user` receives 401 rather than an identity.
  - **Done when:** no header can assert an identity and all mapped tests are Green.
  - **Depends on:** T09.

- [x] **portal-authentication.T11 — Gate the mechanism by configuration**
  - **Scope**
    - Register the sign-in router and the session middleware only when `PORTAL_SESSION_AUTH_ENABLED=true`.
    - When disabled, let the sign-in paths fall through to the existing not-found handler.
  - **Acceptance:** `portal-authentication.AC14`
  - **Tests:** `portal-authentication.UT18`
  - **Red first:** assert every sign-in endpoint returns 404 while the mechanism is disabled.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T08, T09.

---

### Phase 5 — Authorisation Boundary

- [x] **portal-authentication.T12 — Prove the Super Administrator import boundary**
  - **Scope**
    - Verify that a `SUPER_ADMIN` session reaches the employee import and import-template APIs.
    - Verify that `EMPLOYEE`, `MANAGER` and `HR` sessions are refused by both, and that employee data is unchanged.
    - Verify the refusal comes from the backend guard and not from interface visibility.
  - **Acceptance:** `portal-authentication.AC11`, `portal-authentication.AC12`
  - **Tests:** `portal-authentication.UT19`, `portal-authentication.UT20`, `portal-authentication.UT21`
  - **Red first:** assert the 403 for a non-administrator session before the permission mapping is wired.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T09.

---

### Phase 6 — Design-System Foundation

- [x] **portal-authentication.T13 — Establish the Tailwind and component foundation**
  - **Scope**
    - Install and review the dependencies listed in plan §22.
    - Configure Tailwind v4 through the Vite plugin, with theme tokens in `styles.css`.
    - Add the `@/` path alias to the TypeScript and Vite configuration.
    - Vendor the shadcn/ui primitives the screens require, and add the `cn` helper.
    - Add the jsdom shims Radix primitives need to the Vitest setup file.
  - **Acceptance:** BR-028 via `ADR-0002`
  - **Tests:** existing web suites must stay Green; no behavioural assertion changes.
  - **Done when:** the application builds, the existing suites pass, and no per-screen CSS rules remain in `styles.css`.
  - **Depends on:** nothing.

---

### Phase 7 — Sign-In Experience

- [x] **portal-authentication.T14 — Implement the session provider and sign-in screen**
  - **Scope**
    - Add the API01–API04 client and an Axios configuration that sends credentials.
    - Own session state in one TanStack Query; expose sign-in and sign-out mutations.
    - Clear cached server state on sign-out so no previous user's data survives.
    - Return the user to the sign-in screen when any call returns 401.
    - Render the sign-in screen with the selectable portal users, and state plainly that no credential check is performed.
    - Remove the demo identity module and its header interceptor.
  - **Acceptance:** `portal-authentication.AC1`, `portal-authentication.AC2`, `portal-authentication.AC3`, `portal-authentication.AC4`, `portal-authentication.AC8`, `portal-authentication.AC9`
  - **Tests:** `portal-authentication.UT22`, `UT23`, `UT24`, `UT26`, `UT30`
  - **Red first:** assert the sign-in screen renders when unauthenticated and that a rejected sign-in leaves the user on it.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T08, T13.

- [x] **portal-authentication.T15 — Implement the role-aware application shell**
  - **Scope**
    - Display who is signed in and the role under which they are acting.
    - Present only the screens permitted by the roles held, mounting no unpermitted screen.
    - Provide sign-out.
  - **Acceptance:** `portal-authentication.AC6`, `portal-authentication.AC10`
  - **Tests:** `portal-authentication.UT25`, `UT27`, `UT28`, `UT29`
  - **Red first:** assert an Employee session is not offered employee import and a `SUPER_ADMIN` session is not offered the transfer journey.
  - **Done when:** all mapped tests are Green.
  - **Depends on:** T14.

- [x] **portal-authentication.T16 — Rebuild the existing screens on the component layer**
  - **Scope**
    - Rebuild the transfer request, progress, approvals, confirmation and employee import screens using the vendored primitives.
    - Preserve every existing user-observable behaviour, including validation messages, busy states and error handling.
    - Update the existing suites only where a control's interaction mechanics changed, not what they assert.
  - **Acceptance:** BR-028 via `ADR-0002`; no change to existing feature acceptance criteria.
  - **Tests:** all existing web suites remain Green.
  - **Done when:** every screen is rebuilt and the full suite passes.
  - **Depends on:** T13, T15.

---

### Phase 8 — Verification and Traceability

- [x] **portal-authentication.T17 — Verify end to end against live PostgreSQL**
  - **Scope**
    - Bring up the full stack, apply every migration, and walk sign-in as each demo actor.
    - Confirm the Super Administrator can import employee data and that another role receives 403 from the API directly.
    - Confirm sign-out ends the session and that replaying the cookie is refused.
  - **Acceptance:** `portal-authentication.AC3`, `AC8`, `AC10`, `AC11`, `AC12`
  - **Tests:** `.ai-context/test_cases/portal-authentication.test_cases.md` integration section.
  - **Done when:** the walkthrough is completed and recorded.
  - **Depends on:** T01–T16.

- [x] **portal-authentication.T18 — Update architecture and dependent artefacts**
  - **Scope**
    - Update `architecture.md` §3, §5, §6, §23 and add the implemented-design sections.
    - Update `employee-data-import` spec, plan and test cases for the `SUPER_ADMIN` boundary.
    - Update `_integration.md` with the sign-in precondition.
  - **Acceptance:** traceability only.
  - **Tests:** none.
  - **Done when:** every affected artefact is consistent with the delivered implementation.
  - **Depends on:** T17.

---

## Task-to-Acceptance-Criteria Traceability

| Task | Acceptance Criteria |
|---|---|
| T01 | AC3, AC11 |
| T02 | AC11 |
| T03 | AC13 |
| T04 | AC8, AC13 |
| T05 | AC2, AC3, AC8, AC9 |
| T06 | AC3, AC4, AC5 |
| T07 | AC8, AC9 |
| T08 | AC2, AC3, AC4, AC5, AC8, AC13 |
| T09 | AC7 |
| T10 | AC7 |
| T11 | AC14 |
| T12 | AC11, AC12 |
| T13 | BR-028 / ADR-0002 |
| T14 | AC1, AC2, AC3, AC4, AC8, AC9 |
| T15 | AC6, AC10 |
| T16 | BR-028 / ADR-0002 |
| T17 | AC3, AC8, AC10, AC11, AC12 |
| T18 | Traceability |

## Task-to-API Traceability

| API | Tasks |
|---|---|
| `portal-authentication.API01` | T05, T08, T14 |
| `portal-authentication.API02` | T06, T08, T14 |
| `portal-authentication.API03` | T07, T08, T09, T14 |
| `portal-authentication.API04` | T07, T08, T14 |

## Open-Decision Guards

The following must stop implementation and be raised rather than decided in code:

- any requirement to verify a credential, which would place the feature outside BRD §15 and require a new ADR;
- any requirement to grant a permission that `role_permissions` does not carry;
- any requirement for a role to be selectable, supplied or elevated by the caller;
- any requirement to expose employee master data beyond name, portal user identifier and role through the unauthenticated accounts endpoint;
- any requirement to keep a header-based identity path alongside the session.
