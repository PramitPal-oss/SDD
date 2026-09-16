# Project Constitution — Employee Internal Transfer Digital Journey

## Purpose

This constitution defines the non-negotiable engineering rules for the Employee Internal Transfer Digital Journey within the One-Point Employee Portal.

Every feature specification, technical plan, implementation task, test, and code review must comply with this constitution.

Feature-specific requirements must not be added here unless the rule applies to the project as a whole.

---

## 1. Technology Stack

### Frontend

- React.js with TypeScript is the approved frontend framework.
- React Router is the approved client-side routing mechanism.
- TanStack Query is the approved library for server-state management, API caching, request lifecycle handling, refetching, and cache invalidation.
- Axios is the approved HTTP client.
- Local React state should be used for component-level UI state.
- A second global state-management library must not be introduced unless a demonstrated project-wide requirement exists and the decision is documented through an ADR.
- Frontend forms must perform client-side validation, but client-side validation must never be treated as a replacement for server-side validation.

### Backend

- Node.js with TypeScript is the approved backend runtime.
- Express.js is the approved HTTP/API framework.
- Backend request payloads, parameters, and externally supplied values must be validated before entering domain/business logic.
- Zod is the preferred schema-validation library unless an existing project standard requires another approved validator.

### Data Storage

- PostgreSQL is the system of record.
- Employee Internal Transfer requests, workflow state, status history, stakeholder actions, and other durable business data must be persisted in PostgreSQL.
- Redis is an approved optional datastore for transient concerns only.

Redis may be used for:

- caching;
- rate limiting;
- short-lived locks;
- idempotency coordination;
- temporary/session-like data;
- short-lived workflow coordination where loss of Redis data does not destroy the system of record.

Redis must not become the authoritative store for Internal Transfer business records.

No additional database or datastore may be introduced without an approved ADR.

---

## 2. Architectural Constraints

- The initial solution should prefer a modular application architecture over introducing unnecessary microservices.
- A new independently deployed service must not be introduced unless there is a demonstrated architectural need and the decision is documented through an ADR.
- Business logic must not be embedded directly inside React components or HTTP controllers.
- Backend responsibilities should be separated into clear layers/modules such as:
  - API/controller layer;
  - validation layer;
  - business/domain layer;
  - persistence layer;
  - integration layer.
- External HR, Payroll, IT, Facilities, notification, or other enterprise integrations must be isolated behind integration/service boundaries.
- Frontend components must not directly contain downstream-system integration logic.
- Integration failures must not corrupt the authoritative transfer-request state.
- Partial downstream success/failure must be represented explicitly rather than being silently treated as complete success.

---

## 3. API Standards

- Application APIs must use JSON-based REST contracts unless an approved architectural decision specifies otherwise.
- Every externally exposed endpoint must have a specification-defined contract before implementation.
- API contracts must define:
  - request payload;
  - request parameters;
  - success status code;
  - success response;
  - validation failures;
  - authorization failures;
  - not-found behaviour;
  - conflict behaviour where applicable;
  - downstream/integration failure behaviour where applicable.
- HTTP controllers must not invent business behaviour that is absent from the approved specification.
- API response structures should follow a consistent project-wide convention.
- Breaking API changes require explicit review and versioning impact assessment.

---

## 4. Testing Discipline

Test-first development is mandatory for implementation work covered by an approved specification.

The required sequence is:

1. Identify the task and mapped Acceptance Criteria.
2. Create or update the corresponding tests.
3. Execute the tests and confirm the relevant new tests fail for the expected reason — RED.
4. Implement the minimum behaviour required by the task.
5. Execute the tests again and confirm they pass — GREEN.
6. Refactor without changing specified behaviour.
7. Run relevant regression tests.

### Backend Testing

Approved tools:

- Jest for unit and service-level tests.
- Supertest for Express API/integration testing.

Tests must cover, where applicable:

- successful behaviour;
- validation failures;
- authorization failures;
- missing data;
- invalid state transitions;
- duplicate submissions/idempotency;
- downstream integration failures;
- partial failures;
- unexpected dependencies/errors.

### Frontend Testing

Approved tools:

- React Testing Library.
- Jest/Vitest according to repository tooling.

Tests should verify user-observable behaviour rather than internal component implementation.

Snapshot-only testing is not sufficient for components containing meaningful behaviour.

### Coverage

Coverage is a quality indicator and not a substitute for meaningful scenarios.

Critical business logic such as transfer submission, authorization, workflow transitions, and stakeholder-action processing must have direct behavioural tests.

---

## 5. Security Posture

- Secrets, credentials, access tokens, API keys, and production-sensitive configuration must never be committed to source control.
- Secrets must never appear in:
  - specifications;
  - plans;
  - tasks;
  - AI prompts;
  - prompt history;
  - application logs.
- Personally identifiable or employee-sensitive information must not be unnecessarily logged.
- Authentication must use the existing One-Point Employee Portal authentication mechanism unless the project explicitly establishes another mechanism.
- Every API must perform server-side authorization.
- A user knowing a transfer-request identifier must not automatically grant access to that request.
- Authorization must validate ownership or an authorized stakeholder/administrative role.
- Role-based access rules must be enforced on the backend rather than only hiding UI controls.
- All externally supplied values must be treated as untrusted input.
- SQL queries must use parameterized queries or an approved ORM/query abstraction.
- All new or changed endpoints require an explicit rate-limit decision in their technical plan.
- Dependencies suggested by AI agents must be reviewed before installation.
- Dependency scanning and static security scanning must run through CI/CD where available.

---

## 6. Employee Data Protection

Employee Internal Transfer data may contain sensitive organisational information.

The application must therefore follow data-minimization principles.

Only information required for the journey should be stored or returned.

The application must not expose transfer details belonging to another employee unless the requesting user is explicitly authorized to view or action them.

Logs should use technical identifiers such as:

- transferRequestId;
- correlationId;
- workflowStepId;

instead of unnecessary employee personal information wherever possible.

---

## 7. Workflow Integrity

Internal Transfer is a multi-stage business journey.

Workflow transitions must therefore be explicit and validated.

The application must not allow arbitrary status changes.

A transition must:

- originate from a valid current state;
- be triggered by an authorized actor or system;
- produce a valid target state;
- be recorded when auditability is required.

The exact business workflow and valid states must be defined by approved feature specifications.

The implementation must not invent missing business-state transitions.

---

## 8. Downstream Integration Rules

The journey may require interaction with:

- HR systems;
- organisational/master-data systems;
- Payroll;
- IT/access-management systems;
- Facilities/location systems;
- notification systems.

The existence and exact contract of each integration must be confirmed during Discovery and Planning.

Integration-specific behaviour must not be guessed during implementation.

Where downstream operations can be retried, the solution must consider idempotency.

A retry must not unintentionally duplicate an already completed business operation.

A failure in one downstream system must not overwrite or erase evidence of successful operations performed by another system.

---

## 9. Error Handling

- Expected business failures must be represented explicitly.
- Application errors must not expose stack traces, database details, secrets, internal network information, or sensitive employee data to clients.
- Backend errors must be logged with sufficient technical context for diagnosis.
- Frontend errors must provide meaningful user-visible feedback where appropriate.
- Downstream failures must be distinguishable from validation errors and authorization errors.
- Silent failure is prohibited.

---

## 10. Observability

Backend services must use structured logging.

Logs should support correlation of a request across relevant components using a correlation/request identifier.

Where appropriate, operational events should include:

- transfer-request identifier;
- workflow-stage identifier;
- operation name;
- result;
- downstream-system identifier;
- technical error classification.

Sensitive employee data must not be included merely for debugging convenience.

---

## 11. Auditability

Business-significant actions should be traceable where required by the approved specification.

Potentially auditable events include:

- transfer request submitted;
- request approved;
- request rejected;
- HR validation completed;
- stakeholder action completed;
- request status changed;
- downstream provisioning attempted;
- downstream provisioning failed;
- transfer completed.

The exact audit requirements must be established in the relevant feature specification and business discovery.

---

## 12. SDD Development Rules

No implementation task may begin without an approved specification.

Every feature must follow:

**BRD → Spec → Gate 1 → Plan → Tasks → Test RED → Implementation → Test GREEN → Gate 2 → Release**

Every feature receives a stable feature slug.

Example:

`internal-transfer-request`

Artefacts must use the same identifier:

- `.ai-context/specs/internal-transfer-request.spec.md`
- `.ai-context/plans/internal-transfer-request.plan.md`
- `.ai-context/tasks/internal-transfer-request.tasks.md`
- `.ai-context/test_cases/internal-transfer-request.test_cases.md`
- branch: `feature/internal-transfer-request`

Sub-identifiers must follow:

- Acceptance Criteria: `<slug>.AC#`
- API Contracts: `<slug>.API##`
- Unit Tests: `<slug>.UT##`
- Tasks: `<slug>.T##`

Implementation prompts must refer to task and Acceptance Criteria IDs instead of restating requirements from memory.

---

## 13. AI Usage Rules

AI agents are execution assistants, not decision owners.

Agents must receive only the context needed for the current task.

Do not dump the entire repository into an agent context without justification.

AI must not independently decide unresolved:

- business rules;
- authorization policy;
- workflow semantics;
- architecture;
- data ownership;
- security policy;
- integration contracts.

When an AI-generated implementation exposes ambiguity in an approved specification or plan, implementation must stop and the relevant artefact must be corrected.

Repeated prompting must not be used to work around an ambiguous specification.

A human engineer remains accountable for all generated code.

No AI-attribution text should be added to code comments or commit messages.

---

## 14. Repository & Review Standards

- One feature branch per approved feature specification.
- Branch convention:
  - `feature/<feature-slug>`
  - `fix/<issue-slug>`
  - `hotfix/<incident-slug>`
- Pull Requests must be reviewable against the associated specification and Acceptance Criteria.
- Task IDs should be referenced in implementation commits or PR descriptions for traceability.
- A PR that is too large to review against its specification in one reasonable review session should be decomposed further.

---

## 15. Documentation Rules

The following files are project-level sources of truth:

- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/BRD.md`
- `.ai-context/status.md`
- `.ai-context/prompt_history.md`

Feature-level artefacts belong under:

- `.ai-context/specs/`
- `.ai-context/plans/`
- `.ai-context/tasks/`
- `.ai-context/test_cases/`

Architecture documentation must be updated whenever an implementation introduces a meaningful architectural change.

Significant architectural decisions must be recorded as ADRs.

---

## 16. ADR Rules

An Architecture Decision Record is required when a decision has meaningful project-wide consequences or would be expensive to reverse.

Examples include:

- introducing a new datastore;
- introducing Redis as durable business storage;
- introducing a new service;
- adopting an event broker;
- changing authentication architecture;
- introducing a new global state-management library;
- changing the workflow orchestration model;
- changing the API versioning strategy.

ADR identifiers are project-global:

`ADR-0001`, `ADR-0002`, etc.

---

## 17. Non-Functional Baselines

Until concrete enterprise SLAs are provided, performance, availability, RPO, and RTO targets remain **Open Business/Architecture Decisions** and must not be fabricated.

Nevertheless:

- obvious N+1 query patterns must be avoided;
- database queries used on frequently accessed paths must be reviewed for indexing needs;
- APIs must avoid unnecessary synchronous calls to slow downstream systems;
- user-facing requests must not remain indefinitely pending because a downstream system is unavailable;
- timeouts and retry behaviour must be explicitly decided for every external integration.

Concrete measurable SLA values must be added only after confirmation from the appropriate business or architecture owner.

---

## 18. Constitution Change Rule

This constitution is not modified casually.

Any proposed change to a project-wide non-negotiable must:

1. state the reason for the change;
2. identify affected features;
3. receive engineering review;
4. receive Architecture/Security review where applicable;
5. be version-controlled and dated.

Feature-specific exceptions should normally be handled in the feature specification or an ADR rather than silently weakening this constitution.