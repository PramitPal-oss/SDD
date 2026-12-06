# Plan: Portal Authentication and Role-Based Access

## Plan ID

`portal-authentication`

## Derived From

- `.ai-context/specs/portal-authentication.spec.md`
- `.ai-context/decisions/ADR-0001-portal-session-authentication.md`
- `.ai-context/decisions/ADR-0002-tailwind-shadcn-design-system.md`

## Related Context

- `.ai-context/constitution.md`
- `.ai-context/architecture.md`
- `.ai-context/BRD.md`
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`

---

## 1. Technical Objective

Introduce a sign-in stage and a per-user authenticated session for the Internal Transfer portal, such that:

- every Internal Transfer and employee-administration API is reached only with an established session;
- the session's permissions are derived from persisted role assignments rather than from environment configuration;
- `SUPER_ADMIN` is the only role that can import employee master data;
- the existing `req.portalIdentity` contract, and therefore every existing guard, service and ownership rule, is unchanged;
- the spoofable `x-dev-user` header is removed;
- the whole mechanism can be switched off by configuration so the hosting portal's adapter remains the production identity source.

The plan also covers the presentation change required by BR-028 and ADR-0002, because the sign-in screen and the role-aware application shell are the first consumers of the new component layer.

---

## 2. Architecture Approach

Sign-in is a new backend feature module in the existing API, following the layering already used by `employee-import` and `transfer-request`:

```text
routes  →  service  →  repository  →  PostgreSQL
                ↑
          domain (role → permission mapping)
```

Session resolution is expressed as middleware that populates `req.portalIdentity`. It sits in exactly the position the development header shim occupied, so no downstream code changes:

```text
request
   │
   ▼
portalSessionAuthentication   ← reads cookie, resolves session, sets req.portalIdentity
   │                             (registered only when PORTAL_SESSION_AUTH_ENABLED=true)
   ▼
requirePortalIdentity         ← unchanged, deny-by-default
   │
   ▼
requireEmployeeImportPermission / requireOrchestrationPermission   ← unchanged
   │
   ▼
feature routes                ← unchanged
```

In an integrated deployment the first box is replaced by the hosting portal's authentication adapter. Nothing below it knows which produced the identity.

### Why middleware rather than a guard per route

Every existing route already assumes `req.portalIdentity` may be present. Resolving the session once per request keeps the change additive and keeps a single place where a session is validated.

---

## 3. Components Affected

### Database

| Object | Change |
|---|---|
| `roles` | New row `SUPER_ADMIN` |
| `role_permissions` | **New table** — persisted role → permission mapping |
| `portal_sessions` | **New table** — server-side sessions |
| `employees` | No change; `portal_user_id` already exists (migration 003) |
| Local demo fixtures | New Super Administrator demo employee |

### Backend

| Component | Change |
|---|---|
| `src/features/portal-session/portal-session.types.ts` | New — session, account and identity types |
| `src/features/portal-session/portal-session.errors.ts` | New — typed sign-in failures |
| `src/features/portal-session/portal-session.tokens.ts` | New — token generation and hashing |
| `src/features/portal-session/portal-session.cookies.ts` | New — cookie name, serialisation, parsing |
| `src/features/portal-session/portal-session.repository.ts` | New — accounts, session create/read/revoke |
| `src/features/portal-session/portal-session.service.ts` | New — sign-in, resolve, sign-out |
| `src/features/portal-session/portal-session.routes.ts` | New — API01–API04 |
| `src/features/portal-session/portal-session.middleware.ts` | New — cookie → `req.portalIdentity` |
| `src/middleware/portalAuth.ts` | `createDevelopmentPortalIdentity` **removed**; guards unchanged |
| `src/config/env.ts` | `DEV_AUTH_*` removed; `PORTAL_SESSION_*` added |
| `src/app.ts` | Wire session middleware and routes behind the flag |

### Frontend

| Component | Change |
|---|---|
| `src/features/auth/authApi.ts` | New — API01–API04 client |
| `src/features/auth/SessionProvider.tsx` | New — session context backed by TanStack Query |
| `src/features/auth/LoginPage.tsx` | New — sign-in screen |
| `src/features/auth/roles.ts` | New — role labels and screen-permission mapping |
| `src/features/demo/demoIdentity.ts` | **Removed** — replaced by the session |
| `src/lib/apiClient.ts` | `withCredentials`; `x-dev-user` interceptor removed; 401 handling |
| `src/components/ui/*` | New — vendored shadcn/ui primitives (ADR-0002) |
| `src/components/AppShell.tsx` | New — header, identity display, role-aware navigation |
| `src/lib/utils.ts` | New — `cn` class merge helper |
| `src/styles.css` | Reduced to theme tokens and Tailwind entry |
| All five feature screens | Rebuilt on the component layer |

---

## 4. Data Model

### 4.1 `role_permissions`

```text
role_permissions
├── role_id      uuid   NOT NULL  REFERENCES roles(id) ON DELETE CASCADE
├── permission   varchar(100) NOT NULL
└── PRIMARY KEY (role_id, permission)
```

Seeded mapping:

| Role | Permission |
|---|---|
| `EMPLOYEE` | `transfer.request` |
| `MANAGER` | `transfer.approve.manager` |
| `HR` | `transfer.approve.hr` |
| `SUPER_ADMIN` | `employee.import` |
| `SUPER_ADMIN` | `transfer.orchestrate` |

`transfer.request`, `transfer.approve.manager` and `transfer.approve.hr` are not consumed by any existing route guard — the transfer, approval and status features authorise through ownership and stakeholder rules, which remain authoritative. They exist so the web application can decide which navigation to present, and so that a future guard has a persisted permission to check. They are **not** a substitute for the ownership rules.

### 4.2 `portal_sessions`

```text
portal_sessions
├── id           uuid PRIMARY KEY DEFAULT gen_random_uuid()
├── token_hash   char(64)     NOT NULL UNIQUE   -- SHA-256 hex of the opaque token
├── employee_id  uuid         NOT NULL REFERENCES employees(id) ON DELETE CASCADE
├── portal_user_id varchar(150) NOT NULL        -- denormalised for identity resolution
├── created_at   timestamptz  NOT NULL DEFAULT now()
├── expires_at   timestamptz  NOT NULL
└── revoked_at   timestamptz  NULL
```

The plaintext token is never stored. `token_hash` is unique and indexed, so session resolution is a single index lookup.

### 4.3 Indexing

| Index | Purpose |
|---|---|
| `portal_sessions_token_hash_key` (unique) | Session resolution on every authenticated request |
| `portal_sessions_employee_idx` | Revoking a user's sessions; housekeeping |
| `portal_sessions_expires_idx` | Expired-row housekeeping |

---

## 5. Session Token Design

| Concern | Decision |
|---|---|
| Generation | `crypto.randomBytes(32).toString('base64url')` — 256 bits of entropy |
| Transport | `HttpOnly` cookie named `portal_session` |
| Storage | SHA-256 hex of the token, in `portal_sessions.token_hash` |
| Comparison | Hash the presented token and look it up by unique index — no plaintext comparison, no timing-sensitive compare needed |
| Lifetime | 8 hours absolute, from `PORTAL_SESSION_TTL_HOURS`; no sliding renewal |
| Revocation | `revoked_at` set on sign-out; resolution rejects revoked rows |
| Cookie flags | `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` = TTL, and `Secure` when `PORTAL_SESSION_COOKIE_SECURE=true` |

`SameSite=Lax` is sufficient because the deployed portal serves the API under the same origin through the nginx `/api` proxy. A cross-origin development setup (Vite on 5173, API on 4000) requires `CORS_ORIGIN` to name the web origin and `credentials: true`, which the existing CORS configuration already sets.

### Why hashing at rest

A session token is a bearer credential. Storing it in plaintext means a read-only database disclosure hands an attacker live sessions. Hashing costs one SHA-256 per request and removes that.

---

## 6. Sign-In Processing

```text
POST /api/v1/auth/session { portalUserId }
        │
        ▼
  validate payload (zod)                      → 400 on failure
        │
        ▼
  repository.findAccountByPortalUserId()
        │
        ├── not found                         → 401 SIGN_IN_FAILED
        ├── found but holds no role           → 401 SIGN_IN_FAILED  (same message)
        │
        ▼
  generate token, hash it
        │
        ▼
  repository.createSession(hash, employee, expiresAt)
        │
        ▼
  Set-Cookie + 201 { user: identity without token }
```

Both failure causes return the same body. Distinguishing them would let a caller enumerate which portal user identifiers exist.

The request body is parsed with a strict zod object so that `roles`, `permissions` or any other supplied field is discarded rather than reaching the service (AC5).

---

## 7. Session Resolution

```text
request with Cookie: portal_session=<token>
        │
        ▼
  parse cookie header                → absent: next() with no identity
        │
        ▼
  hash token, repository.findActiveSession(hash)
        │   WHERE token_hash = $1
        │     AND revoked_at IS NULL
        │     AND expires_at > now()
        │
        ├── no row                   → next() with no identity → guards return 401
        │
        ▼
  load roles + permissions for the employee
        │
        ▼
  req.portalIdentity = { userId: portal_user_id, permissions, roles, employeeId, displayName }
```

Resolution never throws on an invalid token; it simply produces no identity, and the existing deny-by-default guards do the rest. A database failure during resolution surfaces through the standard error handler as a 500 and does not silently grant access.

Expiry and revocation are evaluated in SQL so that a single query answers "is this session usable".

### Query count

One query for the session row plus one for roles and permissions, or a single joined query returning the session with aggregated permissions. The implementation uses one joined query returning the session row with `array_agg` of role codes and permissions, so authentication costs one round trip.

---

## 8. Permission Derivation

Permissions are read from `role_permissions` for the roles held by the signed-in employee, as a set union. The API never receives permissions from the caller, and `DEV_AUTH_PERMISSIONS` is deleted from the environment schema so no environment can grant a permission to everyone.

`PortalIdentity` gains `roles`, `employeeId` and `displayName` alongside the existing `userId` and `permissions`. The added fields are optional in the type so that existing tests constructing a bare identity continue to compile.

---

## 9. API Integration

| API | Method | Path | Auth |
|---|---|---|---|
| API01 | GET | `/api/v1/auth/accounts` | None — pre-sign-in |
| API02 | POST | `/api/v1/auth/session` | None — establishes the session |
| API03 | GET | `/api/v1/auth/session` | Session cookie |
| API04 | DELETE | `/api/v1/auth/session` | Session cookie (optional) |

The router is registered inside `if (env.PORTAL_SESSION_AUTH_ENABLED)`. When the flag is false the paths fall through to the existing `notFound` handler and return 404, satisfying AC14 without a special-case branch.

### Why API01 is unauthenticated

The sign-in screen must render before a session exists. The endpoint returns only display name, portal user identifier and role codes — the minimum needed to render the list — and no email, employee code or manager relationship. This is a deliberate, specification-recorded disclosure for an assessment deployment, and it disappears entirely when the mechanism is disabled.

---

## 10. Authorisation Changes

| Guard | Before | After |
|---|---|---|
| `requirePortalIdentity` | Unchanged | Unchanged |
| `requireEmployeeImportPermission` | `employee.import` from `DEV_AUTH_PERMISSIONS`, held by every actor | `employee.import` from `role_permissions`, held only by `SUPER_ADMIN` |
| `requireOrchestrationPermission` | As above | As above |
| Ownership / stakeholder rules | Unchanged | Unchanged |

This is the substantive security improvement: the import boundary becomes real rather than nominal, because an Employee session genuinely lacks the permission.

---

## 11. Frontend Architecture

### Session state

`SessionProvider` wraps the application and owns one TanStack Query for API03:

| Concern | Decision |
|---|---|
| Query key | `['session']` |
| `retry` | `false` — a 401 is an answer, not a failure to retry |
| `staleTime` | 5 minutes |
| Sign-in | Mutation on API02, then `setQueryData(['session'])` with the returned user |
| Sign-out | Mutation on API04, then `queryClient.clear()` so no previous user's data survives |
| 401 from any other call | Axios response interceptor clears the session query, returning the user to sign-in (AC9, AC30) |

`queryClient.clear()` on sign-out matters: without it, the next user to sign in on the same browser would briefly see the previous user's cached approvals.

No new global state library is introduced, satisfying `constitution.md` §1.

### Rendering decision

```text
session query
├── pending      → full-screen loading state
├── error / 401  → LoginPage
└── success      → AppShell with role-permitted screens
```

Screens are selected from role, not fetched then hidden, so an unpermitted screen is never mounted and never issues its API calls.

### Component layer (ADR-0002)

shadcn/ui primitives are vendored into `src/components/ui/`. Feature screens compose them. The `@/` path alias is added to `tsconfig.app.json` and `vite.config.ts` so vendored components resolve the way shadcn/ui ships them.

Tailwind v4 is wired through `@tailwindcss/vite`, with tokens declared in `src/styles.css` under `@theme inline`.

---

## 12. Security Considerations

| Risk | Mitigation |
|---|---|
| Header-spoofed identity | `x-dev-user` removed entirely; identity comes only from a session row or the portal adapter |
| Token theft via script | `HttpOnly` cookie; token never in a response body or in `localStorage` |
| Token disclosure from the database | Only a SHA-256 hash is persisted |
| Session fixation | The token is generated server-side on each sign-in; no caller-supplied session identifier is accepted |
| Privilege escalation through the request | Roles and permissions are read from the database; a strict zod schema discards caller-supplied role fields |
| CSRF | `SameSite=Lax` blocks cross-site cookie attachment on state-changing methods; the API is same-origin behind the nginx proxy; CORS is restricted to a configured origin with credentials |
| User enumeration | Unknown user and role-less user return an identical 401 |
| Stale cache across users | `queryClient.clear()` on sign-out |
| Mechanism enabled by accident in production | Disabled by default; `PORTAL_SESSION_AUTH_ENABLED` must be set explicitly, and the deployment documentation states it must be false behind the hosting portal |
| Session data in logs | Tokens, hashes and cookie values are never logged; sign-in/sign-out log the portal user identifier only |

### Rate limiting

`constitution.md` §5 requires an explicit rate-limit decision for every new endpoint.

| Endpoint | Decision |
|---|---|
| API01 accounts | No feature-level limit. Read-only, returns a bounded list, available only while the mechanism is enabled. |
| API02 sign-in | No feature-level limit. There is no credential to brute-force; sign-in requires naming a portal user that must already exist, and the endpoint grants nothing an attacker could not obtain from API01 in the same deployment. |
| API03 session | No feature-level limit. Single indexed lookup. |
| API04 sign-out | No feature-level limit. Idempotent. |

A platform-wide request rate limit remains an open platform decision, recorded here and unchanged by this feature. If credential verification is ever introduced, API02 requires a per-identifier throttle and this decision must be revisited.

---

## 13. Failure Handling

| Failure | Behaviour |
|---|---|
| Malformed sign-in payload | 400 with field-level validation detail |
| Unknown or role-less portal user | 401 `SIGN_IN_FAILED`, identical message for both |
| No cookie | No identity; the guard returns 401 |
| Unknown, revoked or expired token | No identity; the guard returns 401; the cookie is not silently reissued |
| Database unavailable during resolution | 500 from the shared error handler; access is never granted on failure |
| Database unavailable during sign-in | 500; no cookie is set |
| Sign-out with no session | 204, no disclosure |
| Web application receives 401 | Session query is cleared and the sign-in screen returns |

Failing closed is the rule: any uncertainty in session resolution produces no identity.

---

## 14. Observability and Audit

Structured log events, using technical identifiers only:

| Event | Fields |
|---|---|
| `portal.signin.succeeded` | `portalUserId`, `sessionId` |
| `portal.signin.failed` | `reason` (`NO_ELIGIBLE_ACCOUNT`), no identifier echoed back |
| `portal.signout` | `sessionId` |

Tokens, token hashes, cookie values, emails and employee names are never logged. The failed-sign-in event deliberately does not log the submitted identifier, so the log cannot become an enumeration oracle.

It also carries a single reason. The resolving query joins employee roles, so an unknown portal user and a role-less one produce no row either way: the two causes are indistinguishable in the implementation, not merely merged in the response.

---

## 15. Transaction Strategy

Sign-in is a single `INSERT`; sign-out is a single `UPDATE`; resolution is a single `SELECT`. No multi-statement transaction is required, so none is introduced.

---

## 16. Migration Strategy

| Migration | Contents |
|---|---|
| `008_portal_sessions.sql` | `SUPER_ADMIN` role; `role_permissions` table and seed; `portal_sessions` table and indexes |
| `009_local_demo_super_admin.sql` | Local demo Super Administrator employee and role assignment |

Both are idempotent (`IF NOT EXISTS`, `ON CONFLICT DO NOTHING`), matching the existing migrations and the compose file that re-applies every migration on start.

Migration 009 carries the same warning as 007: local demo fixtures, not product data.

---

## 17. Testing Approach

### Backend (Jest + Supertest)

| Area | Coverage |
|---|---|
| Domain | Permission union across multiple roles |
| Tokens | Token entropy/shape; hash stability; hash ≠ token |
| Cookies | Serialisation flags; header parsing including multiple cookies and absent cookie |
| Service | Sign-in success; unknown user; role-less user; identical failure messages; resolve valid/expired/revoked/unknown; sign-out |
| Routes | API01–API04 contracts; 400/401/404 paths; cookie set and cleared; token absent from body; caller-supplied roles ignored |
| Middleware | Cookie → identity; no cookie → no identity; invalid cookie → no identity |
| Authorisation | `SUPER_ADMIN` reaches import; `EMPLOYEE` and `HR` receive 403 for import and template |
| Gate | Routes return 404 when the mechanism is disabled |

Repository tests use a stubbed `pg` pool, consistent with `employee-import.repository.test.ts`.

### Frontend (Vitest + React Testing Library)

| Area | Coverage |
|---|---|
| `LoginPage` | Accounts listed; selection and submit; API error surfaced; user stays on the screen after failure |
| `SessionProvider` | Pending, unauthenticated and authenticated states |
| `App` | Sign-in screen when unauthenticated; portal when authenticated; sign-out returns to sign-in |
| Role navigation | Employee, Manager, HR and `SUPER_ADMIN` each see only their permitted screens |
| Identity display | Signed-in name and role rendered |
| Existing screens | Re-verified against the rebuilt component layer |

Radix-based controls require jsdom shims (`hasPointerCapture`, `setPointerCapture`, `releasePointerCapture`, `scrollIntoView`, `ResizeObserver`) in `src/test/setup.ts`. Tests continue to assert user-observable behaviour by role and accessible name, per `constitution.md` §4.

---

## 18. Constitution Check

| Rule | Compliance |
|---|---|
| §1 Frontend stack | React, TypeScript, TanStack Query, Axios retained. No new state library. Tailwind/shadcn are presentation only, recorded in ADR-0002. |
| §1 Backend stack | Node, TypeScript, Express, Zod. |
| §1 Data storage | PostgreSQL only. Redis not used for sessions. |
| §2 Architecture | New feature module follows the existing layering; no new service. |
| §3 API standards | Four contracts specified before implementation; consistent response envelope. |
| §4 Testing | Test-first, RED before GREEN, behavioural tests for authorisation. |
| §5 Security | Server-side authorisation unchanged; secrets absent; parameterised SQL; explicit rate-limit decision; identity header removed. |
| §5 Authentication | `constitution.md` §5 permits another mechanism when the project explicitly establishes one — ADR-0001 does so. |
| §6 Data protection | Accounts endpoint is minimised; no employee data in logs. |
| §7 Workflow integrity | Untouched. |
| §13 AI usage | Open questions were resolved by the project owner before implementation, not invented. |
| §16 ADR | ADR-0001 and ADR-0002 recorded. |

---

## 19. Architecture Documentation Update

`architecture.md` is updated on completion:

- §3 Frontend Architecture — component layer and session state.
- §5 Authentication Architecture — both identity paths and the configuration gate.
- §6 Authorization Architecture — `SUPER_ADMIN` and database-derived permissions.
- §23 Current Architecture Decisions — authentication, styling and component-layer rows.
- §26 — new section describing the implemented sign-in design.
- §27 — new section describing the design system.

---

## 20. Explicitly Deferred

| Deferred | Reason |
|---|---|
| Credential verification | BRD §15 keeps password journeys out of scope; ADR-0001 records the boundary. |
| Sliding session renewal | Absolute expiry is sufficient for an 8-hour assessment session. |
| Expired-session reaping job | Expiry is enforced on read; row growth is not a correctness concern at assessment scale. |
| Role administration UI | Roles are a property of employee master data (BRD §15). |
| Sign-in audit screen | No approved specification requires it. |
| Per-endpoint rate limiting | Recorded as an open platform decision in §12. |
| Multi-tab session synchronisation | A 401 returns any tab to sign-in, which is sufficient. |

---

## 21. Sequencing

1. Migrations — roles, permissions, sessions, demo administrator.
2. Backend domain, tokens and cookies.
3. Backend repository and service.
4. Backend routes and middleware; remove the header shim and `DEV_AUTH_*`.
5. Authorisation verification for the import boundary.
6. Frontend design-system foundation (Tailwind, primitives, alias).
7. Frontend session provider, sign-in screen and application shell.
8. Rebuild existing screens on the component layer.
9. Documentation and traceability.

Steps 1–5 are independently testable and leave the application working before any frontend change begins.

---

## 22. Dependencies

| Dependency | Reason | Review |
|---|---|---|
| None added (backend) | Token generation uses `node:crypto`; the cookie header is parsed by a small reviewed helper rather than adding `cookie-parser`; Express sets cookies natively | — |
| `tailwindcss`, `@tailwindcss/vite`, `tw-animate-css` | ADR-0002 styling | Reviewed |
| `class-variance-authority`, `clsx`, `tailwind-merge` | Component variant and class composition | Reviewed |
| `lucide-react` | Icon set used by shadcn/ui | Reviewed |
| `@radix-ui/react-slot`, `@radix-ui/react-label`, `@radix-ui/react-select`, `@radix-ui/react-separator` | Accessible primitives behind the vendored components | Reviewed |

Only primitives actually used are installed, per ADR-0002.
