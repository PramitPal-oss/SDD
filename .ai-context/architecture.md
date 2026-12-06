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
- Tailwind CSS (styling) — see `decisions/ADR-0002-tailwind-shadcn-design-system.md`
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

Established by `decisions/ADR-0001-portal-session-authentication.md` under the `constitution.md` §5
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
MANAGER       confirms requests raised by their direct reports
HR            validates and approves requests for the employees mapped to them
HRVP          departmental HR escalation; fallback HR approver
CRO           organisation-level authority; approves escalated transfers; organisation-wide read
SUPER_ADMIN   administers employee master data
SYSTEM        downstream/organisational fulfilment processing
```

Permissions are derived from persisted role assignments through the `role_permissions` table, never
from environment configuration:

| Role | Permissions |
|---|---|
| `EMPLOYEE` | `transfer.request`, `employee.read.self` |
| `MANAGER` | `transfer.approve.manager`, `employee.read.reports` |
| `HR` | `transfer.approve.hr`, `employee.read.assigned` |
| `HRVP` | `transfer.approve.hr`, `employee.read.department` |
| `CRO` | `transfer.approve.cro`, `employee.read.organisation` |
| `SUPER_ADMIN` | `employee.import`, `transfer.orchestrate` |

A user holding several roles receives the union of their permissions. A caller can never supply or
influence the roles a session receives.

`CRO` holds organisation-wide **read** and the escalated approval, and nothing else: it cannot
change employee data, import employee master data, or start downstream orchestration.
Organisation-wide visibility is not organisation-wide authority to change data (ADR-0003 PDD-008).

### Permissions say what; relationships say to whom

A permission answers "what kind of thing may this user do". It cannot answer "to which employee".
That second question is decided by the employee's **own organisational relationships**:

| Basis | The viewer is |
|---|---|
| `SELF` | the employee themselves |
| `MANAGER` | the employee's direct reporting manager |
| `HR` | the HR mapped to the employee's department **and** location |
| `HRVP` | the HR Vice President of the employee's department |
| `CRO` | an organisation-level authority — organisation-wide, read only |

Anything else is a refusal. One pure function, `resolveAccessBasis`, is the authority, and the
employee directory, transfer status tracking and completion confirmation all call it. Holding a role
is never sufficient: a manager of another team, an HR user of another department and the
employee-data administrator are all refused. See §29 and
`specs/employee-data-access-control.spec.md`.

Examples:

- An employee may create and view their own transfer request.
- A manager may perform the manager action only for an employee relationship they are authorised to manage.
- HR may perform HR workflow actions for the employees mapped to them, not for every employee.
- The organisation-level authority may approve an escalated transfer and read any employee, and may
  change nothing.
- Organisational administration/system processing may perform organisational fulfilment actions.

Frontend role checks are for presentation only and are not security controls. Navigation is chosen
from the roles held, so an unpermitted screen is never mounted — but the backend refuses the action
regardless of what the interface displayed.

---

## 7. Transfer Workflow Architecture

The transfer request is modelled as an explicit persisted workflow.

The approval chain depends on **what the transferring employee is**, because the standard chain asks
the employee's own manager and HR to review them — which is meaningless when the employee being
transferred *is* that manager or that HR user.

```text
                          EMPLOYEE SUBMITS
                                 │
        ┌────────────────────────┼────────────────────────┐
        │                        │                        │
   a regular employee       a Manager                an HR user
   STANDARD                 MANAGER_TRANSFER         HR_TRANSFER
        │                        │                        │
        ▼                        ▼                        ▼
  MANAGER CONFIRMATION     HR VALIDATION          MANAGER CONFIRMATION
        │                        │                        │
        ▼                        ▼                        ▼
   HR VALIDATION      ORGANISATION-LEVEL       ORGANISATION-LEVEL
        │                  APPROVAL                 APPROVAL
        └────────────────────────┼────────────────────────┘
                                 ▼
                             APPROVED
                                 │
                                 ▼
                      ORGANISATIONAL UPDATE
                                 │
                                 ▼
                       DOWNSTREAM FULFILMENT
                                 │
                 ├── Payroll ────┤
                 ├── IT ─────────┤
                 └── Facilities ─┤
                                 ▼
                             COMPLETE
```

Every route has exactly **two** approval stages: the escalation *replaces* a standard stage rather
than adding one, so no route carries an extra approval level. The route shapes for Manager and HR
transfers are proposed design decisions (ADR-0003 PDD-002, PDD-003), because the BRD does not name
the organisation-level approver.

Two guards apply at every stage, on every route:

- an employee never approves their own transfer, whatever roles they hold;
- an approver who reports, directly or transitively, to the employee being transferred is refused,
  so an approval is never a subordinate reviewing their own boss. For the HR stage the department's
  HRVP remains eligible, so the request is not stalled.

Downstream fulfilment is route-agnostic: it begins from `APPROVED` and does not care which chain
produced it. Not every downstream service is necessarily required for every transfer; the workflow
layer determines the required activities from the approved transfer context.

---

## 8. Workflow State Model

Workflow states must be explicit rather than inferred from UI state or action history.

The state model is:

```text
SUBMITTED
  ↓  routed by the system into the first stage of the request's route
PENDING_MANAGER_APPROVAL   ─┐
PENDING_HR_APPROVAL         ├── two of these three, decided by approval_route
PENDING_CRO_APPROVAL       ─┘
  ↓
APPROVED
  ↓
IN_PROGRESS
  ↓
COMPLETED

any pending stage ──► REJECTED     (terminal)
```

Allowed transitions are derived from one route table rather than a single flat map, so a transition
that is valid on a *different* route is refused. Adding a route is a data change to that table, not
new branching through the service.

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

> The physical schema, its constraints and every revision to it are described in
> `.ai-context/data-model.md`. This section describes the logical entities only.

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
current_department_id        Employee -> Location
current_location_id          Employee -> Department
current_role_id              Employee -> Role / Designation
manager_id                   Employee -> Reporting Manager  (null only at the top)
status
```

The **Assigned HR / HRVP is deliberately absent from this entity.** It is not a property of the
employee; it is a property of the department and location the employee occupies, shared by everyone
in that scope. It is therefore held by `DepartmentHrAssignment` and resolved on read (ADR-0003 D1).

For the assessment, employee/master data may be populated through controlled seed/import data.

The transfer module is not intended to become the organisation's authoritative employee-master system.

---

### DepartmentHrAssignment

Maps a department — optionally narrowed to one location — to the HR user or HR Vice President
responsible for it.

```text
DepartmentHrAssignment
----------------------
id
department_id
location_id        null = the whole department
assignment_type    HR | HRVP
hr_employee_id
```

At most one HR and one HRVP per scope, so "who is this employee's HR?" has exactly one answer. A
location-specific mapping takes precedence over a department-wide one, which lets a large department
name a different HR per location while a small one is covered by a single HR.

This is what makes `Employee -> HR/HRVP`, `Department -> HR`, and location-aware HR mapping
relational rather than duplicated.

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
current_manager_id           snapshot: the manager-stage approver
current_hr_id                snapshot: the HR-stage approver
current_hrvp_id              snapshot: the fallback HR-stage approver

proposed_department_id
proposed_location_id
proposed_role_id

effective_date
reason

status
approval_route               STANDARD | MANAGER_TRANSFER | HR_TRANSFER
pending_with

created_at
updated_at
```

The current organisational values should be retained with the transfer context where required for historical/audit purposes.

The **approver snapshot** exists for the same reason. `DepartmentHrAssignment` is mutable by design,
so without it, re-mapping a department's HR would silently move every in-flight request to a
different approver and the approval history would no longer explain why a particular person was
asked.

`approval_route` is decided from the transferring employee's own roles when the request is created,
and never re-derived.

A transfer must change at least one of location, department or role: a database constraint refuses a
request whose proposed assignment equals its current one.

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

The authoritative request payloads, response payloads, status codes, validation rules, and exception contracts belong in the relevant `.spec.md`. `.ai-context/api-contracts.md` indexes every implemented endpoint against the specification that owns it.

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
| Authorization           | Backend-enforced RBAC from persisted role permissions + relationship-based employee access (ADR-0003) |
| Employee → HR mapping   | Relational, location aware, via `department_hr_assignments` (ADR-0003) |
| Organisation authority  | `CRO` role: organisation-wide read and escalated approval, no write (ADR-0003) |
| Architecture            | Modular layered architecture                                |
| Workflow                | Explicit persisted state transitions, route-aware (ADR-0003) |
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
`decisions/ADR-0001-portal-session-authentication.md` and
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

Established by `decisions/ADR-0002-tailwind-shadcn-design-system.md`.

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

---

## 28. Employee Organisational Mapping — Implemented Design

Established by `decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md`. Implemented inside
the existing API and web applications; PostgreSQL remains the system of record and no new service,
datastore or broker was introduced.

### 28.1 The mapping

An employee's Location, Department, Role and Reporting Manager are columns on `employees`: they
are properties of the employee. The Assigned HR is not — it belongs to the department and location
the employee occupies, and is shared by everyone in that scope.

```text
departments ──┐                            locations ──┐
              ├── department_hr_assignments ────────────┘
              │     (department_id, location_id?, assignment_type, hr_employee_id)
              ▼
          employees ◄──── manager_employee_id (self reference)
              │
              ▼
   employee_org_assignments        one view, read by every feature
     = employee + reference names + manager
     + resolve_org_hr(department, location, 'HR')     → assigned HR
     + resolve_org_hr(department, NULL,     'HRVP')   → assigned HRVP
```

Two partial unique indexes make the mapping unambiguous: at most one HR and one HRVP per
`(department, location)`, and at most one department-wide HR and HRVP per department. Resolution
prefers the location-specific row and falls back to the department-wide one, so a large department
can name an HR per location while a small one is covered by a single HR.

`employees` gained no column. That is the decision, not an omission: duplicating the HR onto every
employee row would make one organisational change many writes, and would let two rows of the same
scope disagree about who an employee's HR is.

### 28.2 HR users are themselves mapped

Department and Location are already `NOT NULL`. The remaining rule — an HR or HRVP user has a
Reporting Manager — spans `employees` and `employee_roles`, so it is a **deferred constraint
trigger**, evaluated once at `COMMIT`. That lets the employee import insert employees, link
managers and grant roles in any order inside one transaction while still refusing to commit an HR
user with no reporting line.

"Every department has at least one HR" spans the same two tables plus the mapping. It is guaranteed
at the two points where employees enter the system — the import requires an Assigned HR on every row
and refuses a workbook that describes the scope inconsistently, and the migrations seed a mapping
for every department holding a demo employee. `data-model.md` §13 carries the standing verification
query.

### 28.3 Employee Details surface

```text
GET /api/v1/employees/me            the signed-in employee's own mapping
GET /api/v1/employees               the employees this viewer is responsible for
GET /api/v1/employees/:employeeCode one employee, refused unless a relationship exists
```

Addressed by `employee_code`; the internal UUID is never exposed, matching the existing convention
for transfer requests. Every response carries the `accessBasis` that permitted it.

### 28.4 Import extension

The canonical column definition — shared by the parser, the validator and the downloadable template
— gained `Assigned HR Employee ID`, `Assigned HRVP Employee ID` and `Portal Roles`. Validation
now covers relationships as well as rows: a referenced HR must resolve and hold an HR role, an HR
user must have a manager, employees of one department and location must name the same HR, a workbook
must not contradict a stored mapping, and the reporting lines must contain no cycle.

The Assigned HR column describes a **scope**, so it is persisted once per distinct
`(department, location)` into `department_hr_assignments` and never onto an employee row. All of
it happens in the import's existing single transaction.

`SUPER_ADMIN` is not importable: granting the role that performs employee import through the file
it imports would let one upload widen who may upload.

### 28.5 Sample dataset

`npm run sample:employees -w apps/api` generates a 500-record workbook describing a complete
organisation — 2 organisation-level authorities, 2 HR Vice Presidents, 25 HR business partners, 12
department heads, 25 location managers and 434 individual contributors across 12 departments, 9
locations and 18 job positions. HR users report to an HR Vice President rather than into the
department's management line, so an HR approval is never a subordinate reviewing their own boss.

The generator reads its own output back with the **production** parser and runs the **production**
validator over it, failing on a single error, and a test re-checks the committed artefact. A sample
file the import would reject therefore cannot be published.

---

## 29. Employee Data Access Control — Implemented Design

Established by ADR-0003 D4. Constitution §5 requires every API to perform server-side authorization
and forbids relying on hidden UI controls; §6 forbids exposing another employee's transfer details.
This is how both are satisfied for employee data.

### 29.1 One decision, one implementation

```text
request → authentication → load subject + its relation facts   (one query)
                         → load viewer's employeeId + roles     (one query)
                         → resolveAccessBasis(viewer, facts)
                              ├── a basis → respond, with the basis on the response
                              └── null    → refuse; nothing from the record is returned
```

`resolveAccessBasis` is a pure function over two plain objects. It is called by the employee
directory, by transfer status tracking and by completion confirmation, so one rule serves every
surface and every branch of it can be tested exhaustively without a database.

The decision has five outcomes plus a refusal, and the basis is part of the response contract, which
is why it is a function rather than a boolean SQL predicate. Where a list must be scoped the
predicate still exists — inlined in the list query, so an unauthorised row is never materialised —
and each returned row's basis is then **derived** by the same function rather than restated.

### 29.2 Deny by default

Every branch requires a positive relationship match, and every branch guards on the viewer having an
employee identifier before comparing. That guard is what prevents two absent identifiers matching
each other: a subject with no manager must never be readable by a viewer with no employee record.

`SUPER_ADMIN` has no branch at all. The employee-data administrator takes no part in the transfer
journey (BRD §6.8), so it holds no employee-data read basis — it can create employees through the
import and cannot read their protected records.

### 29.3 Refusal shape

An employee endpoint answers 404 for both "no relationship" and "does not exist", with an
identical body, because an employee code is guessable and any difference would turn the endpoint
into an enumeration oracle. A transfer endpoint answers 403, because a transfer reference is not
enumerable in the same way and a legitimate stakeholder benefits from knowing they were refused.

On the completion confirmation the authorisation decision is taken **before** the completion state
is evaluated, so an unauthorised caller receives 403 and cannot infer from a 409 whether the
transfer completed.

### 29.4 Read is not write

The organisation-level authority holds `employee.read.organisation` and `transfer.approve.cro`
and nothing else. It is refused by the employee-import guard and by the orchestration guard, and
holds no `transfer.request` permission. Organisation-wide visibility exists so the authority can
act on escalated approvals; it confers no ability to change anything.

### 29.5 What changed from ownership

Transfer status tracking previously enforced ownership inside its SQL predicate, so another
employee's request simply did not match. That is the right shape for a two-outcome rule and the
wrong shape for a five-outcome one. The request and the subject's relation facts are now loaded
together and the decision is taken in the service, before the journey is composed — so nothing is
disclosed that was not disclosed before, and the decision can now name which relationship allowed
it. BRD §17.2 CR-008 records the reconciliation with BUS-RULE-019, which is unchanged and still
constrains employees.

### 29.6 Module layout

```text
apps/api/src/features/employee-directory/
├── employee-directory.access.ts       resolveAccessBasis — the authority
├── employee-directory.routes.ts       API01-API03
├── employee-directory.service.ts      decide, then shape
├── employee-directory.repository.ts   the view, and the scoped list predicate
├── employee-directory.errors.ts
└── employee-directory.types.ts        AccessBasis, EmployeeRelationFacts, ViewerContext
```

Transfer status tracking and completion confirmation import `resolveAccessBasis` from here rather
than reimplementing it.

---

## 30. Escalated Approval Routes — Implemented Design

Established by ADR-0003 D3. See `specs/transfer-approval-workflow.spec.md` v1.2.

### 30.1 Routes as data

```text
ROUTE_SEQUENCE
  STANDARD          [ PENDING_MANAGER_APPROVAL, PENDING_HR_APPROVAL  ]
  MANAGER_TRANSFER  [ PENDING_HR_APPROVAL,      PENDING_CRO_APPROVAL ]
  HR_TRANSFER       [ PENDING_MANAGER_APPROVAL, PENDING_CRO_APPROVAL ]
```

Transitions are derived from that table: the next status in the sequence, or `APPROVED` at the end,
plus `REJECTED` from any pending stage. A transition valid on another route is refused, so a
manager transfer cannot enter a manager-confirmation stage it does not have.

The route is classified from the **subject employee's** roles at submission — HR or HRVP before
MANAGER — and never re-derived, so a role granted later cannot re-route an in-flight request.

### 30.2 Approver resolution

Approvers come from the snapshot on the request, never from a live lookup:

| Stage | Who may act |
|---|---|
| Manager | the request's `current_manager_employee_id` |
| HR | the request's `current_hr_employee_id`, or its `current_hrvp_employee_id` |
| Organisation-level | any holder of `CRO` |

Holding the `HR` role is not sufficient — an HR user from another department is refused. That
narrows the earlier "any HR user may validate" decision, and is recorded as BRD §17.2 CR-002.

### 30.3 Self-approval and circular approval

The subject is refused at every stage. An approver who reports to the subject, directly or
transitively, is also refused — found by a depth-bounded recursive walk up the approver's reporting
line. Depth-bounded because the schema forbids an employee managing themself but not a longer cycle
introduced by bad master data, and a recursive query must terminate regardless of the data.

For the HR stage the department's HRVP remains eligible, which is the job the HRVP role exists to
do: a safety rule that left no eligible approver would be a deadlock rather than a control.

### 30.4 Pending queues

An approver's queue holds only the requests they are the named approver of the current stage for,
and never their own request. The HR clause is scoped to the snapshotted HR and HRVP, supported by
`transfer_requests_hr_idx` and `(approval_route, status)`.

### 30.5 Journey presentation

The employee-facing journey reports the stages of the request's own route and marks a stage the route
does not use as `NOT_REQUIRED` rather than omitting it, reusing the representation already used for
non-applicable downstream activities. The stage order is fixed across routes, so the journey keeps
one shape whoever is looking at it. `stagesForRoute` is imported from the approval feature, so the
journey cannot describe a route the workflow does not implement.

---

## 31. Demo Data Reset — Implemented Design

Specified retroactively by `specs/demo-data-reset.spec.md` (Draft); planned in `plans/demo-data-reset.plan.md`.

A local demonstration tool, not part of the product. It returns the database to an empty organisation so the
employee import can be shown live and repeated. It adds no service, datastore, dependency or endpoint.

```text
npm run demo:reset -w apps/api            dry run — counts only, changes nothing
npm run demo:reset -w apps/api -- --yes   performs the reset
```

| Part | File |
|---|---|
| Reset SQL — one transaction | `apps/api/scripts/reset-demo-data.sql` |
| Wrapper — local-host guard, dry run, counts | `apps/api/scripts/reset-demo-data.ts` |

It empties eight tables, restarts `transfer_request_number_seq`, keeps reference data and roles, and re-seeds the
Super Administrator `E900` exactly as migration 009 does. `TRUNCATE` names every table and does not use `CASCADE`, so a
future table with a foreign key into the set fails the reset instead of being emptied. The demo organisation of
migrations 007 and 012 is deliberately not restored: it and the sample workbook each claim an HR for the same
departments, and loading both fails the import with `HR_ASSIGNMENT_CONFLICT`.

**Not verified.** The script has no automated test and has never been executed; only its assumptions were checked, with
read-only queries (`prompt_history.md` 20.7). The guard trusts the hostname in `DATABASE_URL`.
