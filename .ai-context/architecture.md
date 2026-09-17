# Architecture — Employee Internal Transfer Digital Journey

## 1. Purpose

This document describes the living technical architecture for the **Employee Internal Transfer Digital Journey** within the One-Point Employee Portal.

It defines:

- System boundaries.
- Major application components.
- Data ownership.
- Transfer workflow architecture.
- Integration boundaries.
- Authentication and authorization approach.
- Failure-handling strategy.
- Auditability.
- Technical constraints inherited from `constitution.md`.

Feature-specific implementation decisions belong in the relevant `.plan.md`. Significant architectural changes must be recorded through an ADR.

---

## 2. Architecture Overview

The solution uses a modular web application architecture.

```text
┌──────────────────────────────────────────────┐
│          One-Point Employee Portal           │
│                                              │
│          React + TypeScript Frontend         │
└──────────────────────┬───────────────────────┘
                       │
                       │ REST / JSON
                       ▼
┌──────────────────────────────────────────────┐
│          Internal Transfer Backend           │
│          Node.js + TypeScript + Express      │
│                                              │
│  ┌────────────────────────────────────────┐  │
│  │ API / Controller Layer                 │  │
│  └───────────────────┬────────────────────┘  │
│                      ▼                       │
│  ┌────────────────────────────────────────┐  │
│  │ Application / Service Layer            │  │
│  └───────────────────┬────────────────────┘  │
│                      ▼                       │
│  ┌────────────────────────────────────────┐  │
│  │ Transfer Domain / Workflow             │  │
│  └─────────────┬──────────────┬───────────┘  │
│                │              │              │
│                ▼              ▼              │
│        Persistence       Integration         │
│          Layer              Layer            │
└────────────┬─────────────────┬───────────────┘
             │                 │
             ▼                 ▼
      ┌────────────┐    ┌─────────────────────┐
      │ PostgreSQL │    │ Enterprise Services │
      │            │    │                     │
      │ System of  │    │ Employee / Org Data │
      │ Record     │    │ Payroll             │
      └────────────┘    │ IT Provisioning     │
                        │ Facilities          │
                        └─────────────────────┘
```

The architecture intentionally keeps external systems behind integration boundaries so that transfer-domain logic does not depend directly on external implementation details.

---

## 3. Frontend Architecture

### Technology

- React
- TypeScript
- React Router
- TanStack Query
- Axios
- Tailwind CSS (styling) — see `adr/ADR-0002-tailwind-shadcn-design-system.md`
- shadcn/ui components, vendored into `src/components/ui/` and built on Radix UI primitives

### Responsibilities

The frontend is responsible for:

- Presenting the sign-in screen and holding the signed-in session.
- Presenting only the screens permitted by the signed-in user's roles.
- Displaying transfer request forms.
- Displaying organisational selection data.
- Submitting transfer requests.
- Displaying request details.
- Displaying current workflow status.
- Displaying pending stakeholder actions.
- Displaying role-appropriate actions.
- Presenting validation and API errors.
- Refreshing server state after workflow actions.

### Server State

TanStack Query manages server-derived state such as:

- The signed-in session.
- Transfer requests.
- Request details.
- Organisational reference data.
- Pending actions.
- Workflow action results.

The frontend must not duplicate backend workflow state as an independent source of truth.

The cached server state is cleared on sign-out and whenever a request reports the session has ended,
so one viewer's data can never be rendered to the next.

### Component Layer

Interface primitives live in `src/components/ui/` and are composed by feature screens. A screen must
not restyle a primitive; a new visual variant is added to the primitive itself. Design tokens are
declared once in `src/styles.css`.

Radix UI supplies the keyboard interaction, focus management and `aria` wiring for the interactive
controls, so accessibility behaviour is not re-implemented per screen.

### API Communication

Axios is used for REST communication with the backend.

The API layer should centralise:

- Base configuration.
- Credentialed requests, so the session cookie accompanies every call.
- Authentication handling, including returning the user to sign-in when a session has ended.
- Common error mapping.
- Request/response typing.

---

## 4. Backend Architecture

### Technology

- Node.js
- TypeScript
- Express
- Zod

### Layering

The backend follows a layered modular structure.

```text
Route
  ↓
Controller
  ↓
Application Service
  ↓
Domain / Workflow Logic
  ↓
Repository / Integration Adapter
```

### Route Layer

Responsible for:

- HTTP route registration.
- Middleware composition.
- Authentication middleware.
- Request routing.

### Controller Layer

Responsible for:

- Reading HTTP input.
- Invoking validation.
- Calling application services.
- Mapping service results to HTTP responses.

Controllers must not contain transfer workflow business rules.

### Application Service Layer

Responsible for orchestrating use cases such as:

- Create transfer request.
- Submit transfer request.
- Confirm manager action.
- Approve HR action.
- Retrieve transfer status.
- Determine pending activities.
- Process downstream fulfilment results.
- Complete transfer request.

### Domain / Workflow Layer

Responsible for:

- Valid workflow transitions.
- Transfer business rules.
- Stakeholder action rules.
- Determining whether downstream activities are required.
- Determining whether a request is eligible for completion.

### Repository Layer

Responsible for persistence operations against PostgreSQL.

Business logic must not depend directly on database query implementation.

### Integration Layer

Responsible for communication with organisational systems such as:

- Employee/master-data source.
- Payroll.
- IT provisioning.
- Facilities.

External integration details must not leak into the transfer domain.

---

## 5. Authentication Architecture

The Internal Transfer module does not implement:

- User registration.
- Password management.
- Credential verification.
- Account creation.
- Identity provisioning.

There are two identity sources, and exactly one is active in a given deployment. Both produce the
same authenticated user context, so nothing downstream of the middleware knows which authenticated
the request.

```text
  ┌─ Integrated deployment ──────────┐   ┌─ Assessment deployment ─────────────┐
  │ Hosting portal's authentication  │   │ Portal session authentication       │
  │ adapter verifies the session     │   │ (PORTAL_SESSION_AUTH_ENABLED=true)  │
  └──────────────┬───────────────────┘   └──────────────┬──────────────────────┘
                 │                                      │
                 └──────────────┬───────────────────────┘
                                ▼
                    Authenticated User Context
                                │
                                ├── Portal User ID
                                ├── Employee ID
                                └── Roles / permissions
                                │
                                ▼
                     Deny-by-default guards
```

### Portal Session Authentication

Established by `adr/ADR-0001-portal-session-authentication.md` under the `constitution.md` §5
provision for the project explicitly establishing another mechanism. It exists so the journey can be
demonstrated where no hosting portal is present.

- Sign-in performs **identity selection against employee master data**, not credential verification.
  A portal user absent from employee master data, or holding no role, cannot sign in.
- A session is a row in `portal_sessions`, carrying an absolute expiry and a revocation timestamp.
- The session token is opaque and high-entropy, delivered in an `HttpOnly`, `SameSite=Lax` cookie,
  and persisted only as a SHA-256 hash.
- The mechanism is gated by `PORTAL_SESSION_AUTH_ENABLED`. When disabled, no sign-in route is
  registered and the hosting portal's adapter is the only identity source.

No request header can assert an identity. The former `x-dev-user` development header was removed
rather than disabled.

### Fail-closed rule

An absent, unknown, revoked or expired session produces **no identity**, not an error, and the
deny-by-default guards return 401. A failure to reach the database during session resolution fails
closed rather than continuing unauthenticated.

---

## 6. Authorization Architecture

Authorization is enforced on the backend.

Role and ownership checks are required before performing workflow actions.

Conceptual roles include:

```text
EMPLOYEE      raises and tracks their own transfer requests
MANAGER       confirms requests assigned to them
HR            validates and approves requests awaiting HR action
SUPER_ADMIN   administers employee master data
SYSTEM        downstream/organisational fulfilment processing
```

Permissions are derived from persisted role assignments through the `role_permissions` table, never
from environment configuration:

| Role | Permissions |
|---|---|
| `EMPLOYEE` | `transfer.request` |
| `MANAGER` | `transfer.approve.manager` |
| `HR` | `transfer.approve.hr` |
| `SUPER_ADMIN` | `employee.import`, `transfer.orchestrate` |

A user holding several roles receives the union of their permissions. A caller can never supply or
influence the roles a session receives.

Examples:

- An employee may create and view their own transfer request.
- A manager may perform the manager action only for an employee relationship they are authorised to manage.
- HR may perform HR workflow actions.
- Organisational administration/system processing may perform organisational fulfilment actions.

Frontend role checks are for presentation only and are not security controls. Navigation is chosen
from the roles held, so an unpermitted screen is never mounted — but the backend refuses the action
regardless of what the interface displayed.

---

## 7. Transfer Workflow Architecture

The transfer request is modelled as an explicit persisted workflow.

High-level workflow:

```text
EMPLOYEE
   │
   │ Submit
   ▼
MANAGER CONFIRMATION
   │
   │ Confirm
   ▼
HR VALIDATION / APPROVAL
   │
   │ Approve
   ▼
ORGANISATIONAL UPDATE
   │
   ▼
DOWNSTREAM FULFILMENT
   │
   ├── Payroll ────────┐
   ├── IT ─────────────┤
   └── Facilities ─────┤
                       │
                       ▼
                    COMPLETE
```

Not every downstream service is necessarily required for every transfer.

The workflow layer determines the required activities from the approved transfer context.

---

## 8. Workflow State Model

Workflow states must be explicit rather than inferred from UI state or action history.

The initial state model is conceptually:

```text
DRAFT
  ↓
PENDING_MANAGER_CONFIRMATION
  ↓
PENDING_HR_APPROVAL
  ↓
PENDING_ORG_UPDATE
  ↓
DOWNSTREAM_IN_PROGRESS
  ↓
COMPLETED
```

Exact workflow states and allowed transitions for a feature must be finalised in the relevant specification and technical plan.

Every transition must:

1. Validate the current state.
2. Validate actor authorization.
3. Apply the state change.
4. Record the action/audit information.
5. Trigger the next required processing step where applicable.

---

## 9. Core Data Model

PostgreSQL is the system of record.

The architecture uses logical entities rather than prescribing the final physical schema before feature planning.

### Employee

Represents employee information required by the transfer journey.

Conceptual fields:

```text
Employee
--------
id
employee_code
first_name
last_name
email
current_department_id
current_location_id
current_role_id
manager_id
status
```

For the assessment, employee/master data may be populated through controlled seed/import data.

The transfer module is not intended to become the organisation's authoritative employee-master system.

---

### TransferRequest

Represents the internal transfer request.

Conceptual fields:

```text
TransferRequest
---------------
id
employee_id

current_department_id
current_location_id
current_role_id

proposed_department_id
proposed_location_id
proposed_role_id

effective_date
reason

status
pending_with

created_at
updated_at
```

The current organisational values should be retained with the transfer context where required for historical/audit purposes.

---

### TransferAction

Maintains workflow action history.

```text
TransferAction
--------------
id
transfer_request_id
action_type
actor_id
actor_role
from_status
to_status
comments
created_at
```

This provides traceability for workflow progression.

---

### DownstreamActivity

Tracks downstream fulfilment.

```text
DownstreamActivity
------------------
id
transfer_request_id
activity_type

status
retry_count

last_error
created_at
updated_at
completed_at
```

Possible activity types:

```text
ORG_UPDATE
PAYROLL
IT_PROVISIONING
FACILITIES
```

Possible activity states:

```text
PENDING
IN_PROGRESS
COMPLETED
FAILED
```

The exact physical schema is determined by the relevant technical plan and migration task.

---

## 10. Reference Data

The transfer form requires organisational reference data including:

- Departments/business units.
- Locations.
- Roles/job positions.

Reference data should be obtained through dedicated backend services/repositories.

The frontend should not contain hardcoded organisational structures.

For assessment/demo purposes, controlled seed/import data may provide these values.

---

## 11. API Architecture

The backend exposes REST/JSON APIs.

Conceptual API areas include:

```text
/api/transfer-requests
/api/transfer-requests/:id
/api/transfer-requests/:id/submit
/api/transfer-requests/:id/manager-confirmation
/api/transfer-requests/:id/hr-approval
/api/transfer-requests/:id/activities

/api/reference/departments
/api/reference/locations
/api/reference/roles
```

These paths are architectural examples only.

The authoritative request payloads, response payloads, status codes, validation rules, and exception contracts belong in the relevant `.spec.md`.

---

## 12. Integration Architecture

External organisational systems are accessed through adapters.

```text
Transfer Application Service
          │
          ▼
Integration Interface
          │
    ┌─────┼─────────┬─────────────┐
    ▼     ▼         ▼             ▼
 Employee/Org    Payroll          IT        Facilities
 Adapter         Adapter        Adapter      Adapter
```

The domain layer must not directly call vendor/system-specific clients.

This provides:

- Isolation from external implementation details.
- Easier testing.
- Consistent failure handling.
- Replaceable integration implementations.
- Clear ownership boundaries.

---

## 13. Downstream Orchestration

After HR approval and required organisational processing, the system determines which downstream activities are applicable.

Conceptually:

```text
Approved Transfer
       │
       ▼
Determine Required Activities
       │
       ├── Payroll required? ─────► Payroll Activity
       │
       ├── IT required? ──────────► IT Activity
       │
       └── Facilities required? ──► Facilities Activity
```

Each required activity is tracked independently.

The transfer reaches `COMPLETED` only when every required activity has completed successfully.

---

## 14. Failure Handling

A downstream failure must not destroy or incorrectly advance workflow state.

Example:

```text
Payroll       → COMPLETED
IT            → FAILED
Facilities    → COMPLETED
```

The transfer remains incomplete because a required activity has failed.

The application should expose the pending/failed activity so that progress remains visible.

External-system failures should be represented explicitly rather than converted into generic successful responses.

---

## 15. Retry and Idempotency

Retryable external operations must be designed to avoid duplicate effects.

Conceptually:

```text
Transfer Request ID
        +
Activity Type
        =
Idempotency Context
```

Repeated processing of the same logical downstream activity must not unintentionally create duplicate fulfilment operations.

Retry policies and integration-specific idempotency behaviour must be defined in the relevant feature plan.

---

## 16. Transaction Boundaries

Database changes that represent a single workflow transition should be atomic where possible.

For example:

```text
BEGIN

Validate current transfer state
Validate actor
Insert TransferAction
Update TransferRequest status
Create required activity records

COMMIT
```

External network calls should not be treated as part of a PostgreSQL database transaction.

External integration processing must therefore support partial failure and retry.

---

## 17. Audit Architecture

Important transfer operations must be traceable.

Audit information should answer:

- Who performed the action?
- Which transfer request was affected?
- What action occurred?
- What was the previous state?
- What is the new state?
- When did the action occur?

`TransferAction` provides the workflow-level audit history.

Audit information must not expose unnecessary sensitive employee information.

---

## 18. Logging

Use structured application logging.

Logs should contain technical identifiers such as:

- Transfer request ID.
- Activity ID.
- Operation name.
- Result/status.
- Correlation/request ID where available.

Avoid unnecessary employee PII.

Example:

```text
transfer_request_id=<id>
activity_type=IT_PROVISIONING
operation=downstream_processing
result=failed
```

rather than logging complete employee or request payloads.

---

## 19. Validation

All externally supplied input must be validated on the backend.

Zod is the standard validation mechanism.

Validation includes:

- Required fields.
- Data types.
- Date format.
- Identifier format.
- Allowed values.
- Request structure.

Business validation remains in the application/domain layer.

Therefore:

```text
Zod
   → "Is this request structurally valid?"

Domain / Application Service
   → "Is this operation allowed according to business/workflow rules?"
```

---

## 20. Security Boundaries

Every protected API request follows:

```text
Request
   ↓
Authentication
   ↓
Input Validation
   ↓
Authorization
   ↓
Ownership / Stakeholder Check
   ↓
Business Rule Validation
   ↓
Operation
```

Security rules established in `constitution.md` remain mandatory.

No implementation plan may weaken them.

---

## 21. Testing Architecture

Development follows the mandatory RED → GREEN discipline.

### Backend

Primary tools:

- Jest.
- Supertest.

Tests should cover:

- Application/domain behaviour.
- Workflow transitions.
- Authorization.
- Validation.
- API contracts.
- Persistence boundaries.
- Integration adapters.
- Failure handling.

External integrations should be mocked/stubbed at their adapter boundaries during unit/integration testing.

### Frontend

Primary tools:

- React Testing Library.
- Jest-compatible project test runner.

Tests should focus on observable user behaviour rather than implementation details.

---

## 22. Suggested Project Structure

```text
src/
├── modules/
│   └── transfer/
│       ├── controllers/
│       ├── services/
│       ├── domain/
│       ├── repositories/
│       ├── integrations/
│       ├── validators/
│       ├── routes/
│       └── types/
│
├── modules/
│   └── reference-data/
│
├── middleware/
│   ├── authentication/
│   ├── authorization/
│   └── error-handling/
│
├── infrastructure/
│   ├── database/
│   ├── logging/
│   └── integrations/
│
└── app.ts
```

The exact physical structure may evolve, but the architectural boundaries must remain clear.

---

## 23. Current Architecture Decisions

The following decisions are currently in force:

| Area                    | Decision                                                    |
| ----------------------- | ----------------------------------------------------------- |
| Frontend                | React + TypeScript                                          |
| Routing                 | React Router                                                |
| Server-state management | TanStack Query                                              |
| HTTP client             | Axios                                                       |
| Backend                 | Node.js + TypeScript + Express                              |
| Validation              | Zod                                                         |
| Primary datastore       | PostgreSQL                                                  |
| Redis                   | Transient concerns only when justified                      |
| API style               | REST + JSON                                                 |
| Styling                 | Tailwind CSS v4 with tokenised theme (ADR-0002)             |
| Component layer         | shadcn/ui vendored into the repository, on Radix UI         |
| Authentication          | Portal adapter, or portal session authentication (ADR-0001) |
| Session storage         | PostgreSQL `portal_sessions`; hashed token in HttpOnly cookie |
| Authorization           | Backend-enforced RBAC from persisted role permissions + ownership/stakeholder validation |
| Architecture            | Modular layered architecture                                |
| Workflow                | Explicit persisted state transitions                        |
| External systems        | Isolated through integration adapters                       |
| Reliability             | Explicit partial-failure handling + idempotent retry design |
| Testing                 | Test-first RED → GREEN                                      |
| Architecture changes    | ADR required for significant decisions                      |

These decisions remain authoritative unless deliberately amended through the SDD architecture/ADR process.

---

## 24. Employee Master Data and Import

The Employee Data Import capability is implemented inside the existing API and web applications. PostgreSQL remains authoritative; uploaded workbooks are held only in bounded request memory and are not retained.

```text
Portal identity + employee.import permission
                 |
                 v
POST /api/v1/admin/employees/import
                 |
                 v
bounded multipart upload -> data-only XLSX parser -> row/reference validation
                 |
                 v
single PostgreSQL transaction -> employees -> manager links + employee roles
```

The employee model uses an internal UUID and unique organisation `employee_code` and corporate email. Each employee references an existing department, location, and job position. `manager_employee_id` is a nullable self-reference: null represents a legitimate top-level employee, while supplied managers may already exist or appear elsewhere in the same workbook. Each imported employee receives the controlled `EMPLOYEE` portal role through `employee_roles`.

Database constraints enforce required fields, unique identities, valid organisational foreign keys, valid employment statuses, non-self management, and unique employee-role mappings. Indexes cover organisational assignments, manager lookup, and employment status.

Imports are synchronous and atomic. Structural, row, duplicate, existing-identity, and reference errors prevent all persistence. Employees are inserted before manager links so workbook row order does not affect manager resolution. Any employee, manager, or role write failure rolls back the complete upload. Audit events contain only technical user ID, counts, duration, status, and safe failure classification; workbook content and employee PII are excluded.

The protected `GET /api/v1/admin/employees/import-template` endpoint generates the standard workbook in memory from the same canonical header definition used by the parser. The workbook contains one fictional example row and never queries employee persistence. The frontend exposes this as the “Download sample Excel” action to users with `employee.import`.

---

## 25. Internal Transfer Journey — Implemented Design

All five Internal Transfer features are implemented inside the existing API and web applications. No new service, datastore, queue or broker was introduced, so no ADR was required.

### 25.1 API surface

Gate 1 normalised every Internal Transfer endpoint onto the portal's existing versioned convention. Requests are addressed by their human-readable reference (`TRF-000001`); the internal UUID is never exposed.

```text
GET    /api/v1/internal-transfers/options
POST   /api/v1/internal-transfers
GET    /api/v1/internal-transfers
GET    /api/v1/internal-transfers/pending-approvals
GET    /api/v1/internal-transfers/:requestId/status
GET    /api/v1/internal-transfers/:requestId/approval
POST   /api/v1/internal-transfers/:requestId/approval
POST   /api/v1/internal-transfers/:requestId/rejection
POST   /api/v1/internal-transfers/:requestId/orchestration
PATCH  /api/v1/internal-transfers/:requestId/activities/:activity
GET    /api/v1/internal-transfers/:requestId/confirmation
POST   /api/v1/internal-transfers/:requestId/notifications/completion
```

### 25.2 Data model

```text
employees (+ portal_user_id, unique, nullable)
    1 ─── * employee_transfer_requests
                 1 ─── * transfer_approval_actions
                 1 ─── * transfer_downstream_activities
                 1 ─── * transfer_notifications
```

`employee_transfer_requests` holds the employee's organisational snapshot at submission alongside the proposed assignment, so later master-data changes cannot rewrite history. A partial unique index enforces BUS-RULE-011 (`status NOT IN ('COMPLETED','REJECTED')`), making one-active-request-per-employee a database guarantee rather than only an application check.

`portal_user_id` maps a verified portal identity to an employee record. Every feature derives employee identity from it; no endpoint accepts an employee identifier from the client.

### 25.3 Workflow state machine

```text
SUBMITTED ──system──► PENDING_MANAGER_APPROVAL ──manager──► PENDING_HR_APPROVAL ──hr──► APPROVED
                                │                                   │                      │
                             reject                              reject                 orchestration
                                ▼                                   ▼                      ▼
                            REJECTED                            REJECTED            IN_PROGRESS ──► COMPLETED
```

Transitions are declared in one table in `transfer-approval.workflow.ts`; anything absent is refused. Each decision is applied with a status-conditional `UPDATE` inside a transaction that also appends the history row, so concurrent or stale approvals cannot both win and status can never diverge from history. `APPROVED` means the approval workflow finished, not that the transfer is operationally complete.

### 25.4 Downstream orchestration

Applicability is derived from the approved transfer, each rule traced to a BRD business rule: organisational update always; Payroll on department or role change (BUS-RULE-014); IT on department, role or location change (BUS-RULE-016); Facilities on location change (BUS-RULE-015). Non-applicable activities are stored as `NOT_REQUIRED` and never block completion.

The organisational update is applied inside the initialisation transaction because it is the record other teams depend on. Payroll, IT and Facilities sit behind a `DownstreamAdapter` interface with clearly labelled simulated implementations, since no production contract was supplied. A unique `(transfer_request_id, activity_type)` constraint makes orchestration idempotent. There is no automatic retry: reprocessing is an explicit authorised `PATCH` on the activity, which keeps retries bounded by construction. A transfer reaches `COMPLETED` only when every required activity is `COMPLETED`.

### 25.5 Status tracking and completion

Status tracking owns no state. It composes the employee-facing view from the request, approval history and downstream activities, and returns business functions rather than individual approvers, with no error codes, retry counts or internal identifiers. Ownership is enforced inside the SQL predicate, so another employee's request simply does not match.

Completion confirmation is portal-only. A notification is a consequence of a committed `COMPLETED` state and can never produce one; a unique `(transfer_request_id, event_type)` constraint makes reprocessing idempotent, and a notification failure never reverts a completed transfer.

### 25.6 Verified against live PostgreSQL

The full chain — import → submit → manager approval → HR approval → downstream fulfilment → completion → confirmation — was executed against PostgreSQL 18 with all seven migrations applied. That run caught two defects that mocked repository tests could not: a bind parameter reused in two type contexts, and `DATE` values shifted a day backwards by UTC formatting. Both are fixed, and the date rule is now covered by `lib/dates.test.ts`.

---

## 26. Portal Authentication — Implemented Design

Implemented inside the existing API and web applications. No new service or datastore was
introduced; PostgreSQL remains the system of record. See
`adr/ADR-0001-portal-session-authentication.md` and
`specs/portal-authentication.spec.md`.

### 26.1 API surface

| API | Method | Path | Authentication |
|---|---|---|---|
| `portal-authentication.API01` | GET | `/api/v1/auth/accounts` | None — reachable before sign-in |
| `portal-authentication.API02` | POST | `/api/v1/auth/session` | None — establishes the session |
| `portal-authentication.API03` | GET | `/api/v1/auth/session` | Session cookie |
| `portal-authentication.API04` | DELETE | `/api/v1/auth/session` | Session cookie (optional) |

The router is registered only when `PORTAL_SESSION_AUTH_ENABLED=true`. When it is false the paths
fall through to the standard not-found handler.

### 26.2 Data model

```text
role_permissions          portal_sessions
├── role_id   → roles     ├── id
└── permission            ├── token_hash   (unique, SHA-256 hex)
                          ├── employee_id  → employees
                          ├── portal_user_id
                          ├── created_at
                          ├── expires_at
                          └── revoked_at
```

Migrations `008_portal_sessions.sql` (schema and role permissions) and
`009_local_demo_super_admin.sql` (local demo fixture only).

### 26.3 Session resolution

Resolution is one indexed lookup on `token_hash`, with revocation and expiry evaluated in SQL and
the role-derived permissions aggregated in the same query. Authenticating a request therefore costs
a single round trip, and no caller can forget to check whether a session is still usable.

### 26.4 Module layout

```text
apps/api/src/features/portal-session/
├── portal-session.routes.ts       API01–API04
├── portal-session.middleware.ts   cookie → req.portalIdentity
├── portal-session.mount.ts        configuration gate
├── portal-session.service.ts      sign-in, resolve, sign-out
├── portal-session.repository.ts   parameterised SQL
├── portal-session.tokens.ts       generation and hashing
├── portal-session.cookies.ts      cookie serialisation and parsing
├── portal-session.roles.ts        role presentation
├── portal-session.errors.ts       single indistinguishable failure
└── portal-session.types.ts
```

### 26.5 Verified against live PostgreSQL

Verified on 2026-09-17 against the full containerised stack: unauthenticated requests refused;
`x-dev-user` not honoured; sign-in as each seeded portal user; a Super Administrator import of an
employee workbook succeeding while the same upload from an Employee session returned 403; sign-in
bodies supplying `roles`/`permissions` ignored; sign-out revoking the session and a replayed cookie
refused.

---

## 27. Design System — Implemented Design

Established by `adr/ADR-0002-tailwind-shadcn-design-system.md`.

```text
apps/web/src/
├── styles.css              design tokens + Tailwind entry point
├── lib/utils.ts            cn() class composition
├── components/ui/          vendored shadcn/ui primitives
│   ├── alert, badge, button, card, input, label,
│   └── select, separator, skeleton, textarea
├── components/AppShell.tsx header, identity display, role-aware navigation
└── features/…              screens compose the primitives
```

Tokens are declared as CSS custom properties on `:root` and exposed through `@theme inline`, with a
dark variant, so the palette changes in one place. Per-screen CSS rules no longer exist.

Radix primitives are not native form controls, so tests drive them by role and accessible name and
the Vitest setup file provides the pointer and layout shims jsdom lacks. What the tests assert —
user-observable behaviour — is unchanged.
