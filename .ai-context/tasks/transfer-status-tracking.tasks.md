# Tasks: Transfer Status Tracking

## Task File ID

`transfer-status-tracking`

## Status

Implemented — T01–T26 complete (T01–T24 verified against live PostgreSQL on 2026-09-16; T25–T26 are the R2 tasks of 2026-09-18).

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **transfer-status-tracking.T01 — Finalise employee-facing status and stage mapping** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC3, transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC6, transfer-status-tracking.AC8, transfer-status-tracking.AC9, transfer-status-tracking.AC10
- [x] **transfer-status-tracking.T02 — Implement employee transfer ownership validation** — Acceptance: transfer-status-tracking.AC11
- [x] **transfer-status-tracking.T03 — Implement employee transfer-history query** — Acceptance: transfer-status-tracking.AC1
- [x] **transfer-status-tracking.T04 — Implement transfer-history API** — Acceptance: transfer-status-tracking.AC1
- [x] **transfer-status-tracking.T05 — Implement transfer status-detail base query** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T06 — Integrate approval-history retrieval** — Acceptance: transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC6, transfer-status-tracking.AC8
- [x] **transfer-status-tracking.T07 — Implement workflow-stage composition logic** — Acceptance: transfer-status-tracking.AC3, transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC6, transfer-status-tracking.AC8
- [x] **transfer-status-tracking.T08 — Implement pending-stakeholder derivation** — Acceptance: transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC7, transfer-status-tracking.AC9
- [x] **transfer-status-tracking.T09 — Integrate downstream activity retrieval** — Acceptance: transfer-status-tracking.AC7, transfer-status-tracking.AC10
- [x] **transfer-status-tracking.T10 — Compose multiple downstream stages and pending actions** — Acceptance: transfer-status-tracking.AC7, transfer-status-tracking.AC9, transfer-status-tracking.AC10
- [x] **transfer-status-tracking.T11 — Implement rejected-status presentation** — Acceptance: transfer-status-tracking.AC8
- [x] **transfer-status-tracking.T12 — Implement completed-status presentation** — Acceptance: transfer-status-tracking.AC9, transfer-status-tracking.AC10
- [x] **transfer-status-tracking.T13 — Implement employee-safe status response mapper** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC3, transfer-status-tracking.AC7, transfer-status-tracking.AC11
- [x] **transfer-status-tracking.T14 — Implement transfer status-detail API** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC3, transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC6, transfer-status-tracking.AC7, transfer-status-tracking.AC8, transfer-status-tracking.AC9, transfer-status-tracking.AC10, transfer-status-tracking.AC11
- [x] **transfer-status-tracking.T15 — Implement employee transfer-history screen** — Acceptance: transfer-status-tracking.AC1, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T16 — Implement transfer progress/timeline UI** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC3, transfer-status-tracking.AC4, transfer-status-tracking.AC5, transfer-status-tracking.AC6, transfer-status-tracking.AC7, transfer-status-tracking.AC8, transfer-status-tracking.AC9, transfer-status-tracking.AC10, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T17 — Implement controlled frontend loading, empty and failure states** — Acceptance: transfer-status-tracking.AC1, transfer-status-tracking.AC2, transfer-status-tracking.AC11, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T18 — Validate integrity, read-only behaviour and controlled failure handling** — Acceptance: transfer-status-tracking.AC2, transfer-status-tracking.AC3, transfer-status-tracking.AC7, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T19 — Validate security and privacy boundaries** — Acceptance: transfer-status-tracking.AC11, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T20 — Validate status-query performance and indexes** — Acceptance: transfer-status-tracking.AC1, transfer-status-tracking.AC10
- [x] **transfer-status-tracking.T21 — Create expanded feature test-case artefact** — Acceptance: transfer-status-tracking.AC1, transfer-status-tracking.AC12
- [x] **transfer-status-tracking.T22 — Update architecture documentation**
- [x] **transfer-status-tracking.T23 — Create ADR only if a significant read-model architecture is introduced**
- [x] **transfer-status-tracking.T24 — Run feature traceability and Gate 2 readiness review**
- [x] **transfer-status-tracking.T25 — Relationship-based access to a journey** — Acceptance: transfer-status-tracking.AC11, transfer-status-tracking.AC13
- [x] **transfer-status-tracking.T26 — Route-aware journey composition** — Acceptance: transfer-status-tracking.AC14

---

## Derived From

- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/plans/transfer-status-tracking.plan.md`

## Task Execution Rules

- Execute one task at a time.
- Every behaviour-bearing task must trace to one or more acceptance criteria.
- Write mapped tests first and confirm they are **RED** before implementation.
- Implement only enough scope to make the mapped tests **GREEN**.
- Status tracking is read-only and must never change transfer workflow state.
- Employee ownership/authorization must be enforced server-side.
- Do not expose another employee's transfer data through request-ID manipulation.
- Do not invent employee-facing statuses, stage labels, rejection details, failure wording, timestamps, SLA information, or history-retention rules that remain unresolved at Gate 1.
- Do not introduce a separate status datastore/read model unless architecture review explicitly approves it.
- Do not expose internal database enums, retry details, technical errors, credentials, tokens, or sensitive integration payloads directly to employees.
- Update task checkboxes only after implementation, mapped tests, and self-review are complete.

---

# Sequence

## Phase 1 — Status Mapping and Access Boundary

### transfer-status-tracking.T01 — Finalise employee-facing status and stage mapping

**Objective**

Create the single mapping used by the backend to translate authoritative workflow state into employee-facing status/stage information.

**Scope**

Define only approved mappings for overall statuses such as:

```text
SUBMITTED
PENDING_MANAGER_APPROVAL
PENDING_HR_APPROVAL
APPROVED
IN_PROGRESS
COMPLETED
REJECTED
```

and stage states such as:

```text
NOT_STARTED
PENDING
COMPLETED
FAILED
NOT_REQUIRED
```

Do not invent additional business-facing statuses that are not approved.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC6`
- `transfer-status-tracking.AC8`
- `transfer-status-tracking.AC9`
- `transfer-status-tracking.AC10`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`
- `transfer-status-tracking.UT03`
- `transfer-status-tracking.UT04`
- `transfer-status-tracking.UT05`
- `transfer-status-tracking.UT06`
- `transfer-status-tracking.UT08`
- `transfer-status-tracking.UT09`
- `transfer-status-tracking.UT10`
- `transfer-status-tracking.UT11`
- `transfer-status-tracking.UT14`

**Test-First Requirement**

Write RED mapping tests for every approved overall status and journey stage.

**Done When**

- one central status/stage mapping exists;
- no raw internal-only status leaks into the employee response;
- mapped tests are GREEN.

---

### transfer-status-tracking.T02 — Implement employee transfer ownership validation

**Objective**

Ensure an authenticated employee can only view transfer requests they are authorised to access.

**Scope**

Implement:

```text
authenticated user
    ↓
resolve employee
    ↓
load transfer request
    ↓
verify transfer_request.employee_id
    ↓
allow / deny
```

Do not expose another employee's request information if the request ID is manipulated.

**Acceptance Mapping**

- `transfer-status-tracking.AC11`

**Spec Test Mapping**

- `transfer-status-tracking.UT12`

**API Mapping**

- `transfer-status-tracking.API01`

**Test-First Requirement**

Write RED authorization tests for:

- own request;
- another employee's request;
- unauthenticated request.

**Done When**

- horizontal privilege escalation is prevented;
- unauthorized access returns the approved controlled response;
- `UT12` is GREEN.

---

## Phase 2 — Transfer History

### transfer-status-tracking.T03 — Implement employee transfer-history query

**Objective**

Return the authenticated employee's available Internal Transfer Requests.

**Scope**

Query only the authenticated employee's requests.

Conceptually:

```text
WHERE employee_id = authenticated_employee_id
ORDER BY created_at DESC
```

Return only fields defined by `API02`:

- request ID;
- proposed department;
- proposed location;
- proposed role;
- effective date;
- overall status.

Pagination should follow existing application conventions if required.

**Acceptance Mapping**

- `transfer-status-tracking.AC1`

**Spec Test Mapping**

- `transfer-status-tracking.UT01`

**API Mapping**

- `transfer-status-tracking.API02`

**Test-First Requirement**

Write RED repository/service tests for:

- one request;
- multiple requests;
- no requests;
- requests belonging to another employee are excluded.

**Done When**

- only the authenticated employee's requests are returned;
- latest/current overall status is included;
- `UT01` is GREEN.

**Depends on:** T01.

---

### transfer-status-tracking.T04 — Implement transfer-history API

**Objective**

Expose the employee transfer-history contract defined by the specification.

**Scope**

Implement:

```text
GET /api/v1/internal-transfers
```

Conform exactly to `API02`.

Exception:

- `401` when unauthenticated.

**Acceptance Mapping**

- `transfer-status-tracking.AC1`

**Spec Test Mapping**

- `transfer-status-tracking.UT01`

**API Mapping**

- `transfer-status-tracking.API02`

**Test-First Requirement**

Write RED API contract tests before endpoint implementation.

**Done When**

- response shape and exception behaviour match `API02`;
- mapped tests are GREEN.

**Depends on:** T03.

---

## Phase 3 — Status Detail Read Model

### transfer-status-tracking.T05 — Implement transfer status-detail base query

**Objective**

Load the authoritative transfer request data used to build the employee status view.

**Scope**

Load the request by ID after ownership validation.

Use authoritative request fields such as:

```text
id
request_number
employee_id
status
effective_date
submitted_at
created_at
updated_at
```

The operation must be read-only.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`
- `transfer-status-tracking.UT13`

**Test-First Requirement**

Write RED tests proving the detail read reflects current request state and performs no update.

**Done When**

- latest authoritative request status can be loaded;
- no workflow mutation occurs;
- mapped tests are GREEN.

**Depends on:** T02.

---

### transfer-status-tracking.T06 — Integrate approval-history retrieval

**Objective**

Load Manager and HR workflow history needed to reconstruct completed/pending approval stages.

**Scope**

Read from:

```text
transfer_approval_actions
```

using the transfer request ID.

Retrieve only data required for status composition.

Do not expose raw internal approver IDs or sensitive metadata to the employee.

**Acceptance Mapping**

- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC6`
- `transfer-status-tracking.AC8`

**Spec Test Mapping**

- `transfer-status-tracking.UT04`
- `transfer-status-tracking.UT05`
- `transfer-status-tracking.UT06`
- `transfer-status-tracking.UT08`
- `transfer-status-tracking.UT09`

**Test-First Requirement**

Write RED repository/service tests for Manager pending, HR pending, approved, Manager rejected, and HR rejected flows.

**Done When**

- approval history is available for stage composition;
- no unnecessary approver detail leaks;
- mapped tests are GREEN.

---

### transfer-status-tracking.T07 — Implement workflow-stage composition logic

**Objective**

Compose the employee-facing journey stages from the transfer status and approval history.

**Scope**

Support the approved conceptual journey:

```text
Request Submitted
Manager Review
HR Validation
Organisational Update
Payroll Update
IT Access Update
Facilities Update
Transfer Completed
```

Stage states must be one of:

```text
NOT_STARTED
PENDING
COMPLETED
FAILED
NOT_REQUIRED
```

Do not fabricate missing history events.

**Acceptance Mapping**

- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC6`
- `transfer-status-tracking.AC8`

**Spec Test Mapping**

- `transfer-status-tracking.UT03`
- `transfer-status-tracking.UT04`
- `transfer-status-tracking.UT05`
- `transfer-status-tracking.UT06`
- `transfer-status-tracking.UT08`
- `transfer-status-tracking.UT09`
- `transfer-status-tracking.UT14`

**Test-First Requirement**

Write RED composition tests for:

- submitted;
- Manager pending;
- HR pending;
- approved;
- rejected;
- not-yet-started stages.

**Done When**

- completed, pending, not-started, and rejected paths are represented consistently;
- no stage contradicts the overall status;
- mapped tests are GREEN.

**Depends on:** T01, T05, T06.

---

### transfer-status-tracking.T08 — Implement pending-stakeholder derivation

**Objective**

Determine which stakeholder/team currently has an outstanding action.

**Scope**

Derive pending actions from workflow state, not from a manually maintained free-text field.

Examples:

```text
PENDING_MANAGER_APPROVAL
→ Manager

PENDING_HR_APPROVAL
→ HR
```

For downstream processing, support one or more pending stakeholders from downstream activity state.

**Acceptance Mapping**

- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC9`

**Spec Test Mapping**

- `transfer-status-tracking.UT04`
- `transfer-status-tracking.UT05`
- `transfer-status-tracking.UT07`
- `transfer-status-tracking.UT10`

**Test-First Requirement**

Write RED tests for Manager, HR, multiple downstream pending stakeholders, and completed transfer with no pending stakeholder.

**Done When**

- pending stakeholder information is deterministic;
- completed requests return no pending action;
- mapped tests are GREEN.

**Depends on:** T07 and downstream data integration.

---

## Phase 4 — Downstream Progress

### transfer-status-tracking.T09 — Integrate downstream activity retrieval

**Objective**

Read downstream orchestration activity state for employee progress tracking.

**Scope**

Read:

```text
transfer_downstream_activities
```

using the transfer request ID.

Consume business-safe fields only:

```text
activity_type
status
started_at
completed_at
```

Do not expose:

```text
last_error_code
retry_count
raw technical payload
credentials/tokens
```

Absence of downstream activity rows before orchestration begins must be treated as normal.

**Acceptance Mapping**

- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC10`

**Spec Test Mapping**

- `transfer-status-tracking.UT07`
- `transfer-status-tracking.UT11`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Write RED tests for:

- no downstream records yet;
- pending activity;
- completed activity;
- failed activity;
- not-required activity.

**Done When**

- downstream data is read safely;
- missing pre-orchestration rows do not cause an error;
- mapped tests are GREEN.

**Depends on:** downstream orchestration persistence availability.

---

### transfer-status-tracking.T10 — Compose multiple downstream stages and pending actions

**Objective**

Represent downstream progress accurately when several activities exist concurrently.

**Scope**

Compose Organisational, Payroll, IT, and Facilities stages using their individual states.

Support:

- multiple pending activities;
- completed activities;
- failed activities;
- not-started activities;
- not-required activities.

`NOT_REQUIRED` activities must not contribute to outstanding actions.

**Acceptance Mapping**

- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC9`
- `transfer-status-tracking.AC10`

**Spec Test Mapping**

- `transfer-status-tracking.UT07`
- `transfer-status-tracking.UT10`
- `transfer-status-tracking.UT11`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Write RED tests for combinations of concurrent downstream states.

**Done When**

- multiple downstream teams can appear as pending;
- failed/not-required states do not create contradictory overall progress;
- mapped tests are GREEN.

**Depends on:** T09.

---

## Phase 5 — Final Status Rules

### transfer-status-tracking.T11 — Implement rejected-status presentation

**Objective**

Ensure rejected requests are clearly represented and do not appear to continue normal processing.

**Scope**

For `REJECTED`:

- overall status = `REJECTED`;
- completed prior stages remain visible where applicable;
- no later unstarted stage is marked actively pending;
- no downstream processing is represented as active.

Do not expose rejection reason/comments unless Gate 1 explicitly approves that behaviour.

**Acceptance Mapping**

- `transfer-status-tracking.AC8`

**Spec Test Mapping**

- `transfer-status-tracking.UT08`
- `transfer-status-tracking.UT09`

**Test-First Requirement**

Write RED tests for Manager rejection and HR rejection.

**Done When**

- rejected journeys are internally consistent;
- mapped tests are GREEN.

---

### transfer-status-tracking.T12 — Implement completed-status presentation

**Objective**

Ensure a fully completed transfer has no outstanding required action.

**Scope**

For `COMPLETED`:

- overall status = `COMPLETED`;
- all required stages = `COMPLETED`;
- non-applicable stages may be `NOT_REQUIRED`;
- `pendingActions` is empty.

The status service must not return `COMPLETED` if a required downstream stage remains pending or failed.

**Acceptance Mapping**

- `transfer-status-tracking.AC9`
- `transfer-status-tracking.AC10`

**Spec Test Mapping**

- `transfer-status-tracking.UT10`
- `transfer-status-tracking.UT11`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Write RED tests for fully complete, one required pending, one failed, and one not-required downstream stage.

**Done When**

- overall completion never contradicts stage state;
- mapped tests are GREEN.

**Depends on:** T10.

---

## Phase 6 — API Response Composition

### transfer-status-tracking.T13 — Implement employee-safe status response mapper

**Objective**

Build the final employee-facing response without exposing internal workflow/storage details.

**Scope**

Map backend data to the response defined by `API01`:

```text
requestId
overallStatus
pendingActions[]
stages[]
```

Do not return raw database entities.

Hide:

- internal approver/user IDs;
- technical retry/error details;
- raw integration payloads;
- internal host/system identifiers;
- secrets/tokens.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC11`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`
- `transfer-status-tracking.UT03`
- `transfer-status-tracking.UT07`
- `transfer-status-tracking.UT12`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Write RED mapper tests verifying only approved fields are exposed.

**Done When**

- response matches the spec contract;
- no unsafe technical fields leak;
- mapped tests are GREEN.

---

### transfer-status-tracking.T14 — Implement transfer status-detail API

**Objective**

Expose the detailed status endpoint defined by the specification.

**Scope**

Implement:

```text
GET /api/v1/internal-transfers/{requestId}/status
```

Conform to `API01`.

Implement:

- `200` success;
- `401` unauthenticated;
- `403` unauthorised;
- `404` request not found.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC6`
- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC8`
- `transfer-status-tracking.AC9`
- `transfer-status-tracking.AC10`
- `transfer-status-tracking.AC11`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`–`transfer-status-tracking.UT12`
- `transfer-status-tracking.UT14`
- `transfer-status-tracking.UT15`

**API Mapping**

- `transfer-status-tracking.API01`

**Test-First Requirement**

Write RED controller/integration contract tests before endpoint implementation.

**Done When**

- API contract and exceptions match the specification;
- mapped tests are GREEN.

**Depends on:** T02, T07–T13.

---

## Phase 7 — Frontend

### transfer-status-tracking.T15 — Implement employee transfer-history screen

**Objective**

Allow employees to locate and open their submitted transfer requests.

**Scope**

Consume `API02` and display:

- proposed department;
- proposed location;
- proposed role;
- effective date;
- current overall status.

Use project conventions for loading, empty, and error states.

The screen is read-only.

**Acceptance Mapping**

- `transfer-status-tracking.AC1`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT01`
- `transfer-status-tracking.UT13`

**Test-First Requirement**

Write frontend component tests before implementation.

**Done When**

- employee requests are displayed correctly;
- request selection opens the status/detail journey;
- no approval/rejection/status-edit action exists;
- mapped tests are GREEN.

**Depends on:** T04.

---

### transfer-status-tracking.T16 — Implement transfer progress/timeline UI

**Objective**

Present the employee-facing transfer journey clearly.

**Scope**

Consume `API01` and display:

- overall status;
- completed stages;
- pending stages;
- not-started stages;
- failed stages where approved;
- `NOT_REQUIRED` stages where applicable;
- pending stakeholder/team information.

Use business-friendly labels rather than raw backend enum text where possible.

Do not independently reconstruct workflow business rules in the frontend.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC4`
- `transfer-status-tracking.AC5`
- `transfer-status-tracking.AC6`
- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC8`
- `transfer-status-tracking.AC9`
- `transfer-status-tracking.AC10`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`–`transfer-status-tracking.UT11`
- `transfer-status-tracking.UT13`
- `transfer-status-tracking.UT14`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Write frontend tests first for key status/stage combinations.

**Done When**

- timeline renders supplied backend status consistently;
- no raw internal-only state is interpreted independently in the UI;
- mapped tests are GREEN.

**Depends on:** T14.

---

### transfer-status-tracking.T17 — Implement controlled frontend loading, empty and failure states

**Objective**

Make the read-only status experience safe and understandable when data is unavailable.

**Scope**

Handle:

- loading status;
- no transfer requests;
- request not found;
- unauthorised access;
- controlled backend failure;
- temporarily unavailable status data.

Do not display stack traces, raw server errors, or internal integration details.

**Acceptance Mapping**

- `transfer-status-tracking.AC1`
- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC11`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT01`
- `transfer-status-tracking.UT02`
- `transfer-status-tracking.UT12`
- `transfer-status-tracking.UT13`

**Test-First Requirement**

Write frontend error-state tests first.

**Done When**

- all supported loading/empty/error states are controlled;
- no sensitive technical error leaks to the employee;
- mapped tests are GREEN.

**Depends on:** T15–T16.

---

## Phase 8 — Reliability, Security and Performance

### transfer-status-tracking.T18 — Validate integrity, read-only behaviour and controlled failure handling

**Objective**

Ensure status reads remain observational and do not corrupt workflow state.

**Scope**

Validate:

- missing approval history does not fabricate events;
- missing pre-orchestration downstream rows are handled normally;
- unknown internal status is not exposed directly;
- database failure returns a controlled error;
- no partial/unreliable status response is constructed unless approved;
- status reads never update transfer state.

**Acceptance Mapping**

- `transfer-status-tracking.AC2`
- `transfer-status-tracking.AC3`
- `transfer-status-tracking.AC7`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT02`
- `transfer-status-tracking.UT03`
- `transfer-status-tracking.UT07`
- `transfer-status-tracking.UT13`
- `transfer-status-tracking.UT14`
- `transfer-status-tracking.UT15`

**Test-First Requirement**

Add RED failure-path tests before fixing missing handling.

**Done When**

- integrity/failure scenarios are controlled;
- reads cannot cause workflow transitions;
- tests are GREEN.

---

### transfer-status-tracking.T19 — Validate security and privacy boundaries

**Objective**

Verify employee-specific status information cannot be exposed improperly.

**Scope**

Validate:

- authentication required for both APIs;
- server-side ownership enforcement;
- request ID treated as untrusted input;
- no IDOR/horizontal access;
- no unnecessary approver details;
- no downstream technical details;
- no sensitive payloads;
- no secrets/tokens;
- no unnecessary PII in logs;
- parameterised database access.

**Acceptance Mapping**

- `transfer-status-tracking.AC11`
- `transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT12`
- `transfer-status-tracking.UT13`

**API Mapping**

- `transfer-status-tracking.API01`
- `transfer-status-tracking.API02`

**Test-First Requirement**

Add missing RED security tests before remediation.

**Done When**

- security/privacy checks pass;
- no cross-employee transfer disclosure path exists;
- employee-facing output contains only approved information.

---

### transfer-status-tracking.T20 — Validate status-query performance and indexes

**Objective**

Ensure status retrieval uses a bounded query strategy and avoids N+1 behaviour.

**Scope**

Review queries for:

- transfer request;
- approval history;
- downstream activities.

Validate relevant indexes, including where applicable:

```text
employee_transfer_requests(employee_id)
employee_transfer_requests(employee_id, created_at)
transfer_approval_actions(transfer_request_id)
transfer_approval_actions(transfer_request_id, acted_at)
transfer_downstream_activities(transfer_request_id)
```

Do not introduce caching unless separately approved.

**Acceptance Mapping**

- Supports `AC1`–`AC10` non-functionally.

**Test-First / Validation Requirement**

Use query/integration evidence appropriate to the project to confirm bounded database access.

**Done When**

- status detail does not perform one query per displayed stage;
- request-history query follows existing pagination/query conventions;
- no unnecessary cache/read model has been introduced.

---

## Phase 9 — QA and Architecture Artefacts

### transfer-status-tracking.T21 — Create expanded feature test-case artefact

**Objective**

Create the QA-expanded test artefact required by the SDD process.

**Scope**

Create/update:

`.ai-context/test_cases/transfer-status-tracking.test_cases.md`

Preserve spec-derived IDs:

- `UT01`–`UT15`.

Expand coverage for:

- API exceptions;
- horizontal authorization;
- empty request history;
- invalid/missing history data;
- missing downstream data;
- multiple downstream pending activities;
- failed downstream stages;
- unknown internal statuses;
- controlled database failure;
- no sensitive data in responses/logs;
- frontend loading/empty/error states;
- read-only behaviour;
- performance/N+1 checks.

Cross-feature full-journey tests belong in:

`.ai-context/test_cases/_integration.md`

**Acceptance Mapping**

- `transfer-status-tracking.AC1`–`transfer-status-tracking.AC12`

**Spec Test Mapping**

- `transfer-status-tracking.UT01`–`transfer-status-tracking.UT15`

**Done When**

- each AC has explicit feature-level test coverage;
- test IDs remain traceable to the spec;
- artefact is ready for Gate 2 evidence.

---

### transfer-status-tracking.T22 — Update architecture documentation

**Objective**

Document the final consolidated status-tracking read model.

**Scope**

Update `.ai-context/architecture.md` with:

- status source of truth;
- transfer request → approval history relationship;
- transfer request → downstream activities relationship;
- status service/read composition flow;
- employee ownership boundary;
- employee-facing status mapping;
- relevant query/index strategy;
- confirmation that no dedicated status table/read store exists.

Conceptual flow:

```text
Transfer Request
      |
      +--> Approval History
      |
      +--> Downstream Activities
      |
      v
Transfer Status Service
      |
      v
Employee Progress View
```

**Done When**

- architecture matches the reviewed implementation;
- unresolved business decisions are not documented as final.

---

### transfer-status-tracking.T23 — Create ADR only if a significant read-model architecture is introduced

**Objective**

Ensure significant architecture changes are explicitly recorded.

**Scope**

Create an ADR only if implementation introduces a significant decision such as:

- dedicated status/read-model database;
- CQRS projection;
- event-sourced status;
- Redis status cache;
- real-time WebSocket/SSE status stream;
- dedicated workflow/status service.

No ADR is required for the current in-application read-only composition using existing PostgreSQL entities.

**Done When**

- significant architectural change has an ADR if one exists;
- no unnecessary ADR is created for the baseline design.

---

## Phase 10 — Gate 2 Readiness

### transfer-status-tracking.T24 — Run feature traceability and Gate 2 readiness review

**Objective**

Confirm the complete status-tracking feature chain is ready for Gate 2.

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

**Required Traceability**

| Acceptance Criterion | Primary Tasks |
|---|---|
| AC1 | T03, T04, T15, T17 |
| AC2 | T01, T05, T13, T14, T16, T18 |
| AC3 | T01, T07, T13, T14, T16, T18 |
| AC4 | T01, T06, T07, T08, T14, T16 |
| AC5 | T01, T06, T07, T08, T14, T16 |
| AC6 | T01, T06, T07, T14, T16 |
| AC7 | T08, T09, T10, T13, T14, T16, T18 |
| AC8 | T01, T06, T07, T11, T14, T16 |
| AC9 | T01, T08, T10, T12, T14, T16 |
| AC10 | T01, T09, T10, T12, T14, T16 |
| AC11 | T02, T13, T14, T17, T19 |
| AC12 | T05, T15, T16, T17, T18, T19 |

**Done When**

- all 12 acceptance criteria have implementation and test evidence;
- `API01` and `API02` match the approved specification;
- spec-derived and expanded tests are GREEN;
- RED-first evidence exists for behaviour-bearing tasks;
- employee ownership/security checks pass;
- status reads are confirmed read-only;
- no unsafe internal details are exposed;
- query performance is validated;
- architecture documentation is current;
- ADR exists only if required;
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

The implementation agent must **not invent answers** for unresolved business decisions in the specification, including:

1. Exact employee-facing status labels.
2. Which journey stages must be shown to employees.
3. Whether employees see all downstream teams or only currently pending teams.
4. Whether individual stakeholder names or only roles are displayed.
5. Whether rejection reasons/comments are visible.
6. How much detail is shown for failed downstream activities.
7. Whether completed-stage timestamps are displayed.
8. Whether estimated completion dates or SLAs are displayed.
9. Whether historical/completed transfer requests remain accessible.
10. How long request history remains visible.
11. Whether `FAILED` is shown directly or translated into a business-friendly label.
12. Which downstream activities are mandatory/conditional.
13. What determines Payroll, IT, and Facilities applicability.
14. Whether multiple downstream actions execute concurrently from a business perspective.
15. Whether status changes trigger employee notifications.

If implementation reaches an unresolved item above, stop the affected task and request the Gate 1 business decision rather than guessing.

---

# Explicitly Not Included in These Tasks

This task set does not implement:

- creating or editing a transfer request;
- Manager approval/rejection;
- HR approval/rejection;
- Payroll processing;
- IT provisioning/de-provisioning;
- Facilities arrangements;
- employee organisational master-data updates;
- downstream orchestration itself;
- downstream retries;
- notification delivery;
- employee withdrawal/cancellation;
- escalation/SLA calculation;
- manager/HR administrative reporting;
- analytics dashboards;
- real-time WebSocket/SSE status;
- a dedicated status database/read store;
- technical downstream error details exposed to employees.

---

# Task-to-API Traceability

| API | Tasks |
|---|---|
| `transfer-status-tracking.API01` | T02, T05–T14, T17–T19 |
| `transfer-status-tracking.API02` | T03, T04, T15, T17, T19 |

---

# Task-to-Spec-Test Traceability

| Spec Test | Primary Tasks |
|---|---|
| UT01 | T03, T04, T15, T17 |
| UT02 | T01, T05, T13, T14, T16, T18 |
| UT03 | T01, T07, T13, T14, T16, T18 |
| UT04 | T01, T06, T07, T08, T14, T16 |
| UT05 | T01, T06, T07, T08, T14, T16 |
| UT06 | T01, T06, T07, T14, T16 |
| UT07 | T08, T09, T10, T13, T14, T16, T18 |
| UT08 | T01, T06, T07, T11, T14, T16 |
| UT09 | T01, T06, T07, T11, T14, T16 |
| UT10 | T01, T08, T10, T12, T14, T16 |
| UT11 | T01, T09, T10, T12, T14, T16 |
| UT12 | T02, T13, T14, T17, T19 |
| UT13 | T05, T15, T16, T17, T18, T19 |
| UT14 | T01, T07, T14, T16, T18 |
| UT15 | T09, T10, T12, T13, T14, T16, T18 |

---

# Completion Condition

This task set is complete when:

- all mapped acceptance criteria are implemented and verified;
- every behaviour-bearing implementation task has RED-first test evidence;
- all required tests are GREEN;
- employees can view only their own transfer requests;
- request history and status detail match `API02` and `API01`;
- overall status, journey stages, and pending stakeholders are consistent;
- rejected journeys do not appear to continue processing;
- completed journeys have no outstanding required action;
- `NOT_REQUIRED` stages do not block completion;
- failed downstream activity does not incorrectly produce a completed journey;
- status reads do not mutate workflow state;
- no unsafe technical/internal details are exposed;
- query behaviour is bounded and avoids N+1 patterns;
- `.ai-context/test_cases/transfer-status-tracking.test_cases.md` is complete;
- `.ai-context/architecture.md` reflects the final read-model design;
- any required ADR exists;
- Gate 2 can trace implementation from task IDs back to AC/API/test IDs.

---

# Revision R2 — Stakeholder Access and Route-Aware Stages (2026-09-18)

Derived from transfer-status-tracking.spec.md v1.2 and
transfer-status-tracking.plan.md "Revision R2".

> **Renumbered 2026-12-06.** R2 originally numbered its two tasks `T16` and `T17`, which collided with the
> original `T16` (progress/timeline UI) and `T17` (frontend loading states). Task IDs are stable and never
> reused (blueprint §9), so the R2 tasks are now `T25` and `T26`.

## transfer-status-tracking.T25 — Relationship-based access to a journey

**Objective**

Replace the ownership predicate with the shared access decision, without weakening the protection.

**Scope**

- `findStatusSource(requestId)` returns the journey **and** the subject employee's relation facts in
  one query, via employee_org_assignments. The ownership predicate is removed from the SQL.
- `findViewerByPortalUserId` resolves the viewer's employee id and roles.
- The service calls `resolveAccessBasis` and refuses with 403 before the journey is composed.
- `accessBasis` is added to the journey view.
- listForEmployee — "my transfer requests" — stays strictly the signed-in employee's own list.

- **Acceptance Mapping** — AC11, AC13
- **Spec Test Mapping** — UT16, UT17, and employee-data-access-control.UT10, UT11
- **Done when** the subject, their manager, their assigned HR, their department HRVP and the
  organisation-level authority each receive the journey with the correct basis; every other caller
  receives 403; and the refusal body is asserted to contain no stages, status or organisational
  values.

## transfer-status-tracking.T26 — Route-aware journey composition

**Objective**

Present the approval stages of the request's own route.

**Scope**

- StatusSource gains `approvalRoute` and croApproved, the latter derived with the same EXISTS
  shape already used for the manager and HR stages, in the same query.
- The composer derives the required stages with stagesForRoute, imported from transfer-approval
  so the journey cannot describe a route the workflow does not implement.
- A stage the route does not use is NOT_REQUIRED; a stage awaiting a decision is PENDING; the
  stage at which a rejection occurred is COMPLETED.
- ORG_AUTHORITY_REVIEW joins the stage list in fixed display order after HR validation.
- PENDING_CRO_APPROVAL joins the employee-facing status vocabulary as "Awaiting organisation-level
  approval".

- **Acceptance Mapping** — AC14
- **Spec Test Mapping** — UT18, UT19, UT20, UT21
- **Done when** a manager transfer shows Manager Review as NOT_REQUIRED, an HR transfer shows HR
  Validation as NOT_REQUIRED, the escalated stage becomes the pending stakeholder in its turn, and
  a completed escalated journey leaves no stage pending.

## Unchanged by R2

The view owns no state; it names business functions rather than individual approvers; it exposes no
error codes, retry counts or internal identifiers; and it cannot change workflow state. Their tests
remain green.