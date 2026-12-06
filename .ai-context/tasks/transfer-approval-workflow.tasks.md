# Tasks: Transfer Approval Workflow

## Task File ID

`transfer-approval-workflow`

## Status

Implemented — T01–T32 complete (T01–T23 verified against live PostgreSQL on 2026-09-16; T24–T32 are the R2 tasks of 2026-09-18). T33 is implemented ahead of Gate 1 and retro-documented (spec v1.3 Draft).

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **transfer-approval-workflow.T01 — Define controlled workflow states and transitions** — Acceptance: transfer-approval-workflow.AC1, transfer-approval-workflow.AC3, transfer-approval-workflow.AC4, transfer-approval-workflow.AC6, transfer-approval-workflow.AC7, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T02 — Add approval action/history persistence** — Acceptance: transfer-approval-workflow.AC3, transfer-approval-workflow.AC4, transfer-approval-workflow.AC6, transfer-approval-workflow.AC7, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T03 — Add workflow database constraints and query indexes** — Acceptance: transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T04 — Implement Manager approver resolution** — Acceptance: transfer-approval-workflow.AC1, transfer-approval-workflow.AC2, transfer-approval-workflow.AC8
- [x] **transfer-approval-workflow.T05 — Implement HR actor/permission resolution** — Acceptance: transfer-approval-workflow.AC5, transfer-approval-workflow.AC6, transfer-approval-workflow.AC7, transfer-approval-workflow.AC8
- [x] **transfer-approval-workflow.T06 — Implement backend approval authorization guard** — Acceptance: transfer-approval-workflow.AC2, transfer-approval-workflow.AC5, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T07 — Route submitted request to Manager approval** — Acceptance: transfer-approval-workflow.AC1
- [x] **transfer-approval-workflow.T08 — Implement Manager approval** — Acceptance: transfer-approval-workflow.AC3, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T09 — Implement Manager rejection** — Acceptance: transfer-approval-workflow.AC4, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T10 — Implement HR approval** — Acceptance: transfer-approval-workflow.AC5, transfer-approval-workflow.AC6, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T11 — Implement HR rejection** — Acceptance: transfer-approval-workflow.AC7, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T12 — Make workflow decision persistence atomic** — Acceptance: transfer-approval-workflow.AC3, transfer-approval-workflow.AC4, transfer-approval-workflow.AC6, transfer-approval-workflow.AC7, transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T13 — Prevent duplicate and stale approval actions** — Acceptance: transfer-approval-workflow.AC8, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T14 — Implement approval review API** — Acceptance: transfer-approval-workflow.AC2, transfer-approval-workflow.AC5, transfer-approval-workflow.AC8
- [x] **transfer-approval-workflow.T15 — Implement approval decision API** — Acceptance: transfer-approval-workflow.AC3, transfer-approval-workflow.AC6, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T16 — Implement rejection API** — Acceptance: transfer-approval-workflow.AC4, transfer-approval-workflow.AC7, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T17 — Build approval review screen** — Acceptance: transfer-approval-workflow.AC2, transfer-approval-workflow.AC5
- [x] **transfer-approval-workflow.T18 — Build Approve action UI** — Acceptance: transfer-approval-workflow.AC3, transfer-approval-workflow.AC6, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T19 — Build Reject action UI and mandatory comment validation** — Acceptance: transfer-approval-workflow.AC4, transfer-approval-workflow.AC7, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T20 — Validate security and privilege-escalation scenarios** — Acceptance: transfer-approval-workflow.AC8, transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T21 — Complete failure, concurrency and atomicity validation** — Acceptance: transfer-approval-workflow.AC4, transfer-approval-workflow.AC7, transfer-approval-workflow.AC8, transfer-approval-workflow.AC9, transfer-approval-workflow.AC10
- [x] **transfer-approval-workflow.T22 — Update architecture documentation**
- [x] **transfer-approval-workflow.T23 — Final traceability and Gate 2 preparation**
- [x] **transfer-approval-workflow.T24 — Route table and route-aware transitions** — Acceptance: transfer-approval-workflow.AC11
- [x] **transfer-approval-workflow.T25 — Schema for the escalated stage** — Acceptance: transfer-approval-workflow.AC11, transfer-approval-workflow.AC9
- [x] **transfer-approval-workflow.T26 — Scoped HR approver** — Acceptance: transfer-approval-workflow.AC12
- [x] **transfer-approval-workflow.T27 — Organisation-level approval stage** — Acceptance: transfer-approval-workflow.AC14
- [x] **transfer-approval-workflow.T28 — Self-approval and circular-approval prevention** — Acceptance: transfer-approval-workflow.AC13
- [x] **transfer-approval-workflow.T29 — Route-aware submission routing** — Acceptance: transfer-approval-workflow.AC11
- [x] **transfer-approval-workflow.T30 — Scoped pending-approval queues** — Acceptance: transfer-approval-workflow.AC15
- [x] **transfer-approval-workflow.T31 — Approval history exposure** — Acceptance: transfer-approval-workflow.AC10, transfer-approval-workflow.AC16
- [x] **transfer-approval-workflow.T32 — Approver-facing organisational context** — Acceptance: transfer-approval-workflow.AC2, transfer-approval-workflow.AC11
- [ ] **transfer-approval-workflow.T33 — Decision outcome reporting** — Acceptance: transfer-approval-workflow.AC17 — *implemented ahead of Gate 1; `UT28` not yet written*

---

## Derived From

- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/plans/transfer-approval-workflow.plan.md`

## Task Execution Rules

- Execute one task at a time.
- Each implementation task must trace to one or more acceptance criteria.
- Tests must be written first and confirmed **RED** before implementation.
- Implementation must then make the relevant tests **GREEN**.
- Do not change workflow states, API contracts, actor rules, or rejection rules outside the approved specification.
- Use `PENDING_HR_APPROVAL` as the canonical HR-pending state because that is the state defined by the specification.
- Backend authorization is mandatory even when frontend controls are hidden.
- Approval/rejection state changes and approval-history persistence must be atomic.
- Do not introduce a workflow engine, new service, or new datastore without architectural review/ADR where required.

---

# Sequence

## Phase 1 — Workflow Foundation

### transfer-approval-workflow.T01 — Define controlled workflow states and transitions

**Objective**

Introduce the controlled workflow-state representation required by the approval specification.

**Scope**

Define/support the following workflow states:

- `SUBMITTED`
- `PENDING_MANAGER_APPROVAL`
- `PENDING_HR_APPROVAL`
- `APPROVED`
- `REJECTED`

Define allowed transitions:

```text
SUBMITTED
  -> PENDING_MANAGER_APPROVAL

PENDING_MANAGER_APPROVAL
  -> PENDING_HR_APPROVAL
  -> REJECTED

PENDING_HR_APPROVAL
  -> APPROVED
  -> REJECTED
```

No other transition is permitted by this feature.

**Acceptance Mapping**

- `transfer-approval-workflow.AC1`
- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC9`

**Spec Test Mapping**

- `transfer-approval-workflow.UT01`
- `transfer-approval-workflow.UT03`
- `transfer-approval-workflow.UT04`
- `transfer-approval-workflow.UT07`
- `transfer-approval-workflow.UT08`
- `transfer-approval-workflow.UT10`
- `transfer-approval-workflow.UT11`

**Test-First Requirement**

Write tests proving:

- valid transitions are accepted;
- invalid/skipped transitions are rejected;
- `REJECTED` cannot transition into approval states;
- an already completed approval stage cannot be actioned again.

Confirm tests fail before implementation.

**Done When**

- controlled state values exist;
- permitted transitions are explicit;
- invalid state transitions are rejected;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T02 — Add approval action/history persistence

**Objective**

Persist every approval/rejection decision as append-oriented workflow history.

**Scope**

Create the persistence model represented by the plan as:

```text
transfer_approval_actions
-------------------------
id
transfer_request_id
stage
action
acted_by
reason
previous_status
new_status
acted_at
```

Use controlled stage/action values such as:

```text
MANAGER_APPROVAL
HR_APPROVAL
APPROVE
REJECT
```

Exact implementation naming should follow project conventions.

Approval history must not be overwritten when the request moves to the next stage.

**Acceptance Mapping**

- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT03`
- `transfer-approval-workflow.UT04`
- `transfer-approval-workflow.UT07`
- `transfer-approval-workflow.UT08`
- `transfer-approval-workflow.UT12`
- `transfer-approval-workflow.UT13`

**Test-First Requirement**

Write persistence tests proving:

- one successful decision creates one history entry;
- actor, action, stage and timestamp are retained;
- rejection comment is retained;
- historical actions are not overwritten.

**Done When**

- approval-history persistence exists;
- approval/rejection decisions are auditable independently of application logs;
- mapped persistence tests are GREEN.

---

### transfer-approval-workflow.T03 — Add workflow database constraints and query indexes

**Objective**

Protect workflow integrity and support approval-stage query patterns.

**Scope**

Add/confirm persistence constraints and candidate indexes required by the plan.

Candidate indexes:

```text
employee_transfer_requests(status)
employee_transfer_requests(employee_id)
transfer_approval_actions(transfer_request_id)
transfer_approval_actions(acted_by)
transfer_approval_actions(acted_at)
```

Add only indexes supported by actual query patterns.

Constraints must prevent invalid references and preserve data integrity according to the existing PostgreSQL conventions.

**Acceptance Mapping**

- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Test-First Requirement**

Write database/repository tests for:

- valid approval-action insertion;
- invalid transfer-request reference handling;
- expected workflow queries;
- duplicate/stale action safeguards where enforced at persistence level.

**Done When**

- required migration/schema changes exist;
- indexes/constraints are reviewed against actual queries;
- persistence tests are GREEN.

---

# Phase 2 — Actor Resolution and Authorization

### transfer-approval-workflow.T04 — Implement Manager approver resolution

**Objective**

Resolve the correct Manager from authoritative employee/organisation data.

**Scope**

Resolve:

```text
Transfer Request
  -> Employee
  -> manager relationship
  -> authenticated Manager identity
```

The employee/request payload must not select the approver.

Do not resolve unresolved business questions such as current Manager vs proposed Manager beyond what the approved specification confirms.

**Acceptance Mapping**

- `transfer-approval-workflow.AC1`
- `transfer-approval-workflow.AC2`
- `transfer-approval-workflow.AC8`

**Spec Test Mapping**

- `transfer-approval-workflow.UT01`
- `transfer-approval-workflow.UT02`
- `transfer-approval-workflow.UT09`

**Test-First Requirement**

Write tests proving:

- the assigned Manager resolves correctly;
- an unrelated Manager does not resolve as authorised;
- request/client data cannot override the approver.

**Done When**

- Manager resolution uses authoritative data;
- unrelated users are not treated as the approver;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T05 — Implement HR actor/permission resolution

**Objective**

Determine whether the authenticated user is authorised to perform the HR approval stage.

**Scope**

Reuse the existing portal authentication and role/permission model.

Do not introduce a new authorization system.

If more granular HR assignment rules are later approved, they must replace/generalise this logic through the specification.

**Acceptance Mapping**

- `transfer-approval-workflow.AC5`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC8`

**Spec Test Mapping**

- `transfer-approval-workflow.UT06`
- `transfer-approval-workflow.UT07`
- `transfer-approval-workflow.UT08`
- `transfer-approval-workflow.UT14`

**Test-First Requirement**

Write tests proving:

- authorised HR can access/action HR-pending requests;
- normal employees cannot;
- Managers cannot perform the HR stage merely because they approved the Manager stage.

**Done When**

- HR approval permission is server-side;
- unauthorized HR-stage actions are denied;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T06 — Implement backend approval authorization guard

**Objective**

Centralise server-side authorization for review, approval and rejection actions.

**Scope**

Validation sequence:

```text
Authenticate caller
  -> Load transfer request
  -> Determine current pending actor/stage
  -> Resolve caller authorization
  -> Allow or reject
```

The frontend must never be considered the security boundary.

**Acceptance Mapping**

- `transfer-approval-workflow.AC2`
- `transfer-approval-workflow.AC5`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`

**Spec Test Mapping**

- `transfer-approval-workflow.UT02`
- `transfer-approval-workflow.UT06`
- `transfer-approval-workflow.UT09`
- `transfer-approval-workflow.UT10`
- `transfer-approval-workflow.UT11`
- `transfer-approval-workflow.UT14`

**Test-First Requirement**

Write tests for:

- unauthenticated caller;
- unrelated Manager;
- Manager acting during HR stage;
- employee attempting self-approval;
- valid current approver;
- already-completed stage.

**Done When**

- all approval endpoints/services use the authorization guard;
- unauthorized actions leave state/history unchanged;
- mapped tests are GREEN.

---

# Phase 3 — Approval and Rejection Behaviour

### transfer-approval-workflow.T07 — Route submitted request to Manager approval

**Objective**

Start the approval workflow after a transfer request has been successfully submitted.

**Scope**

Transition:

```text
SUBMITTED
  -> PENDING_MANAGER_APPROVAL
```

Set/derive the pending stakeholder as the appropriate Manager.

Do not start Payroll, IT, Facilities or other downstream processing.

**Acceptance Mapping**

- `transfer-approval-workflow.AC1`

**Spec Test Mapping**

- `transfer-approval-workflow.UT01`

**Test-First Requirement**

Write the RED test proving a newly submitted request enters Manager approval with the correct pending stakeholder.

**Done When**

- workflow begins at `PENDING_MANAGER_APPROVAL`;
- Manager is identified as pending;
- downstream processing has not started;
- `UT01` is GREEN.

---

### transfer-approval-workflow.T08 — Implement Manager approval

**Objective**

Allow the authorised Manager to approve a Manager-pending transfer request.

**Scope**

For:

```text
PENDING_MANAGER_APPROVAL
```

Manager approval must:

- validate current state;
- validate authenticated Manager;
- record the decision;
- retain optional comment when supplied;
- transition to `PENDING_HR_APPROVAL`;
- make HR the pending stakeholder;
- avoid downstream execution at this stage.

**API Mapping**

- `transfer-approval-workflow.API02`

**Acceptance Mapping**

- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT03`
- `transfer-approval-workflow.UT12`

**Test-First Requirement**

Write tests first for:

- valid Manager approval;
- decision history;
- resulting HR-pending state;
- optional approval comment;
- no duplicate activity.

**Done When**

- authorised Manager approval follows the API contract;
- status becomes `PENDING_HR_APPROVAL`;
- history is created;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T09 — Implement Manager rejection

**Objective**

Allow the authorised Manager to reject a Manager-pending request with a mandatory rejection comment.

**Scope**

For:

```text
PENDING_MANAGER_APPROVAL
```

Manager rejection must:

- require a non-empty valid rejection comment;
- record the rejection;
- transition to `REJECTED`;
- remove all pending approval responsibility;
- prevent HR/downstream processing.

**API Mapping**

- `transfer-approval-workflow.API03`

**Acceptance Mapping**

- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT04`
- `transfer-approval-workflow.UT05`
- `transfer-approval-workflow.UT13`

**Test-First Requirement**

Write tests first for:

- valid rejection with comment;
- missing rejection comment;
- no state/history change on validation failure;
- audit fields persisted on success.

**Done When**

- valid rejection results in `REJECTED`;
- missing comment is rejected;
- HR/downstream processing does not begin;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T10 — Implement HR approval

**Objective**

Allow authorised HR to approve an eligible Manager-approved request.

**Scope**

For:

```text
PENDING_HR_APPROVAL
```

HR approval must:

- validate HR authorization;
- validate current state;
- record HR approval;
- transition to `APPROVED`;
- clear pending approval stakeholder;
- mark the request eligible for downstream processing.

`APPROVED` must not be interpreted as operational transfer completion.

**API Mapping**

- `transfer-approval-workflow.API02`

**Acceptance Mapping**

- `transfer-approval-workflow.AC5`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT06`
- `transfer-approval-workflow.UT07`
- `transfer-approval-workflow.UT12`

**Test-First Requirement**

Write tests first proving:

- HR can view Manager-approved request;
- Manager approval history is visible where required;
- valid HR approval results in `APPROVED`;
- pending stakeholder becomes null;
- approval is auditable.

**Done When**

- HR approval completes only the approval workflow;
- downstream eligibility is exposed;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T11 — Implement HR rejection

**Objective**

Allow authorised HR to reject an ineligible Manager-approved request.

**Scope**

For:

```text
PENDING_HR_APPROVAL
```

HR rejection must:

- require rejection comment;
- record HR rejection;
- transition to `REJECTED`;
- clear pending approval stakeholder;
- prevent downstream processing.

**API Mapping**

- `transfer-approval-workflow.API03`

**Acceptance Mapping**

- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT08`
- `transfer-approval-workflow.UT13`

**Test-First Requirement**

Write tests first for:

- authorised HR rejection;
- rejection audit details;
- resulting `REJECTED` state;
- downstream processing remains blocked.

**Done When**

- HR rejection behaves exactly as specified;
- rejection history is retained;
- mapped tests are GREEN.

---

# Phase 4 — Transaction and Concurrency Safety

### transfer-approval-workflow.T12 — Make workflow decision persistence atomic

**Objective**

Guarantee that workflow status and approval-action history cannot diverge.

**Scope**

Execute state transition and action-history insertion in one transaction.

Conceptual behavior:

```text
BEGIN
  validate state
  validate actor
  insert action history
  update transfer state
COMMIT
```

If either persistence operation fails:

```text
ROLLBACK
```

**Acceptance Mapping**

- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Test-First Requirement**

Write transaction tests for:

- action insert succeeds but status update fails;
- status update fails before action insert;
- transaction rollback leaves both state and history consistent.

**Done When**

- partial workflow updates are impossible through normal service execution;
- failure tests are GREEN.

---

### transfer-approval-workflow.T13 — Prevent duplicate and stale approval actions

**Objective**

Protect the workflow against repeated requests and concurrent/stale UI actions.

**Scope**

Use an appropriate PostgreSQL/data-access concurrency mechanism consistent with the codebase, such as:

- conditional state update; or
- transactional row locking.

A second action against an already changed stage must fail as stale/conflicting.

Expected API outcome follows the spec's `409` behavior.

**API Mapping**

- `transfer-approval-workflow.API02`
- `transfer-approval-workflow.API03`

**Acceptance Mapping**

- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`

**Spec Test Mapping**

- `transfer-approval-workflow.UT09`
- `transfer-approval-workflow.UT10`
- `transfer-approval-workflow.UT11`
- `transfer-approval-workflow.UT14`

**Test-First Requirement**

Write tests for:

- duplicate Manager approval;
- second browser action after first succeeds;
- HR action after rejection;
- wrong-stage actor;
- no duplicate history entry.

**Done When**

- only one valid transition can win;
- stale/duplicate actions return controlled conflicts;
- state and history remain unchanged by rejected stale actions;
- mapped tests are GREEN.

---

# Phase 5 — Approval APIs

### transfer-approval-workflow.T14 — Implement approval review API

**Objective**

Implement the read API used by the currently authorised approver.

**API**

`GET /api/v1/internal-transfers/{requestId}/approval`

**Scope**

Return the specification-defined approval view including:

- employee current organisational information;
- proposed transfer information;
- effective date;
- reason when present;
- current request status;
- pending stakeholder;
- completed Manager approval visibility for HR where required.

Enforce `401`, `403`, and `404` behavior defined by the spec.

**Acceptance Mapping**

- `transfer-approval-workflow.AC2`
- `transfer-approval-workflow.AC5`
- `transfer-approval-workflow.AC8`

**Spec Test Mapping**

- `transfer-approval-workflow.UT02`
- `transfer-approval-workflow.UT06`
- `transfer-approval-workflow.UT09`

**Test-First Requirement**

Write API/controller/service tests for success and every specified exception before implementation.

**Done When**

- API payload matches `API01`;
- authorization is server-side;
- no unnecessary employee data is returned;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T15 — Implement approval decision API

**Objective**

Implement the approval endpoint exactly as specified.

**API**

`POST /api/v1/internal-transfers/{requestId}/approval`

**Scope**

Support:

```json
{
  "decision": "APPROVE",
  "comment": "string|null"
}
```

Implement specified responses for:

- `200`
- `400`
- `401`
- `403`
- `404`
- `409`

Do not accept arbitrary workflow state or approver identity from the client.

**Acceptance Mapping**

- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT03`
- `transfer-approval-workflow.UT07`
- `transfer-approval-workflow.UT09`
- `transfer-approval-workflow.UT10`
- `transfer-approval-workflow.UT11`
- `transfer-approval-workflow.UT12`
- `transfer-approval-workflow.UT14`

**Done When**

- endpoint conforms to `API02`;
- state changes use the workflow service;
- invalid/unauthorized/stale requests do not mutate workflow state;
- mapped tests are GREEN.

---

### transfer-approval-workflow.T16 — Implement rejection API

**Objective**

Implement the rejection endpoint exactly as specified.

**API**

`POST /api/v1/internal-transfers/{requestId}/rejection`

**Scope**

Support:

```json
{
  "decision": "REJECT",
  "comment": "string"
}
```

Reject missing/invalid comment.

Implement specified responses for:

- `200`
- `400`
- `401`
- `403`
- `404`
- `409`

**Acceptance Mapping**

- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT04`
- `transfer-approval-workflow.UT05`
- `transfer-approval-workflow.UT08`
- `transfer-approval-workflow.UT09`
- `transfer-approval-workflow.UT11`
- `transfer-approval-workflow.UT13`

**Done When**

- endpoint conforms to `API03`;
- mandatory rejection comment is enforced;
- rejection blocks further approval/downstream activity;
- mapped tests are GREEN.

---

# Phase 6 — Frontend Approval Experience

### transfer-approval-workflow.T17 — Build approval review screen

**Objective**

Provide the authorised stakeholder with the transfer information required for a decision.

**Scope**

Create/use frontend components that display:

- employee relevant current organisational information;
- proposed department/business unit;
- proposed location;
- proposed role/job position;
- effective date;
- transfer reason when supplied;
- current request status;
- pending stakeholder;
- completed Manager approval for HR review where required.

Use the existing project React/TypeScript architecture and data-fetching conventions.

**API Mapping**

- `transfer-approval-workflow.API01`

**Acceptance Mapping**

- `transfer-approval-workflow.AC2`
- `transfer-approval-workflow.AC5`

**Spec Test Mapping**

- `transfer-approval-workflow.UT02`
- `transfer-approval-workflow.UT06`

**Test-First Requirement**

Write React/component tests first for:

- Manager review state;
- HR review state;
- optional reason;
- completed Manager approval visibility;
- loading/error state.

**Done When**

- authorised approvers can review all required data;
- UI does not expose unnecessary sensitive data;
- mapped frontend tests are GREEN.

---

### transfer-approval-workflow.T18 — Build Approve action UI

**Objective**

Allow the current authorised stakeholder to approve from the frontend.

**Scope**

- provide Approve action;
- optionally collect approval comment;
- prevent repeated clicks while request is processing;
- call `API02`;
- show controlled success/error state;
- refresh/remove request after success;
- handle `409` stale action by refreshing latest workflow state.

Frontend visibility does not replace backend authorization.

**Acceptance Mapping**

- `transfer-approval-workflow.AC3`
- `transfer-approval-workflow.AC6`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`

**Test-First Requirement**

Write frontend tests for:

- Manager approve;
- HR approve;
- loading/disabled state;
- authorization error;
- stale `409` response;
- successful state refresh.

**Done When**

- approval UI integrates with `API02`;
- duplicate submissions are prevented at UI level while backend remains authoritative;
- frontend tests are GREEN.

---

### transfer-approval-workflow.T19 — Build Reject action UI and mandatory comment validation

**Objective**

Allow the current authorised stakeholder to reject with the required reason.

**Scope**

- provide Reject action;
- collect rejection comment;
- require comment before submission;
- call `API03`;
- prevent repeated clicks;
- show validation/auth/conflict errors;
- refresh/remove request after success.

**Acceptance Mapping**

- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`

**Spec Test Mapping**

- `transfer-approval-workflow.UT04`
- `transfer-approval-workflow.UT05`
- `transfer-approval-workflow.UT08`

**Test-First Requirement**

Write frontend tests for:

- missing rejection comment;
- valid Manager rejection;
- valid HR rejection;
- stale action;
- error handling.

**Done When**

- rejection comment is validated in UI and backend;
- rejection actions reflect latest server state;
- frontend tests are GREEN.

---

# Phase 7 — Security, Validation and Documentation

### transfer-approval-workflow.T20 — Validate security and privilege-escalation scenarios

**Objective**

Verify that approval capability cannot be abused through direct API calls or manipulated request data.

**Scope**

Validate at minimum:

- unauthenticated access;
- unrelated Manager;
- employee self-approval attempt;
- Manager attempting HR approval;
- non-HR user attempting HR approval;
- direct API calls bypassing frontend;
- request ID enumeration does not grant approval rights;
- free-text/untrusted rejection comments are safely handled;
- no unnecessary PII/full payload in logs;
- safe error responses.

**Acceptance Mapping**

- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Spec Test Mapping**

- `transfer-approval-workflow.UT09`
- `transfer-approval-workflow.UT10`
- `transfer-approval-workflow.UT11`
- `transfer-approval-workflow.UT14`

**Done When**

- horizontal and vertical privilege-escalation scenarios are covered;
- security tests are GREEN;
- no sensitive data leakage is observed.

---

### transfer-approval-workflow.T21 — Complete failure, concurrency and atomicity validation

**Objective**

Validate non-happy-path workflow integrity before Gate 2.

**Scope**

Validate:

- request not found;
- unauthorized actor;
- invalid state transition;
- already processed request;
- missing rejection comment;
- database failure;
- actor mapping failure;
- concurrent approvals;
- stale UI action;
- history insert/state update rollback consistency.

**Acceptance Mapping**

- `transfer-approval-workflow.AC4`
- `transfer-approval-workflow.AC7`
- `transfer-approval-workflow.AC8`
- `transfer-approval-workflow.AC9`
- `transfer-approval-workflow.AC10`

**Done When**

- all relevant negative/failure tests are GREEN;
- no partial workflow state is observable;
- no duplicate business decision is persisted.

---

### transfer-approval-workflow.T22 — Update architecture documentation

**Objective**

Update `.ai-context/architecture.md` with the approved workflow design after implementation decisions are confirmed.

**Scope**

Document the consolidated:

- approval workflow state model;
- Manager → HR approval sequence;
- `transfer_approval_actions` entity;
- relationship between transfer request and action history;
- approver resolution;
- authorization boundary;
- transaction strategy;
- concurrency/stale-action protection;
- relevant indexes and constraints;
- distinction between `APPROVED` and transfer completion.

Do not copy the entire plan into architecture documentation.

**Acceptance Mapping**

Architecture/documentation task supporting the entire feature.

**Done When**

- architecture documentation reflects the implementation;
- no stale workflow/data-model information remains;
- any ADR-worthy divergence is documented separately.

---

### transfer-approval-workflow.T23 — Final traceability and Gate 2 preparation

**Objective**

Confirm the feature is ready for Gate 2 review.

**Scope**

Verify:

```text
BRD
 -> Spec
 -> AC
 -> Spec-derived tests
 -> Plan
 -> Tasks
 -> RED tests
 -> Implementation
 -> GREEN tests
 -> Gate 2
```

Confirm all ten acceptance criteria have implementation and test evidence.

**Required Traceability**

| Acceptance Criterion | Primary Tasks |
|---|---|
| AC1 | T01, T04, T07 |
| AC2 | T04, T06, T14, T17 |
| AC3 | T01, T02, T08, T12, T15, T18 |
| AC4 | T01, T02, T09, T12, T16, T19 |
| AC5 | T05, T06, T10, T14, T17 |
| AC6 | T01, T02, T05, T10, T12, T15, T18 |
| AC7 | T01, T02, T05, T11, T12, T16, T19 |
| AC8 | T04, T05, T06, T13, T14, T15, T16, T18, T19, T20 |
| AC9 | T01, T03, T06, T12, T13, T15, T16, T18, T19, T20, T21 |
| AC10 | T02, T03, T08, T09, T10, T11, T12, T15, T16, T20, T21 |

**Done When**

- all acceptance criteria have explicit implementation/test evidence;
- all required tests are GREEN;
- security and concurrency checks are complete;
- architecture documentation is updated;
- feature is ready for Gate 2 review.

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
```

Tasks may be implemented in smaller commits, but each task must remain independently reviewable and traceable.

---

# Open-Decision Guards

The implementation agent must **not invent answers** for the following unresolved business decisions from the specification:

1. Whether the required Manager is the current Manager, proposed Manager, or another designated approver.
2. Whether destination-Manager approval is required.
3. Whether more than one Manager approval is needed.
4. Which exact HR role/assignment owns eligibility validation.
5. Exact HR eligibility rules.
6. Delegation behavior.
7. Approver-unavailable behavior.
8. Approval SLA.
9. Reminder/escalation behavior.
10. Employee withdrawal while approval is pending.
11. Rejected-request resubmission behavior.
12. Whether approval comments become mandatory.
13. Who may view approval/rejection comments.
14. Conditional additional approval levels.

If implementation reaches any of these decisions before Gate 1 resolves them, stop that affected task and request a business decision rather than inferring behavior.

---

# Explicitly Not Included in These Tasks

- employee-data import;
- transfer-request creation;
- submitted-request editing;
- Payroll fulfilment;
- IT provisioning/de-provisioning;
- Facilities fulfilment;
- final employee organisational update;
- downstream orchestration implementation;
- notifications;
- reminders/escalations;
- approval delegation;
- SLA timers;
- request withdrawal;
- rejected-request reopening;
- transfer completion;
- dynamic workflow configuration;
- third-party workflow engine.

These belong to other specifications or future requirements.

---

# Revision R2 — Role-Dependent Approval Routes (2026-09-18)

Derived from transfer-approval-workflow.spec.md v1.2 and
transfer-approval-workflow.plan.md "Revision R2".

## Additional Task Execution Rules for R2

- Every route has exactly **two** approval stages. A change that gives a route a third stage
  contradicts BR-033 and must stop for specification review.
- Approver identities come from the snapshot on the request, never from a live resolution.
- Holding the HR role is not sufficient to action the HR stage. The actor must be the employee's
  Assigned HR or that department's HRVP.
- PENDING_CRO_APPROVAL and CRO_APPROVAL are the canonical escalated status and stage.

## transfer-approval-workflow.T24 — Route table and route-aware transitions

**Objective**

Replace the single transition map with a route table, and derive transitions from it.

**Scope**

- ROUTE_SEQUENCE for STANDARD, MANAGER_TRANSFER and HR_TRANSFER.
- `routeForSubjectRoles`, stagesForRoute, entryStatusFor, and route-aware
  isTransitionAllowed, `assertTransition` and
  `nextStatusFor`.
- PENDING_CRO_APPROVAL → pending role CRO, stage CRO_APPROVAL.
- APPROVED → IN_PROGRESS → COMPLETED stay declared here, owned by orchestration.

- **Acceptance Mapping** — AC11
- **Spec Test Mapping** — UT15, UT16, UT17
- **Done when** a transition valid on another route is refused, and each route reports exactly two
  approval stages.

## transfer-approval-workflow.T25 — Schema for the escalated stage

**Objective**

Let the database hold the escalated status, stage and actor.

**Scope**

- employee_transfer_requests.status check constraint gains PENDING_CRO_APPROVAL.
- `approval_route` column, constrained to the three routes.
- current_hr_employee_id, current_hrvp_employee_id approver snapshot, with
  transfer_requests_hr_idx and (approval_route, status) indexes.
- transfer_approval_actions.stage gains CRO_APPROVAL; `actor_role` gains HRVP and CRO.
- `approval_actions_one_decision_per_stage` continues to cover every stage, including the new one.

- **Acceptance Mapping** — AC11, AC9
- **Done when** the escalated status, stage and actor roles persist, and a second final decision on
  the escalated stage is refused by the database.

## transfer-approval-workflow.T26 — Scoped HR approver

**Objective**

Narrow the HR stage to the employee's own HR (CR-002).

**Scope**

At the HR stage, permit the actor only when they hold HR or HRVP **and** are the request's
snapshotted Assigned HR or HRVP. Report the acting role as HR or HRVP accordingly.

- **Acceptance Mapping** — AC12
- **Spec Test Mapping** — UT18, UT19
- **Done when** an HR user from another department is refused with the state and history unchanged,
  and the department HRVP can act and is recorded as HRVP.

## transfer-approval-workflow.T27 — Organisation-level approval stage

**Objective**

Let the organisation-level authority action the escalated stage, and nobody else.

**Scope**

At PENDING_CRO_APPROVAL, permit only an actor holding CRO. Record the decision as stage
CRO_APPROVAL with actor role CRO. Final approval on an escalated route reaches APPROVED and
triggers downstream orchestration exactly as the standard route does.

- **Acceptance Mapping** — AC14
- **Spec Test Mapping** — UT21, UT22, UT23, UT24
- **Done when** both escalated routes complete end to end, a Manager, HR user or HRVP is refused at
  the escalated stage, and the history records the stage and actor role.

## transfer-approval-workflow.T28 — Self-approval and circular-approval prevention

**Objective**

Refuse an approver who is the subject, or who reports to the subject.

**Scope**

- The existing self-approval refusal gains the explicit code SELF_APPROVAL_FORBIDDEN.
- `reportsTo(actor, subject)` — a recursive walk up the actor's reporting line, depth-bounded as a
  safety net against a cycle in master data — refuses with CIRCULAR_APPROVAL_FORBIDDEN.
- Applied at **every** stage, not only the HR stage.

- **Acceptance Mapping** — AC13
- **Spec Test Mapping** — UT20
- **Done when** a subordinate cannot approve their own manager's transfer, the refusal records
  nothing, and the department HRVP remains eligible so the request is not stalled.

## transfer-approval-workflow.T29 — Route-aware submission routing

**Objective**

Route a committed submission into the first stage of its own route.

**Scope**

`routeSubmitted` reads the request's `approval_route` FOR UPDATE, derives the entry status from it
and records the ROUTE action with that status. Still idempotent: it applies only to a request still
in SUBMITTED.

- **Acceptance Mapping** — AC11
- **Spec Test Mapping** — UT16, UT17

## transfer-approval-workflow.T30 — Scoped pending-approval queues

**Objective**

Show an approver only the requests they are the named approver for.

**Scope**

Scope the HR clause to current_hr_employee_id or current_hrvp_employee_id; add the escalated
clause for CRO holders; keep the manager clause; keep excluding the actor's own request. Include
`approvalRoute` in each entry.

- **Acceptance Mapping** — AC15
- **Spec Test Mapping** — UT26
- **Done when** an HR user no longer sees requests for employees who are not mapped to them, and no
  approver sees their own request.

## transfer-approval-workflow.T31 — Approval history exposure

**Objective**

Return the retained history to authorised approvers.

**Scope**

listHistory returns each stage, action, actor role, actor name, comment, status transition and
timestamp, ordered by time, with internal identifiers absent. Returned on API01 to an authorised
approver only; not exposed through the employee-facing journey.

- **Acceptance Mapping** — AC10, AC16
- **Spec Test Mapping** — UT24, UT25

## transfer-approval-workflow.T32 — Approver-facing organisational context

**Objective**

Give an approver the organisational mapping they need to judge a request.

**Scope**

Add `approvalRoute`, employee.currentManager, employee.assignedHr and hrApprovalCompleted to
the approval view, and route labels to the approvals screen.

- **Acceptance Mapping** — AC2, AC11
- **Spec Test Mapping** — UT02

## Unchanged by R2

Explicit persisted state, the status-conditional update that makes concurrent and stale decisions
safe, the append-only history, one final decision per stage, mandatory rejection comments, and the
transactional coupling of status and history. Their tests remain green.

---

# Revision v1.3 — Decision Outcome Reporting (retro-documented 2026-12-06)

Derived from `transfer-approval-workflow.spec.md` v1.3 (**Draft — pending Gate 1**).

## transfer-approval-workflow.T33 — Decision outcome reporting

**Status:** Implemented ahead of Gate 1 (commits `efbed0e`, `293c562`). **Retro-documented**: no RED run
was captured for this task, so it does not meet the constitution's test-first rule (§4) and must not be
presented as if it did.

**Objective**

Report a decision's outcome accurately: success tone for an approval, alert tone for a rejection or a
failure, and a sentence of its own when the final approver leaves nobody pending.

**Scope**

- `ApprovalPage` carries a tone with each banner message.
- `pendingWith: null` from API02 renders as "fully approved", never as "pending with null".
- `409` closes the opened request and refreshes the queue; `401`/`403` show the server's message.

- **Acceptance Mapping** — AC17
- **Spec Test Mapping** — UT27, UT28
- **Done when** `UT27` and `UT28` are GREEN. `UT27` is; `UT28` (tone) is **not yet written**. The task is
  therefore *Implemented, not Done*.
