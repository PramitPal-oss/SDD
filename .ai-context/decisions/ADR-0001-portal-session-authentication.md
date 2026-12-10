# ADR-0001 — Portal Session Authentication for the Assessment Deployment

## Status

Accepted — 2026-12-07

## Context

`constitution.md` §5 states that authentication must use the existing One-Point Employee Portal authentication mechanism "unless the project explicitly establishes another mechanism". `architecture.md` §5 accordingly describes the Internal Transfer module as a consumer of an upstream authenticated user context and does not implement authentication itself.

The implemented system honours that contract through `req.portalIdentity`, which the hosting portal's authentication adapter is expected to populate. For local execution the API instead trusted an `x-dev-user` request header whenever `NODE_ENV=development` and `DEV_AUTH_ENABLED=true`, and the web application rendered an "acting as" dropdown that set that header. Permissions came from the `DEV_AUTH_PERMISSIONS` environment variable and were therefore identical for every actor.

That arrangement has three problems for an assessment deployment:

1. **There is no sign-in.** The journey's first business stage — a user arriving at the portal and being identified — is not demonstrable, and BR-023 to BR-026 cannot be evidenced.
2. **Permissions are global, not per user.** Because `DEV_AUTH_PERMISSIONS` applies to every request, every demo actor holds `employee.import`. BUS-RULE-025 ("only a Super Administrator may import employee master data") cannot be demonstrated or tested end to end.
3. **A spoofable header is the only identity.** Any caller can name any user. This is acceptable as an explicitly flagged development shim but cannot back a screen that claims to be a login.

The alternative of leaving authentication entirely to a portal that does not exist in the assessment environment means the delivered system cannot demonstrate role-based access at all, which BR-019 and success criterion 12 require.

## Decision

The project explicitly establishes a **portal session authentication mechanism owned by this module**, used when the hosting portal's authentication adapter is absent.

1. **Identity source.** Sign-in resolves an existing employee master-data record by its `portal_user_id`. Sign-in never creates, invites or provisions a user. A portal user that is not present in employee master data cannot sign in.

2. **No credential verification.** Credential verification (passwords, MFA, enterprise IdP federation) remains an existing platform responsibility and stays out of scope per BRD §15. The sign-in screen presents the portal users available in the loaded employee master data and the user selects which one they are acting as. This is an *identity selection* mechanism, not a credential check, and the specification and the sign-in screen both say so in those terms.

3. **Server-side sessions.** A successful sign-in creates a row in `portal_sessions` and returns an opaque, high-entropy token in an `HttpOnly`, `SameSite=Lax` cookie. Only the SHA-256 hash of the token is persisted, so a database disclosure does not yield usable session tokens. Sessions carry an absolute expiry and can be revoked by sign-out. The cookie is marked `Secure` whenever the API is not served over plain HTTP locally.

4. **Roles and permissions come from the database.** Permissions are derived from the signed-in employee's roles through a `role_permissions` table, not from environment configuration. `SUPER_ADMIN` is introduced and is the only role granted `employee.import` and `transfer.orchestrate`.

5. **The `req.portalIdentity` contract is unchanged.** Session resolution is one more middleware that populates the same structure the portal adapter populates. Every downstream guard, service and ownership rule is untouched, so the module remains deployable behind a real portal by disabling this mechanism.

6. **The mechanism is explicitly gated.** Session sign-in is served only when `PORTAL_SESSION_AUTH_ENABLED=true`. When it is disabled the sign-in endpoints return 404 and the only route to an identity is the hosting portal's adapter. The spoofable `x-dev-user` header path is **removed**, not merely disabled.

## Consequences

### Positive

- BR-023 to BR-027 and BUS-RULE-022 to BUS-RULE-026 become demonstrable and testable.
- Per-user permissions make the Super Administrator boundary real: an Employee session receives a 403 from the import API, not merely a hidden nav item.
- Removing the `x-dev-user` header removes a header-spoofing path that existed in every development build.
- Sessions are revocable, which a stateless token would not be without extra machinery.
- The portal-adapter integration path is preserved intact, so adopting the real portal is a configuration change.

### Negative

- The module now owns authentication state, which `architecture.md` §5 previously placed entirely upstream. §5 is amended to describe both paths.
- A new table (`portal_sessions`) and a new migration are introduced, plus a periodic expiry concern.
- Identity selection without credential verification must never be mistaken for production authentication. This is mitigated by the environment gate, by explicit wording on the sign-in screen, and by the security section of the feature specification.

### Rejected alternatives

| Alternative | Reason for rejection |
|---|---|
| Keep the `x-dev-user` header and style a screen around it | Cannot express per-user permissions; leaves a spoofable header in the product; no session to sign out of. |
| Signed JWT held in `localStorage` | Not revocable without a denylist, and a token in `localStorage` is readable by any injected script. Server-side sessions were preferred for a screen presented as a login. |
| Password credentials stored in the employees table | Introduces password storage, reset and lockout journeys that BRD §15 explicitly places out of scope, for no assessment benefit. |
| No authentication; rely on the hosting portal only | The assessment environment has no hosting portal, so role-based access could not be demonstrated at all. |

## Affected artefacts

- `.ai-context/constitution.md` §5 — satisfied through this ADR's explicit establishment of another mechanism.
- `.ai-context/architecture.md` §5, §6, §23, §26.
- `.ai-context/BRD.md` — BR-023 to BR-028, BUS-RULE-022 to BUS-RULE-026, AS-014, AS-015.
- `.ai-context/specs/portal-authentication.spec.md` — new feature specification.
- `.ai-context/specs/employee-data-import.spec.md` — access is now the `SUPER_ADMIN` role holding `employee.import`.

## Review

| Review | Outcome |
|---|---|
| Engineering | Accepted 2026-12-07 |
| Security | Accepted 2026-12-07, conditional on the environment gate, the removal of the `x-dev-user` header, token hashing at rest, and the sign-in screen stating that no credential check is performed. |
