# Tasks: Transfer Downstream Orchestration

## Task File ID

`transfer-downstream-orchestration`

## Status

Implemented — T01–T24 complete, RED/GREEN evidence captured, verified against live PostgreSQL on 2026-09-16. Payroll, IT and Facilities remain clearly labelled simulated adapter boundaries because no production contract was supplied.

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **transfer-downstream-orchestration.T01 — Add downstream activity persistence model and migration** — Acceptance: transfer-downstream-orchestration.AC3, transfer-downstream-orchestration.AC4, transfer-downstream-orchestration.AC5, transfer-downstream-orchestration.AC6, transfer-downstream-orchestration.AC7, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T02 — Add uniqueness and downstream-processing indexes** — Acceptance: transfer-downstream-orchestration.AC11, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T03 — Implement approved-transfer eligibility guard** — Acceptance: transfer-downstream-orchestration.AC1, transfer-downstream-orchestration.AC2
- [x] **transfer-downstream-orchestration.T04 — Implement downstream activity applicability resolver** — Acceptance: transfer-downstream-orchestration.AC3, transfer-downstream-orchestration.AC4, transfer-downstream-orchestration.AC5, transfer-downstream-orchestration.AC6, transfer-downstream-orchestration.AC7
- [x] **transfer-downstream-orchestration.T05 — Implement idempotent orchestration initialisation service** — Acceptance: transfer-downstream-orchestration.AC1, transfer-downstream-orchestration.AC3, transfer-downstream-orchestration.AC4, transfer-downstream-orchestration.AC5, transfer-downstream-orchestration.AC6, transfer-downstream-orchestration.AC7, transfer-downstream-orchestration.AC11
- [x] **transfer-downstream-orchestration.T06 — Implement orchestration start API** — Acceptance: transfer-downstream-orchestration.AC1, transfer-downstream-orchestration.AC2, transfer-downstream-orchestration.AC11
- [x] **transfer-downstream-orchestration.T07 — Implement organisational update handler** — Acceptance: transfer-downstream-orchestration.AC3
- [x] **transfer-downstream-orchestration.T08 — Implement Payroll integration adapter boundary** — Acceptance: transfer-downstream-orchestration.AC4, transfer-downstream-orchestration.AC5
- [x] **transfer-downstream-orchestration.T09 — Implement IT access integration adapter boundary** — Acceptance: transfer-downstream-orchestration.AC6
- [x] **transfer-downstream-orchestration.T10 — Implement Facilities integration adapter boundary** — Acceptance: transfer-downstream-orchestration.AC7, transfer-downstream-orchestration.AC9
- [x] **transfer-downstream-orchestration.T11 — Implement controlled downstream activity state transitions** — Acceptance: transfer-downstream-orchestration.AC8, transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC11, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T12 — Implement downstream activity update API** — Acceptance: transfer-downstream-orchestration.AC8, transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC10, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T13 — Persist downstream audit/reference information** — Acceptance: transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T14 — Implement aggregate orchestration-status calculation** — Acceptance: transfer-downstream-orchestration.AC8, transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC10
- [x] **transfer-downstream-orchestration.T15 — Implement atomic final transfer completion** — Acceptance: transfer-downstream-orchestration.AC10
- [x] **transfer-downstream-orchestration.T16 — Implement explicit timeout handling for external adapters** — Acceptance: transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T17 — Implement bounded retry and retry idempotency** — Acceptance: transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC11, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T18 — Integrate downstream activity state with transfer status tracking** — Acceptance: transfer-downstream-orchestration.AC8, transfer-downstream-orchestration.AC9, transfer-downstream-orchestration.AC10
- [x] **transfer-downstream-orchestration.T19 — Expose orchestration completion/state events to notification feature** — Acceptance: transfer-downstream-orchestration.AC10, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T20 — Validate authentication, authorization, privacy and manipulation paths** — Acceptance: transfer-downstream-orchestration.AC2, transfer-downstream-orchestration.AC8, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T21 — Create expanded feature test-case artefact** — Acceptance: transfer-downstream-orchestration.AC1, transfer-downstream-orchestration.AC12
- [x] **transfer-downstream-orchestration.T22 — Update architecture documentation**
- [x] **transfer-downstream-orchestration.T23 — Create ADR only for significant new orchestration/integration architecture**
- [x] **transfer-downstream-orchestration.T24 — Run feature traceability and Gate 2 readiness review**

---

## Derived From

- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/plans/transfer-downstream-orchestration.plan.md`

## Task Execution Rules

- Execute one task at a time.
- Every behaviour-bearing task must trace to one or more acceptance criteria.
- Write the mapped tests first and confirm they are **RED** for the expected missing behaviour before implementation.
- Implement only enough scope to make the mapped tests **GREEN**.
- Do not start downstream processing for requests that have not completed all required approvals.
- Do not invent the business rules that determine Payroll, IT, or Facilities applicability.
- Organisational update is treated as required only because the current Draft v1.0 specification states that assumption; if Gate 1 changes it, update this task set before implementation.
- Do not introduce a new queue, broker, orchestration engine, workflow engine, datastore, or microservice without architecture review and an ADR where required.
- External integrations must be isolated behind adapters/interfaces.
- Duplicate orchestration and duplicate downstream updates must be safe and idempotent.
- A failed required activity must never allow the overall transfer to become `COMPLETED`.
- Successful activity states must not be erased because another activity fails.
- Secrets, credentials, access tokens, and unnecessary employee PII must not appear in source-controlled artefacts or logs.
- Update task checkboxes only after implementation, mapped tests, and self-review are complete.

---

# Sequence

## Phase 1 — Downstream Activity Persistence

### transfer-downstream-orchestration.T01 — Add downstream activity persistence model and migration

**Objective**

Create the persistence foundation for independently tracked downstream transfer activities.

**Scope**

Create the `transfer_downstream_activities` model/table with the plan-defined fields:

```text
id
transfer_request_id
activity_type
status
attempt_count
started_at
completed_at
last_attempt_at
last_error_code
created_at
updated_at
```

Support the specification-defined activity states:

```text
NOT_STARTED
PENDING
IN_PROGRESS
COMPLETED
FAILED
NOT_REQUIRED
```

Use only supported activity types from the approved feature:

```text
ORGANISATIONAL_UPDATE
PAYROLL_UPDATE
IT_ACCESS_UPDATE
FACILITIES_UPDATE
```

Add the foreign key to the parent transfer request.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC3`
- `transfer-downstream-orchestration.AC4`
- `transfer-downstream-orchestration.AC5`
- `transfer-downstream-orchestration.AC6`
- `transfer-downstream-orchestration.AC7`
- `transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT05`
- `transfer-downstream-orchestration.UT06`
- `transfer-downstream-orchestration.UT07`
- `transfer-downstream-orchestration.UT08`
- `transfer-downstream-orchestration.UT09`
- `transfer-downstream-orchestration.UT15`

**Test-First Requirement**

Write persistence/model tests first for:

- valid activity creation;
- controlled activity type;
- controlled activity status;
- required transfer relationship;
- audit timestamps;
- attempt count cannot be negative.

**Done When**

- migration applies and rolls back safely;
- model relationships and constraints are verified;
- mapped persistence tests are GREEN.

---

### transfer-downstream-orchestration.T02 — Add uniqueness and downstream-processing indexes

**Objective**

Prevent duplicate activities and support orchestration/status/retry queries efficiently.

**Scope**

Add the candidate uniqueness rule:

```text
UNIQUE (
  transfer_request_id,
  activity_type
)
```

Add reviewed indexes required by the plan, including where applicable:

```text
transfer_request_id
status
(activity_type, status)
last_attempt_at
```

Final index names must follow project conventions.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC11`
- `transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT14`
- `transfer-downstream-orchestration.UT15`

**Test-First Requirement**

Write RED database/integration tests proving duplicate activity insertion is rejected before adding the uniqueness rule.

**Done When**

- duplicate activity rows cannot be created for the same transfer/activity type;
- required query indexes exist;
- mapped tests are GREEN.

**Depends on:** T01.

---

## Phase 2 — Orchestration Eligibility and Activity Selection

### transfer-downstream-orchestration.T03 — Implement approved-transfer eligibility guard

**Objective**

Ensure downstream processing starts only after all required approvals have completed.

**Scope**

Before orchestration starts:

```text
Load transfer
  -> Verify transfer exists
  -> Verify final approved state
  -> Reject non-approved/rejected/pending states
```

The guard must reject orchestration for:

- `PENDING_MANAGER_APPROVAL`;
- `PENDING_HR_APPROVAL`;
- `REJECTED`;
- any other non-final-approved state from the approved workflow.

Do not create activity rows when validation fails.

**API Mapping**

- `transfer-downstream-orchestration.API01`

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC1`
- `transfer-downstream-orchestration.AC2`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT01`
- `transfer-downstream-orchestration.UT02`
- `transfer-downstream-orchestration.UT03`
- `transfer-downstream-orchestration.UT04`

**Test-First Requirement**

Write RED tests first for approved, Manager-pending, HR-pending, and rejected requests.

**Done When**

- only an eligible approved transfer can enter downstream processing;
- invalid states create no downstream activities;
- mapped tests are GREEN.

**Depends on:** approval workflow availability.

---

### transfer-downstream-orchestration.T04 — Implement downstream activity applicability resolver

**Objective**

Determine which downstream activities are required for a specific approved transfer without embedding invented business rules.

**Scope**

Create a dedicated resolver/service that outputs activity applicability such as:

```text
ORGANISATIONAL_UPDATE -> REQUIRED
PAYROLL_UPDATE        -> REQUIRED / NOT_REQUIRED
IT_ACCESS_UPDATE      -> REQUIRED / NOT_REQUIRED
FACILITIES_UPDATE     -> REQUIRED / NOT_REQUIRED
```

Rules must come only from approved business decisions/specification.

Until the open business decisions are resolved, do not invent conditions such as location-change = Facilities or role-change = IT unless Gate 1 explicitly approves them.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC3`
- `transfer-downstream-orchestration.AC4`
- `transfer-downstream-orchestration.AC5`
- `transfer-downstream-orchestration.AC6`
- `transfer-downstream-orchestration.AC7`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT05`
- `transfer-downstream-orchestration.UT06`
- `transfer-downstream-orchestration.UT07`
- `transfer-downstream-orchestration.UT08`
- `transfer-downstream-orchestration.UT09`

**Test-First Requirement**

Write tests against only the business rules confirmed at Gate 1.

**Done When**

- required versus `NOT_REQUIRED` activities are deterministically resolved;
- no undocumented applicability rule exists in implementation;
- mapped tests are GREEN.

**Depends on:** Gate 1 resolution of applicability rules.

---

## Phase 3 — Orchestration Initialisation

### transfer-downstream-orchestration.T05 — Implement idempotent orchestration initialisation service

**Objective**

Create the required downstream activity set exactly once for an approved transfer.

**Scope**

Implement:

```text
Approved Transfer
  -> Eligibility Guard
  -> Applicability Resolver
  -> Create Activity Records
  -> Mark processing started
```

Initial status rules must follow the approved specification:

- required activities become `PENDING` or the approved initial state;
- non-applicable activities become `NOT_REQUIRED`;
- the orchestration result becomes `IN_PROGRESS`.

Initialisation must be atomic at the local database level.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC1`
- `transfer-downstream-orchestration.AC3`
- `transfer-downstream-orchestration.AC4`
- `transfer-downstream-orchestration.AC5`
- `transfer-downstream-orchestration.AC6`
- `transfer-downstream-orchestration.AC7`
- `transfer-downstream-orchestration.AC11`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT01`
- `transfer-downstream-orchestration.UT05`
- `transfer-downstream-orchestration.UT06`
- `transfer-downstream-orchestration.UT07`
- `transfer-downstream-orchestration.UT08`
- `transfer-downstream-orchestration.UT09`
- `transfer-downstream-orchestration.UT14`

**Test-First Requirement**

Write tests first for:

- approved request creates the correct activity set;
- non-required activity does not block;
- duplicate initialisation creates no duplicate activity rows;
- local failure rolls back incomplete initialisation.

**Done When**

- an approved transfer gets exactly one valid downstream activity set;
- duplicate initialisation is safe;
- mapped tests are GREEN.

**Depends on:** T01–T04.

---

### transfer-downstream-orchestration.T06 — Implement orchestration start API

**Objective**

Expose the specification-defined API for starting downstream processing.

**Scope**

Implement:

```text
POST /api/v1/internal-transfers/{requestId}/orchestration
```

Conform to the `202 Accepted` response containing:

- `requestId`;
- `orchestrationStatus`;
- activity names;
- activity statuses.

Implement the specified exception behaviour:

- `401` unauthenticated;
- `403` unauthorised;
- `404` transfer not found;
- `409` transfer not approved;
- `409` orchestration already initiated.

**API Mapping**

- `transfer-downstream-orchestration.API01`

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC1`
- `transfer-downstream-orchestration.AC2`
- `transfer-downstream-orchestration.AC11`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT01`
- `transfer-downstream-orchestration.UT02`
- `transfer-downstream-orchestration.UT03`
- `transfer-downstream-orchestration.UT04`
- `transfer-downstream-orchestration.UT14`

**Test-First Requirement**

Write controller/integration contract tests first and confirm RED before endpoint implementation.

**Done When**

- response and error contracts match `API01`;
- authorisation and eligibility are server-side;
- mapped tests are GREEN.

**Depends on:** T05.

---

## Phase 4 — Downstream Handler and Adapter Boundaries

### transfer-downstream-orchestration.T07 — Implement organisational update handler

**Objective**

Apply the approved organisational transfer information through an isolated handler.

**Scope**

Create an `OrganisationUpdateHandler` or equivalent project-convention abstraction.

Use only approved transfer data such as the proposed:

- department/business unit;
- location;
- role/job position;
- effective date;
- any other field explicitly approved by the requirements.

Do not guess when the employee master record changes if effective-date timing remains unresolved.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC3`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT05`

**Test-First Requirement**

Write RED handler tests proving the approved transfer data is used and pre-approval execution is impossible.

**Done When**

- organisational activity can be executed through its own handler;
- its outcome is reportable to orchestration state management;
- no early/effective-date behaviour has been invented;
- mapped tests are GREEN.

**Depends on:** T05 and approved effective-date decision.

---

### transfer-downstream-orchestration.T08 — Implement Payroll integration adapter boundary

**Objective**

Isolate Payroll-specific communication from orchestration logic.

**Scope**

Create a `PayrollIntegrationAdapter` or equivalent.

If no real approved Payroll contract is available for the assessment:

- use a controlled mock/stub adapter;
- do not fabricate a production endpoint, payload, authentication method, or SLA.

The adapter must return a controlled success/failure result to the orchestration layer.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC4`
- `transfer-downstream-orchestration.AC5`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT06`
- `transfer-downstream-orchestration.UT07`

**Test-First Requirement**

Write adapter/handler contract tests first for required, non-required, success, and failure behaviour.

**Done When**

- Payroll-specific logic is behind an adapter;
- `NOT_REQUIRED` Payroll work is not executed;
- mapped tests are GREEN.

**Depends on:** T04.

---

### transfer-downstream-orchestration.T09 — Implement IT access integration adapter boundary

**Objective**

Isolate IT access provisioning/removal from transfer workflow logic.

**Scope**

Create an `ITIntegrationAdapter` or equivalent.

The adapter may represent:

- provisioning;
- removal;
- update of access;

only where supported by the approved business/integration contract.

Do not fabricate a production IT provisioning contract if none has been supplied.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC6`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT08`
- `transfer-downstream-orchestration.UT10`

**Test-First Requirement**

Write RED adapter/handler tests for initiation, success, failure, and duplicate-safe handling where the contract permits.

**Done When**

- IT integration is isolated;
- completion can be reported back to orchestration state management;
- mapped tests are GREEN.

**Depends on:** T04.

---

### transfer-downstream-orchestration.T10 — Implement Facilities integration adapter boundary

**Objective**

Isolate Facilities-specific processing from orchestration logic.

**Scope**

Create a `FacilitiesIntegrationAdapter` or equivalent.

Execute Facilities work only when the applicability resolver marks it required.

Do not invent the rule that decides when Facilities is needed.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC7`
- `transfer-downstream-orchestration.AC9`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT09`
- `transfer-downstream-orchestration.UT11`

**Test-First Requirement**

Write RED tests for required/not-required handling, successful completion, and failure.

**Done When**

- Facilities-specific logic is isolated;
- non-applicable activity is not executed;
- mapped tests are GREEN.

**Depends on:** T04.

---

## Phase 5 — Activity State Management

### transfer-downstream-orchestration.T11 — Implement controlled downstream activity state transitions

**Objective**

Protect the lifecycle of each downstream activity.

**Scope**

Support only valid transitions among the approved logical states:

```text
NOT_STARTED
PENDING
IN_PROGRESS
COMPLETED
FAILED
NOT_REQUIRED
```

The exact transition matrix must be agreed from the specification/plan and must reject contradictory updates.

Repeated completion messages must be safe.

A `COMPLETED` activity must not be silently reset because another activity fails.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC8`
- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC11`
- `transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT10`
- `transfer-downstream-orchestration.UT11`
- `transfer-downstream-orchestration.UT14`
- `transfer-downstream-orchestration.UT15`
- `transfer-downstream-orchestration.UT16`

**Test-First Requirement**

Write tests first for valid transitions, invalid transitions, duplicate completion, and completed-state preservation.

**Done When**

- contradictory state transitions are rejected;
- duplicate state updates are safe;
- successful states remain durable;
- mapped tests are GREEN.

**Depends on:** T01.

---

### transfer-downstream-orchestration.T12 — Implement downstream activity update API

**Objective**

Expose the specification-defined contract for recording downstream activity outcomes.

**Scope**

Implement:

```text
PATCH /api/v1/internal-transfers/{requestId}/activities/{activity}
```

Payload:

```json
{
  "status": "COMPLETED",
  "referenceId": "string|null"
}
```

Implement specified responses and errors:

- `200` successful update;
- `400` invalid activity/status;
- `401` unauthenticated;
- `403` unauthorised;
- `404` request/activity not found;
- `409` invalid state transition.

**API Mapping**

- `transfer-downstream-orchestration.API02`

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC8`
- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC10`
- `transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT10`
- `transfer-downstream-orchestration.UT11`
- `transfer-downstream-orchestration.UT12`
- `transfer-downstream-orchestration.UT13`
- `transfer-downstream-orchestration.UT15`
- `transfer-downstream-orchestration.UT16`

**Test-First Requirement**

Write API contract tests first and confirm RED.

**Done When**

- `API02` matches the specification exactly;
- state changes are authorised and controlled;
- mapped tests are GREEN.

**Depends on:** T11.

---

### transfer-downstream-orchestration.T13 — Persist downstream audit/reference information

**Objective**

Retain sufficient evidence for every downstream state change.

**Scope**

For each successful activity-state update retain:

- transfer request;
- activity;
- resulting status;
- state-change timestamp;
- downstream `referenceId` where available;
- authorised source responsible for the update, using existing project identity/audit conventions.

Do not log credentials, tokens, raw sensitive payloads, or unnecessary PII.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT15`

**Test-First Requirement**

Write RED tests proving the required audit fields are retained.

**Done When**

- downstream changes are traceable without exposing secrets or unnecessary employee data;
- `UT15` is GREEN.

**Depends on:** T11–T12.

---

## Phase 6 — Completion and Partial Failure

### transfer-downstream-orchestration.T14 — Implement aggregate orchestration-status calculation

**Objective**

Calculate the overall downstream journey state from individual activities.

**Scope**

The calculation must enforce:

```text
COMPLETED
only when
every required activity = COMPLETED
and every non-applicable activity = NOT_REQUIRED
```

If any required activity is:

```text
NOT_STARTED
PENDING
IN_PROGRESS
FAILED
```

the orchestration must not be `COMPLETED`.

Do not add a new external/business-facing status name unless the approved specification defines it.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC8`
- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC10`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT10`
- `transfer-downstream-orchestration.UT11`
- `transfer-downstream-orchestration.UT12`
- `transfer-downstream-orchestration.UT13`
- `transfer-downstream-orchestration.UT16`

**Test-First Requirement**

Write RED tests for:

- all required complete;
- one pending;
- one failed;
- one not-required optional activity;
- previously completed activity plus another failed activity.

**Done When**

- completion cannot be reached prematurely;
- partial failure remains accurately represented;
- mapped tests are GREEN.

**Depends on:** T11.

---

### transfer-downstream-orchestration.T15 — Implement atomic final transfer completion

**Objective**

Transition the parent transfer to final completion only when the aggregate completion rule passes.

**Scope**

Use a local transaction such as:

```text
BEGIN
  verify all required activities COMPLETED
  verify non-applicable activities NOT_REQUIRED
  update transfer status = COMPLETED
  set completion timestamp where supported
COMMIT
```

Do not use a local database rollback as if it could roll back already-successful external systems.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC10`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT12`
- `transfer-downstream-orchestration.UT13`

**Test-First Requirement**

Write RED tests proving:

- final required completion moves the transfer to `COMPLETED`;
- any outstanding required activity blocks completion;
- database failure does not leave contradictory local state.

**Done When**

- parent transfer completion is atomic and guarded;
- no required incomplete activity can coexist with transfer `COMPLETED`;
- mapped tests are GREEN.

**Depends on:** T14.

---

## Phase 7 — Retry, Timeout and Idempotency

### transfer-downstream-orchestration.T16 — Implement explicit timeout handling for external adapters

**Objective**

Prevent downstream integrations from blocking indefinitely.

**Scope**

Apply explicit timeout behaviour to implemented external adapters using existing project standards where available.

Unknown or timed-out responses must not be treated as success.

Record safe attempt metadata such as:

- `attempt_count`;
- `last_attempt_at`;
- safe error code/category.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC12`

**Test-First Requirement**

Write RED tests for timeout behaviour before implementation.

**Done When**

- no integration can block indefinitely;
- timeout does not falsely complete an activity;
- safe metadata is retained;
- tests are GREEN.

**Depends on:** T08–T10.

---

### transfer-downstream-orchestration.T17 — Implement bounded retry and retry idempotency

**Objective**

Support only specification/architecture-approved retry behaviour without creating duplicate external work.

**Scope**

Where retry is approved:

- distinguish transient from terminal failure;
- enforce a bounded attempt limit;
- use a stable idempotency/reference key supported by the downstream contract;
- prevent duplicate application of the same transfer activity.

Do not invent retry counts, backoff, or business SLA values if they remain unresolved.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC11`
- `transfer-downstream-orchestration.AC12`

**Test-First Requirement**

Write RED tests for:

- transient failure;
- bounded retry;
- exhausted retry;
- duplicate-safe retry;
- successful unrelated activities remaining unchanged.

**Done When**

- retries are bounded;
- duplicate external effects are prevented where the downstream contract supports idempotency;
- permanent failure remains `FAILED`;
- tests are GREEN.

**Depends on:** approved retry business/technical decisions and T16.

---

## Phase 8 — Status-Tracking and Notification Boundaries

### transfer-downstream-orchestration.T18 — Integrate downstream activity state with transfer status tracking

**Objective**

Make downstream progress available to the employee-facing status journey without exposing unsafe technical detail.

**Scope**

Expose/prepare business-safe activity progress for:

`.ai-context/specs/transfer-status-tracking.spec.md`

Examples of safe progress:

```text
Payroll — Completed
IT — In Progress
Facilities — Pending
```

Do not expose:

- stack traces;
- internal hostnames;
- raw provider errors;
- credentials/tokens;
- raw integration payloads.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC8`
- `transfer-downstream-orchestration.AC9`
- `transfer-downstream-orchestration.AC10`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT10`
- `transfer-downstream-orchestration.UT11`
- `transfer-downstream-orchestration.UT12`
- `transfer-downstream-orchestration.UT13`

**Test-First Requirement**

Write integration/read-model tests first for safe activity-state exposure.

**Done When**

- status tracking can consume accurate downstream activity progress;
- internal technical failure details remain hidden;
- mapped tests are GREEN.

**Depends on:** T11–T15.

---

### transfer-downstream-orchestration.T19 — Expose orchestration completion/state events to notification feature

**Objective**

Provide a clean integration boundary for completion notification without embedding notification delivery inside downstream handlers.

**Scope**

Expose only the state/event required by:

`.ai-context/specs/transfer-completion-notification.spec.md`

The orchestration feature must not send email/SMS directly from Payroll/IT/Facilities handlers.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC10`
- `transfer-downstream-orchestration.AC12`

**Test-First Requirement**

Write integration tests first proving notification-trigger state is emitted/exposed only after valid final completion.

**Done When**

- notification feature can react to a valid completion state;
- incomplete/failed transfers do not emit a successful completion trigger;
- tests are GREEN.

**Depends on:** T15.

---

## Phase 9 — Security, Failure and Test Artefacts

### transfer-downstream-orchestration.T20 — Validate authentication, authorization, privacy and manipulation paths

**Objective**

Verify the security constraints defined by the specification and constitution.

**Scope**

Validate:

- unauthenticated orchestration initiation rejected;
- unauthorised orchestration initiation rejected;
- unauthenticated activity updates rejected;
- unauthorised activity updates rejected;
- request/activity IDs cannot be used to update another transfer;
- only minimum employee data is passed downstream;
- external responses are treated as untrusted;
- database access is parameterised;
- tokens/credentials are never logged;
- raw sensitive payloads are not logged;
- safe error responses are used.

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC2`
- `transfer-downstream-orchestration.AC8`
- `transfer-downstream-orchestration.AC12`

**API Mapping**

- `transfer-downstream-orchestration.API01`
- `transfer-downstream-orchestration.API02`

**Test-First Requirement**

Add any missing RED security/failure tests before fixes.

**Done When**

- relevant security checklist items pass;
- no privilege escalation or cross-transfer update path exists;
- no sensitive integration data leaks through logs/errors.

**Depends on:** T06, T12.

---

### transfer-downstream-orchestration.T21 — Create expanded feature test-case artefact

**Objective**

Produce the QA-expanded test artefact required by the SDD standard.

**Scope**

Create/update:

`.ai-context/test_cases/transfer-downstream-orchestration.test_cases.md`

Preserve spec-derived IDs:

- `UT01`–`UT16`.

Expand coverage for:

- API exceptions;
- authorization;
- invalid state transitions;
- duplicate orchestration;
- duplicate completion;
- timeout;
- retry;
- partial failure;
- database failure;
- concurrency;
- safe error exposure;
- status-tracking integration;
- security/privacy.

Keep cross-feature full-journey regression cases in:

`.ai-context/test_cases/_integration.md`

**Acceptance Mapping**

- `transfer-downstream-orchestration.AC1`–`transfer-downstream-orchestration.AC12`

**Spec Test Mapping**

- `transfer-downstream-orchestration.UT01`–`transfer-downstream-orchestration.UT16`

**Done When**

- every acceptance criterion has clear feature-level test coverage;
- tests are traceable to AC/API/task IDs;
- artefact is ready for Gate 2 evidence.

---

## Phase 10 — Architecture, ADR and Gate 2 Readiness

### transfer-downstream-orchestration.T22 — Update architecture documentation

**Objective**

Update the living architecture with the final reviewed downstream orchestration design.

**Scope**

Update `.ai-context/architecture.md` with the approved:

- downstream orchestration flow;
- `transfer_downstream_activities` entity;
- transfer-to-activity relationship;
- activity type/status model;
- organisational update flow;
- Payroll integration point;
- IT integration point;
- Facilities integration point;
- retry/idempotency approach;
- timeout/failure strategy;
- overall completion rule;
- effective-date execution decision;
- relevant database constraints/indexes.

Clearly label mocked/stubbed integration boundaries when real production contracts are unavailable.

**Done When**

- architecture documentation matches the implemented/reviewed design;
- no deferred decision is silently represented as final.

**Depends on:** final implementation decisions.

---

### transfer-downstream-orchestration.T23 — Create ADR only for significant new orchestration/integration architecture

**Objective**

Ensure significant architectural changes are explicitly recorded.

**Scope**

Create an ADR if implementation introduces a significant decision such as:

- new Kafka topic;
- new message broker/queue;
- dedicated orchestration service;
- workflow engine;
- Saga orchestration/choreography;
- distributed compensation framework;
- new datastore.

No ADR is required merely for in-application orchestration using the existing backend and PostgreSQL.

**Done When**

- every significant architectural decision has a project-global ADR;
- no significant infrastructure choice exists only implicitly in code.

---

### transfer-downstream-orchestration.T24 — Run feature traceability and Gate 2 readiness review

**Objective**

Confirm the complete feature chain is ready for Gate 2.

**Scope**

Verify:

```text
BRD
 -> Spec
 -> AC
 -> API
 -> Spec-derived tests
 -> Plan
 -> Tasks
 -> RED tests
 -> Implementation
 -> GREEN tests
 -> Architecture / ADR
 -> Gate 2
```

Confirm all acceptance criteria and spec-derived tests have evidence.

**Required Traceability**

| Acceptance Criterion | Primary Tasks |
|---|---|
| AC1 | T03, T05, T06 |
| AC2 | T03, T06, T20 |
| AC3 | T01, T04, T05, T07 |
| AC4 | T01, T04, T05, T08 |
| AC5 | T01, T04, T05, T08 |
| AC6 | T01, T04, T05, T09 |
| AC7 | T01, T04, T05, T10 |
| AC8 | T11, T12, T14, T18 |
| AC9 | T10, T11, T12, T14, T16, T17 |
| AC10 | T12, T14, T15, T18, T19 |
| AC11 | T02, T05, T11, T17 |
| AC12 | T01, T02, T11, T12, T13, T16, T17, T19, T20 |

**Done When**

- all 12 acceptance criteria have implementation and test evidence;
- `API01` and `API02` match the approved specification;
- spec-derived and expanded tests are GREEN;
- RED-first evidence exists for behaviour-bearing tasks;
- security and failure checks pass;
- architecture documentation is current;
- ADRs exist where required;
- feature is ready for Gate 2 review.

**Depends on:** T01–T23.

---

# Recommended Execution Order

```text
T01
 ↓
T02
 ↓
T03
 ↓
T04
 ↓
T05
 ↓
T06
 ↓
T07
 ↓
T08
 ↓
T09
 ↓
T10
 ↓
T11
 ↓
T12
 ↓
T13
 ↓
T14
 ↓
T15
 ↓
T16
 ↓
T17
 ↓
T18
 ↓
T19
 ↓
T20
 ↓
T21
 ↓
T22
 ↓
T23
 ↓
T24
```

Tasks may be implemented in smaller commits, but each task must remain independently reviewable and traceable.

---

# Open-Decision Guards

The implementation agent must **not invent answers** for the following unresolved business decisions from the specification:

1. What conditions require a Payroll update.
2. What conditions require IT provisioning or access removal.
3. What conditions require Facilities action.
4. Whether organisational update is always mandatory.
5. Whether organisational update must complete before Payroll, IT, or Facilities begins.
6. Whether downstream activities may execute in parallel.
7. What business action is required after a downstream activity fails.
8. Who owns resolution of a failed downstream activity.
9. Whether automatic retries are permitted or required.
10. Whether manual intervention is required after a defined number of failures.
11. Retry count, delay, or backoff where not defined by approved architecture/standards.
12. Payroll/IT/Facilities/organisational SLAs.
13. Escalation behaviour when an SLA is exceeded.
14. Behaviour when the effective date arrives while downstream activities remain incomplete.
15. Whether a transfer can be partially completed.
16. Whether an approved transfer may be cancelled after downstream processing starts.
17. Compensation/rollback rules if cancellation or partial completion occurs.
18. Which downstream details may be exposed to the employee.
19. Exact definition of final business completion if Gate 1 changes the current rule.
20. The real external Payroll, IT, Facilities, or HR integration contracts when they have not been supplied.

If implementation reaches any unresolved item above, stop the affected task and request the relevant business/architecture decision rather than guessing.

---

# Explicitly Not Included in These Tasks

This task set does not implement:

- transfer request creation;
- Manager approval/rejection;
- HR approval/rejection;
- employee-facing transfer status UI itself;
- final notification delivery implementation;
- Payroll internal business processes;
- IT internal provisioning implementation;
- Facilities internal process design;
- replacement external systems;
- a new queue/broker;
- a new orchestration microservice;
- a workflow engine;
- automatic distributed compensation;
- unlimited retries;
- SLA escalation engine;
- manual operations dashboard;
- WebSocket progress;
- undocumented production integration contracts.

These concerns remain in related feature specifications, architecture decisions, or future requirements.

---

# Task-to-API Traceability

| API | Tasks |
|---|---|
| `transfer-downstream-orchestration.API01` | T03, T05, T06, T20 |
| `transfer-downstream-orchestration.API02` | T11, T12, T13, T14, T15, T20 |

---

# Task-to-Spec-Test Traceability

| Spec Test | Primary Tasks |
|---|---|
| UT01 | T03, T05, T06 |
| UT02 | T03, T06 |
| UT03 | T03, T06 |
| UT04 | T03, T06 |
| UT05 | T01, T04, T05, T07 |
| UT06 | T01, T04, T05, T08 |
| UT07 | T01, T04, T05, T08 |
| UT08 | T01, T04, T05, T09 |
| UT09 | T01, T04, T05, T10 |
| UT10 | T09, T11, T12, T14 |
| UT11 | T10, T11, T12, T14 |
| UT12 | T12, T14, T15 |
| UT13 | T12, T14, T15 |
| UT14 | T02, T05, T06, T11 |
| UT15 | T01, T02, T11, T12, T13 |
| UT16 | T11, T12, T14, T17 |

---

# Completion Condition

This task set is complete when:

- all mapped acceptance criteria are implemented and verified;
- every behaviour-bearing implementation task has RED-first test evidence;
- all required tests are GREEN;
- duplicate orchestration cannot create duplicate downstream work;
- failed required activities cannot produce a completed transfer;
- successful unrelated activities remain preserved during partial failure;
- external timeouts and retries are bounded and safe where approved;
- status tracking can consume business-safe downstream progress;
- security/privacy requirements are verified;
- `.ai-context/architecture.md` reflects the final approved orchestration/data-model/integration decisions;
- any required ADR has been created;
- Gate 2 can trace the implementation from task IDs back to AC/API/test IDs.
