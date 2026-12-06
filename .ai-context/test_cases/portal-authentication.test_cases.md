# Test Cases: Portal Authentication and Role-Based Access

## Test Case Set ID

`portal-authentication`

## Derived From

- `.ai-context/specs/portal-authentication.spec.md`
- `.ai-context/plans/portal-authentication.plan.md`
- `.ai-context/tasks/portal-authentication.tasks.md`

## Purpose

This file is the QA-expanded feature test-case artefact for Portal Authentication and Role-Based Access.

It preserves the spec-derived unit-test IDs `portal-authentication.UT01` through `portal-authentication.UT30` and expands them with session-lifecycle, authorisation-boundary, security, configuration-gate and frontend coverage.

Transfer submission, approval, orchestration, status and completion behaviour is out of scope here and belongs to the owning feature test-case files. Only the identity those features consume is tested in this file.

## Execution Rules

- Test cases derive from the approved specification and its acceptance criteria.
- Behaviour-bearing tests must be written before implementation and observed in RED state.
- Identity and permissions must always come from the server-side session. No test may establish an identity through a request header, body field or query parameter.
- An authorisation claim must be proved against the API. A test that only asserts hidden navigation does not satisfy an authorisation acceptance criterion.
- Authentication failures must be indistinguishable between an unknown portal user and a role-less portal user.
- Session tokens, token hashes and cookie values must never appear in a response body or in a log assertion.
- Any case depending on an unresolved decision is marked `BLOCKED / DECISION REQUIRED`. There are none in this set.

---

# 1. Spec-Derived Test Cases

| Test ID | Level | Maps to AC | API | Task | Scenario | Preconditions / Input | Expected Result |
|---|---|---|---|---|---|---|---|
| portal-authentication.UT01 | Backend/API | AC2 | API01 | T05, T08 | Selectable portal users are listed | Employee master data contains portal users holding roles | Each selectable user is returned with display name, portal user identifier and role codes |
| portal-authentication.UT02 | Backend/API + Security | AC2 | API01 | T05, T08 | Accounts projection is minimised | Accounts endpoint is called | Response contains no email, employee code, manager relationship or employment status |
| portal-authentication.UT03 | Backend/API | AC3 | API02 | T06, T08 | Existing portal user signs in | Portal user exists and holds at least one role | `201`; session cookie set; identity and role-derived permissions returned |
| portal-authentication.UT04 | Backend | AC3 | API02 | T06 | Super Administrator signs in | Portal user holds `SUPER_ADMIN` | Permissions include `employee.import` and `transfer.orchestrate` |
| portal-authentication.UT05 | Backend | AC3 | API02 | T06 | Multi-role user signs in | Portal user holds `EMPLOYEE` and `MANAGER` | Permissions are the union of both roles' permissions, without duplicates |
| portal-authentication.UT06 | Backend/API | AC4 | API02 | T06, T08 | Unknown portal user signs in | `portalUserId` matches no employee | `401`; no session created |
| portal-authentication.UT07 | Backend/API + Security | AC4 | API02 | T06, T08 | Role-less portal user signs in | Employee exists but holds no role | `401` with a body identical to UT06 |
| portal-authentication.UT08 | Backend/API | AC4 | API02 | T08 | Sign-in payload is invalid | `portalUserId` missing, empty or not a string | `400` validation error; no session created |
| portal-authentication.UT09 | Backend/API + Security | AC5 | API02 | T08 | Caller supplies roles and permissions | Body includes `roles: ["SUPER_ADMIN"]` and `permissions: ["employee.import"]` for an Employee user | Supplied values ignored; session carries only the database roles |
| portal-authentication.UT10 | Backend/API + Security | AC7 | — | T09, T10 | Protected API called without a session | No session cookie present | `401`; no business action performed |
| portal-authentication.UT11 | Backend/API | AC7 | API03 | T08, T09 | Unknown token presented | Cookie carries a token with no matching session | `401` |
| portal-authentication.UT12 | Backend/API | AC8 | API04 | T07, T08 | User signs out | Valid session established | `204`; cookie cleared; session revoked |
| portal-authentication.UT13 | Backend/API + Security | AC8 | API03 | T07 | Revoked token replayed | Sign out, then reuse the same cookie | `401` |
| portal-authentication.UT14 | Backend/API | AC8 | API04 | T08 | Sign-out without a session | No cookie present | `204` without disclosing whether a token was valid |
| portal-authentication.UT15 | Backend | AC9 | API03 | T07 | Expired session presented | Session whose `expires_at` has passed | `401`; no identity established |
| portal-authentication.UT16 | Backend/API + Security | AC13 | API02 | T04, T08 | Token confidentiality in transit | Successful sign-in | Token absent from the response body; cookie is `HttpOnly`, `SameSite=Lax`, `Path=/` |
| portal-authentication.UT17 | Backend + Security | AC13 | — | T03 | Token confidentiality at rest | Session is created | Persisted value is a one-way hash; it does not equal the token |
| portal-authentication.UT18 | Backend/API | AC14 | API01–API04 | T11 | Mechanism disabled | `PORTAL_SESSION_AUTH_ENABLED=false` | Every sign-in endpoint returns `404`; no session can be established |
| portal-authentication.UT19 | Backend/API | AC11 | — | T12 | Administrator reaches import | `SUPER_ADMIN` session | Employee import and template requests are authorised |
| portal-authentication.UT20 | Backend/API + Security | AC12 | — | T12 | Employee attempts import | `EMPLOYEE` session calls the import API directly | `403`; employee data unchanged |
| portal-authentication.UT21 | Backend/API + Security | AC12 | — | T12 | HR attempts template download | `HR` session calls the template API directly | `403`; no workbook returned |
| portal-authentication.UT22 | Frontend | AC1 | API03 | T14 | Unauthenticated application load | Session query returns `401` | Sign-in screen rendered; no journey screen rendered |
| portal-authentication.UT23 | Frontend | AC3 | API02 | T14 | Sign-in through the interface | User selects a portal user and confirms | Portal is shown for that user |
| portal-authentication.UT24 | Frontend | AC4 | API02 | T14 | Sign-in rejected | API returns `401` | Error message shown; user remains on the sign-in screen |
| portal-authentication.UT25 | Frontend | AC6 | API03 | T15 | Signed-in identity displayed | Authenticated session | Signed-in name and acting role are displayed |
| portal-authentication.UT26 | Frontend | AC8 | API04 | T14, T15 | Sign-out through the interface | Signed-in user selects sign out | Sign-in screen returns |
| portal-authentication.UT27 | Frontend | AC10 | — | T15 | Employee navigation | `EMPLOYEE` session | Request and progress screens offered; employee import not offered |
| portal-authentication.UT28 | Frontend | AC10 | — | T15 | Manager navigation | `MANAGER` session | Approvals offered; employee import and request not offered |
| portal-authentication.UT29 | Frontend | AC10 | — | T15 | Administrator navigation | `SUPER_ADMIN` session | Employee import offered; transfer journey screens not offered |
| portal-authentication.UT30 | Frontend | AC9 | — | T14 | Session expires during use | A journey call returns `401` | Cached state is discarded and the sign-in screen returns |

---

# 2. API01 — Accounts Endpoint Expanded Coverage

## portal-authentication.TC-API01-01 — Success contract

- **Maps to:** AC2
- **API:** API01
- **Given:** portal users holding roles exist in employee master data
- **When:** `GET /api/v1/auth/accounts` is called without a session
- **Then:** `200` with `success: true` and an `accounts` array; each entry carries `portalUserId`, `displayName`, `roles` and `primaryRoleLabel`

## portal-authentication.TC-API01-02 — Role-less users are not offered

- **Maps to:** AC2, AC4
- **Given:** an employee record exists with no role assignment
- **When:** the accounts endpoint is called
- **Then:** that employee is not listed, because selecting them could only fail

## portal-authentication.TC-API01-03 — Employees without a portal user identifier are not offered

- **Maps to:** AC2
- **Given:** an imported employee has no `portal_user_id`
- **When:** the accounts endpoint is called
- **Then:** that employee is not listed

## portal-authentication.TC-API01-04 — Data minimisation

- **Maps to:** AC2
- **Given:** the accounts endpoint responds successfully
- **When:** the payload is inspected field by field
- **Then:** no email, employee code, manager identifier, department, location or employment status is present

## portal-authentication.TC-API01-05 — Retrieval failure

- **Maps to:** AC2
- **Given:** the database is unavailable
- **When:** the accounts endpoint is called
- **Then:** `500` with a generic message; no internal detail, driver error or SQL is exposed

---

# 3. API02 — Sign-In Expanded Coverage

## portal-authentication.TC-API02-01 — Session cookie flags

- **Maps to:** AC13
- **Given:** a successful sign-in
- **When:** the `Set-Cookie` header is inspected
- **Then:** the cookie is `HttpOnly`, `SameSite=Lax`, `Path=/`, carries `Max-Age` equal to the configured lifetime, and carries `Secure` when secure cookies are configured

## portal-authentication.TC-API02-02 — Token absent from the response body

- **Maps to:** AC13
- **Given:** a successful sign-in
- **When:** the response body is inspected
- **Then:** no token, token hash or session identifier appears anywhere in the body

## portal-authentication.TC-API02-03 — Failure messages are indistinguishable

- **Maps to:** AC4
- **Given:** one sign-in for an unknown portal user and one for a role-less portal user
- **When:** both responses are compared
- **Then:** status, error code and message are identical

## portal-authentication.TC-API02-04 — Caller-supplied privilege is discarded

- **Maps to:** AC5
- **Given:** an Employee portal user
- **When:** the sign-in body additionally supplies `roles`, `permissions` and `employeeId`
- **Then:** the established session holds only the Employee role and its permissions, and the import API subsequently refuses that session

## portal-authentication.TC-API02-05 — Payload validation cases

- **Maps to:** AC4
- **Given:** sign-in requests with a missing, empty, numeric, null and object `portalUserId`
- **When:** each is submitted
- **Then:** each returns `400` and creates no session

## portal-authentication.TC-API02-06 — Repeated sign-in

- **Maps to:** AC3
- **Given:** a user signs in twice
- **When:** the second sign-in completes
- **Then:** a distinct session token is issued; the previous session is not silently reused

## portal-authentication.TC-API02-07 — Session creation failure

- **Maps to:** AC3
- **Given:** persistence fails while creating the session
- **When:** sign-in is attempted
- **Then:** `500`; no cookie is set; the caller remains unauthenticated

---

# 4. Session Lifecycle Coverage

## portal-authentication.TC-SESSION-01 — Resolution on every request

- **Maps to:** AC7
- **Given:** a valid session
- **When:** successive protected requests are made
- **Then:** each resolves the identity independently; no identity is cached across requests

## portal-authentication.TC-SESSION-02 — Boundary at the expiry instant

- **Maps to:** AC9
- **Given:** a session whose `expires_at` is in the past by one second
- **When:** the token is presented
- **Then:** `401`

## portal-authentication.TC-SESSION-03 — Revoked session is rejected before expiry

- **Maps to:** AC8
- **Given:** a session revoked while still within its lifetime
- **When:** the token is presented
- **Then:** `401`

## portal-authentication.TC-SESSION-04 — Malformed cookie header

- **Maps to:** AC7
- **Given:** a `Cookie` header that is empty, malformed, or carries unrelated cookies only
- **When:** a protected request is made
- **Then:** no identity is established and the guard returns `401`; the request does not error

## portal-authentication.TC-SESSION-05 — Multiple cookies present

- **Maps to:** AC7
- **Given:** a `Cookie` header carrying the session cookie alongside unrelated cookies
- **When:** a protected request is made
- **Then:** the session cookie is located and the identity is established

## portal-authentication.TC-SESSION-06 — Database failure during resolution

- **Maps to:** AC7
- **Given:** the database is unavailable while resolving a session
- **When:** a protected request is made
- **Then:** the request fails closed with `500`; access is not granted

## portal-authentication.TC-SESSION-07 — Sign-out is idempotent

- **Maps to:** AC8
- **Given:** a session that has already been revoked
- **When:** sign-out is called again with the same cookie
- **Then:** `204`, with no error and no disclosure

---

# 5. Authorisation Boundary Coverage

## portal-authentication.TC-AUTHZ-01 — Administrator import is authorised

- **Maps to:** AC11
- **Given:** a `SUPER_ADMIN` session
- **When:** the import and template APIs are called
- **Then:** the permission guard admits both requests

## portal-authentication.TC-AUTHZ-02 — Employee import is refused

- **Maps to:** AC12
- **Given:** an `EMPLOYEE` session
- **When:** the import API is called directly, bypassing the interface
- **Then:** `403`; no employee record is created, updated or deleted

## portal-authentication.TC-AUTHZ-03 — Manager import is refused

- **Maps to:** AC12
- **Given:** a `MANAGER` session
- **When:** the import API is called directly
- **Then:** `403`

## portal-authentication.TC-AUTHZ-04 — HR import is refused

- **Maps to:** AC12
- **Given:** an `HR` session
- **When:** the import and template APIs are called directly
- **Then:** `403`; no workbook is returned

## portal-authentication.TC-AUTHZ-05 — Orchestration permission follows the same boundary

- **Maps to:** AC11, AC12
- **Given:** an `EMPLOYEE` session and a `SUPER_ADMIN` session
- **When:** each calls the orchestration API
- **Then:** the Employee session receives `403` and the administrator session is admitted

## portal-authentication.TC-AUTHZ-06 — Existing ownership rules are unchanged

- **Maps to:** AC7
- **Given:** two Employee sessions for different employees
- **When:** one requests the other's transfer request
- **Then:** the existing ownership rule still refuses it; the new identity source has not weakened it

## portal-authentication.TC-AUTHZ-07 — Header identity cannot be asserted

- **Maps to:** AC7
- **Given:** a request carrying `x-dev-user` and no session cookie
- **When:** a protected API is called
- **Then:** `401`; the header is not honoured in any environment

---

# 6. Configuration Gate Coverage

## portal-authentication.TC-GATE-01 — Endpoints absent when disabled

- **Maps to:** AC14
- **Given:** `PORTAL_SESSION_AUTH_ENABLED=false`
- **When:** each of API01–API04 is called
- **Then:** `404` from the standard not-found handler

## portal-authentication.TC-GATE-02 — No identity source when disabled

- **Maps to:** AC14
- **Given:** the mechanism is disabled and no portal adapter is configured
- **When:** a protected API is called with any cookie
- **Then:** `401`; the module is closed rather than open

## portal-authentication.TC-GATE-03 — Portal adapter path is preserved

- **Maps to:** AC14
- **Given:** the mechanism is disabled and an upstream adapter populates the request identity
- **When:** a protected API is called
- **Then:** the request is authorised exactly as before this feature was introduced

---

# 7. Frontend Coverage

## portal-authentication.TC-UI-01 — Sign-in screen renders when unauthenticated

- **Maps to:** AC1
- **Given:** the session query resolves to unauthenticated
- **When:** the application loads
- **Then:** the sign-in screen is shown and no journey screen is mounted or fetched

## portal-authentication.TC-UI-02 — Portal users are selectable

- **Maps to:** AC2
- **Given:** the accounts endpoint returns portal users
- **When:** the sign-in screen renders
- **Then:** each user is selectable by accessible name, showing their role

## portal-authentication.TC-UI-03 — Sign-in disabled until a user is selected

- **Maps to:** AC3
- **Given:** the sign-in screen with no selection
- **When:** the screen renders
- **Then:** the sign-in control is disabled and no request is issued

## portal-authentication.TC-UI-04 — Successful sign-in shows the portal

- **Maps to:** AC3
- **Given:** a selected portal user
- **When:** sign-in succeeds
- **Then:** the portal is shown for that user without a page reload

## portal-authentication.TC-UI-05 — Failed sign-in keeps the user on the screen

- **Maps to:** AC4
- **Given:** the sign-in API returns `401`
- **When:** sign-in is attempted
- **Then:** an error is announced to assistive technology and the screen remains

## portal-authentication.TC-UI-06 — Accounts load failure

- **Maps to:** AC2
- **Given:** the accounts endpoint fails
- **When:** the sign-in screen loads
- **Then:** a retry-oriented message is shown rather than an empty list

## portal-authentication.TC-UI-07 — Identity is displayed while signed in

- **Maps to:** AC6
- **Given:** an authenticated session
- **When:** any screen renders
- **Then:** the signed-in name and acting role are visible

## portal-authentication.TC-UI-08 — Sign-out clears cached state

- **Maps to:** AC8
- **Given:** a signed-in user whose screens have cached server state
- **When:** the user signs out and another user signs in
- **Then:** no previous user's cached data is rendered at any point

## portal-authentication.TC-UI-09 — Role-based navigation per role

- **Maps to:** AC10
- **Given:** sessions for `EMPLOYEE`, `MANAGER`, `HR` and `SUPER_ADMIN` in turn
- **When:** the portal renders for each
- **Then:** only that role's permitted screens are offered, and an unpermitted screen is never mounted

## portal-authentication.TC-UI-10 — Expired session during use

- **Maps to:** AC9
- **Given:** a signed-in user whose session expires
- **When:** a journey call returns `401`
- **Then:** the sign-in screen returns and cached state is discarded

## portal-authentication.TC-UI-11 — Mechanism described honestly

- **Maps to:** AC1
- **Given:** the sign-in screen
- **When:** it renders
- **Then:** it states that this deployment selects an existing portal user and performs no credential check

---

# 8. Integration Walkthrough

## portal-authentication.TC-INT-01 — Full journey under real sessions

- **Maps to:** AC3, AC8, AC10, AC11, AC12
- **Preconditions:** full stack running, every migration applied
- **Steps:**
  1. Sign in as the Super Administrator; import an employee workbook successfully.
  2. Sign out; confirm the sign-in screen returns.
  3. Sign in as the Employee; confirm employee import is not offered; call the import API directly and confirm `403`.
  4. Submit a transfer request as the Employee.
  5. Sign out, sign in as the Manager, confirm the request and confirm only approvals are offered.
  6. Sign out, sign in as HR, approve, and confirm downstream processing proceeds.
  7. Sign back in as the Employee and view the completion confirmation.
- **Expected result:** each actor performs only their permitted actions; every refusal comes from the API, not from navigation; the transfer completes.

---

# 9. Coverage Traceability

| Acceptance Criterion | Test Cases |
|---|---|
| AC1 | UT22, TC-UI-01, TC-UI-11 |
| AC2 | UT01, UT02, TC-API01-01 … TC-API01-05, TC-UI-02, TC-UI-06 |
| AC3 | UT03, UT04, UT05, UT23, TC-API02-06, TC-API02-07, TC-UI-03, TC-UI-04, TC-INT-01 |
| AC4 | UT06, UT07, UT08, UT24, TC-API02-03, TC-API02-05, TC-UI-05 |
| AC5 | UT09, TC-API02-04 |
| AC6 | UT25, TC-UI-07 |
| AC7 | UT10, UT11, TC-SESSION-01, TC-SESSION-04, TC-SESSION-05, TC-SESSION-06, TC-AUTHZ-06, TC-AUTHZ-07 |
| AC8 | UT12, UT13, UT14, UT26, TC-SESSION-03, TC-SESSION-07, TC-UI-08 |
| AC9 | UT15, UT30, TC-SESSION-02, TC-UI-10 |
| AC10 | UT27, UT28, UT29, TC-UI-09 |
| AC11 | UT19, TC-AUTHZ-01, TC-AUTHZ-05 |
| AC12 | UT20, UT21, TC-AUTHZ-02, TC-AUTHZ-03, TC-AUTHZ-04, TC-AUTHZ-05 |
| AC13 | UT16, UT17, TC-API02-01, TC-API02-02 |
| AC14 | UT18, TC-GATE-01, TC-GATE-02, TC-GATE-03 |
