# Spec: Transfer Downstream Orchestration

## Spec ID

`transfer-downstream-orchestration`

## Status

Approved v1.1 — Gate 1 decisions resolved 2026-09-16

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/transfer-downstream-orchestration.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*.

## Linked BRD

`.ai-context/BRD.md#BRD-007` — Employee Internal Transfer Digital Journey

## Intent

Orchestrate the downstream business activities required after an Internal Transfer Request has received all required approvals, so that the employee's organisational information and any applicable Payroll, IT, and Facilities activities can be coordinated as one transfer journey. The orchestration shall track the outcome of each required activity and shall not mark the transfer as completed until every required downstream activity has completed successfully.

## Context

- Base path: every endpoint is served under `/api/v1/internal-transfers`. The path was normalised at Gate 1 (see `employee-transfer-request.spec.md`, "API contract reconciliation"); API identifiers are unchanged. Corrected here on 2026-12-06 — the headings below still carried the superseded `/api/internal-transfer/requests` form.
- Builds on: `.ai-context/specs/employee-transfer-request.spec.md`
- Builds on: `.ai-context/specs/transfer-approval-workflow.spec.md`
- Related: `.ai-context/specs/transfer-status-tracking.spec.md`
- Related: `.ai-context/specs/employee-data-import.spec.md`
- Architecture reference: `.ai-context/architecture.md`
- Business context: After Manager confirmation and HR validation, the organisation may need to update organisational information, Payroll, IT access, and Facilities arrangements.
- The One-Point Employee Portal shall provide a coordinated journey rather than requiring the employee to interact independently with each downstream team/system.
- Exact integration mechanisms and data models are Technical Plan decisions.

---

# Actors and Downstream Participants

## Employee

The employee is the subject of the approved Internal Transfer Request.

The employee does not manually execute downstream system activities through this feature.

## Organisational / HR System

Responsible for applying the approved organisational changes associated with the employee transfer.

## Payroll

May require updates depending on the transfer.

## IT

May need to provision new access and/or remove access that is no longer appropriate after the transfer.

## Facilities

May need to arrange facilities-related changes when the employee's working location changes.

---

# Orchestration Entry Condition

Downstream orchestration shall begin only after the Internal Transfer Request has successfully completed all required business approvals.

Logical flow:

`Request Submitted`

→ `Manager Approved`

→ `HR Approved`

→ **`Downstream Orchestration`**

→ `Transfer Completed`

A request in `REJECTED`, `PENDING_MANAGER_APPROVAL`, or `PENDING_HR_APPROVAL` must not begin downstream transfer processing.

---

# Downstream Activities

For the assessment, the following logical activities are recognised.

| Activity | Purpose | Applicability |
|---|---|---|
| Organisational Update | Apply approved department/business unit, location and role information | Required |
| Payroll Update | Apply transfer-related Payroll changes | Conditional |
| IT Access Update | Provision/remove access associated with the transfer | Conditional |
| Facilities Update | Arrange facilities/location-related requirements | Conditional |

The exact conditions determining whether Payroll, IT, or Facilities action is required remain open business decisions.

---

# Downstream Activity States

Each downstream activity shall have one of the following logical states:

- `NOT_STARTED`
- `PENDING`
- `IN_PROGRESS`
- `COMPLETED`
- `FAILED`
- `NOT_REQUIRED`

The persistence model for these states is deferred to the Technical Plan.

---

# API Contract

## transfer-downstream-orchestration.API01 — POST `/api/v1/internal-transfers/{requestId}/orchestration`

Starts downstream processing for an approved Internal Transfer Request.

### Path Parameters

| Field | Type | Required | Description |
|---|---|---:|---|
| `requestId` | string | Yes | Approved Internal Transfer Request identifier |

### Success Response — `202 Accepted`

```json
{
  "requestId": "string",
  "orchestrationStatus": "IN_PROGRESS",
  "activities": [
    {
      "activity": "ORGANISATIONAL_UPDATE",
      "status": "PENDING"
    },
    {
      "activity": "PAYROLL_UPDATE",
      "status": "NOT_REQUIRED"
    },
    {
      "activity": "IT_ACCESS_UPDATE",
      "status": "PENDING"
    },
    {
      "activity": "FACILITIES_UPDATE",
      "status": "PENDING"
    }
  ]
}
```

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `401` | User/system caller is not authenticated | `{ "message": "Authentication required" }` |
| `403` | Caller is not authorised to initiate orchestration | `{ "message": "Not authorised to initiate transfer processing" }` |
| `404` | Transfer request does not exist | `{ "message": "Transfer request not found" }` |
| `409` | Request has not completed required approvals | `{ "message": "Transfer request is not approved for processing" }` |
| `409` | Orchestration has already been initiated | `{ "message": "Transfer processing has already been initiated" }` |

---

## transfer-downstream-orchestration.API02 — PATCH `/api/v1/internal-transfers/{requestId}/activities/{activity}`

Records a status update received for a downstream activity.

### Request Payload

```json
{
  "status": "COMPLETED",
  "referenceId": "string|null"
}
```

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "activity": "IT_ACCESS_UPDATE",
  "status": "COMPLETED",
  "orchestrationStatus": "IN_PROGRESS"
}
```

If this update completes the final required activity:

```json
{
  "requestId": "string",
  "activity": "IT_ACCESS_UPDATE",
  "status": "COMPLETED",
  "orchestrationStatus": "COMPLETED"
}
```

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `400` | Invalid activity/status | `{ "message": "Invalid downstream activity update" }` |
| `401` | Caller is not authenticated | `{ "message": "Authentication required" }` |
| `403` | Caller is not authorised to update the activity | `{ "message": "Not authorised to update this activity" }` |
| `404` | Request or activity does not exist | `{ "message": "Transfer activity not found" }` |
| `409` | Update conflicts with the current activity state | `{ "message": "Invalid activity state transition" }` |

---

# Acceptance Criteria

## transfer-downstream-orchestration.AC1 — Orchestration starts after final approval

**Given** an Internal Transfer Request has completed all required approvals,  
**When** the request becomes eligible for downstream processing,  
**Then** downstream orchestration shall be initiated  
**And** the required downstream activities shall be identified  
**And** the transfer shall enter an in-progress downstream state.

---

## transfer-downstream-orchestration.AC2 — Unapproved requests cannot start processing

**Given** an Internal Transfer Request has not completed all required approvals,  
**When** downstream orchestration is requested,  
**Then** the system shall reject the orchestration request  
**And** no downstream activity shall be initiated.

---

## transfer-downstream-orchestration.AC3 — Organisational information is included in processing

**Given** an approved transfer contains a proposed department/business unit, location, role/job position, and effective date,  
**When** downstream processing begins,  
**Then** an organisational update activity shall be created for the approved transfer information  
**And** its progress shall be tracked as part of the transfer journey.

---

## transfer-downstream-orchestration.AC4 — Applicable Payroll activity is initiated

**Given** an approved Internal Transfer Request requires a Payroll update,  
**When** downstream orchestration begins,  
**Then** a Payroll activity shall be initiated  
**And** the Payroll activity shall remain outstanding until its successful completion is recorded.

---

## transfer-downstream-orchestration.AC5 — Non-applicable Payroll activity is not outstanding

**Given** an approved Internal Transfer Request does not require a Payroll update,  
**When** downstream activities are determined,  
**Then** Payroll shall be represented as `NOT_REQUIRED` or excluded from required activities  
**And** it shall not prevent completion of the transfer.

---

## transfer-downstream-orchestration.AC6 — Applicable IT activity is initiated

**Given** the approved transfer requires IT access changes,  
**When** downstream orchestration begins,  
**Then** an IT access activity shall be initiated  
**And** the activity shall represent the required provisioning and/or removal of access  
**And** its progress shall be tracked until completion.

---

## transfer-downstream-orchestration.AC7 — Applicable Facilities activity is initiated

**Given** the approved transfer requires Facilities action,  
**When** downstream orchestration begins,  
**Then** a Facilities activity shall be initiated  
**And** its progress shall be tracked until completion.

---

## transfer-downstream-orchestration.AC8 — Activity completion updates journey progress

**Given** a required downstream activity is outstanding,  
**When** successful completion of that activity is recorded,  
**Then** the activity shall be marked `COMPLETED`  
**And** the updated state shall be available to the transfer status-tracking journey.

---

## transfer-downstream-orchestration.AC9 — Failed downstream activity does not complete transfer

**Given** a required downstream activity fails,  
**When** the failure is recorded,  
**Then** the affected activity shall be represented as `FAILED`  
**And** the overall transfer shall not be marked `COMPLETED`  
**And** other successfully completed activity states shall not be lost.

---

## transfer-downstream-orchestration.AC10 — Transfer completes only after all required activities complete

**Given** downstream orchestration is in progress,  
**When** every required downstream activity has completed successfully  
**And** all non-applicable activities are identified as `NOT_REQUIRED`,  
**Then** the downstream orchestration shall be marked `COMPLETED`  
**And** there shall be no outstanding required downstream action.

---

## transfer-downstream-orchestration.AC11 — Duplicate orchestration is prevented

**Given** downstream orchestration has already been initiated for an Internal Transfer Request,  
**When** another attempt is made to initiate the same orchestration,  
**Then** the system shall not create duplicate downstream activities  
**And** shall preserve the existing orchestration state.

---

## transfer-downstream-orchestration.AC12 — Downstream actions are auditable

**Given** a downstream activity changes state,  
**When** the state change is successfully recorded,  
**Then** the system shall retain sufficient information to identify the transfer request  
**And** the affected downstream activity  
**And** the resulting state  
**And** the date and time of the state change  
**And** an available downstream reference identifier where applicable.

---

# Unit Test Cases — Spec-Derived

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `transfer-downstream-orchestration.UT01` | AC1 | Fully approved request enters orchestration | Required downstream activities are identified and processing starts |
| `transfer-downstream-orchestration.UT02` | AC2 | Manager approval still pending | Orchestration rejected and no activity created |
| `transfer-downstream-orchestration.UT03` | AC2 | HR approval still pending | Orchestration rejected |
| `transfer-downstream-orchestration.UT04` | AC2 | Request has been rejected | Downstream processing does not start |
| `transfer-downstream-orchestration.UT05` | AC3 | Approved transfer begins processing | Organisational update activity is created |
| `transfer-downstream-orchestration.UT06` | AC4 | Payroll update is applicable | Payroll activity becomes outstanding |
| `transfer-downstream-orchestration.UT07` | AC5 | Payroll update is not applicable | Payroll does not block completion |
| `transfer-downstream-orchestration.UT08` | AC6 | IT changes are applicable | IT activity is initiated |
| `transfer-downstream-orchestration.UT09` | AC7 | Facilities action is applicable | Facilities activity is initiated |
| `transfer-downstream-orchestration.UT10` | AC8 | IT reports successful completion | IT activity becomes `COMPLETED` |
| `transfer-downstream-orchestration.UT11` | AC9 | Facilities activity fails | Facilities becomes `FAILED`; transfer remains incomplete |
| `transfer-downstream-orchestration.UT12` | AC10 | Final required activity completes | Orchestration becomes `COMPLETED` |
| `transfer-downstream-orchestration.UT13` | AC10 | One required activity remains pending | Transfer does not become `COMPLETED` |
| `transfer-downstream-orchestration.UT14` | AC11 | Orchestration start is requested twice | Duplicate activities are not created |
| `transfer-downstream-orchestration.UT15` | AC12 | Downstream activity changes state | State change and timestamp are retained |
| `transfer-downstream-orchestration.UT16` | AC9 | One activity fails after another completed | Completed activity remains completed and overall journey remains incomplete |

---

# Business Rules

1. Downstream processing begins only after all required transfer approvals have completed.
2. A rejected request must never proceed to downstream processing.
3. The approved transfer information is the basis for downstream activities.
4. Organisational information must be updated as part of the transfer journey.
5. Payroll may require an update.
6. IT may need to provision or remove access.
7. Facilities may need to arrange the employee's new location.
8. Only activities applicable to a particular transfer shall block completion.
9. A failed required activity prevents the overall transfer from being completed.
10. The transfer becomes complete only after every required downstream activity has successfully completed.
11. Downstream progress must be available to the employee-facing status journey.
12. Duplicate downstream processing for the same approved transfer must be prevented.

---

# Assumptions

For Draft v1.0:

1. Manager and HR approvals occur before downstream orchestration.
2. Organisational update is required for every approved transfer.
3. Payroll, IT, and Facilities activities are conditional.
4. The system can determine which downstream activities are applicable before or when orchestration begins.
5. Downstream systems or authorised integration components can report activity outcomes.
6. Failure of one downstream activity does not automatically undo already completed activities.
7. A failed activity prevents overall completion until the failure is resolved.
8. The employee does not manually perform downstream integration actions.

These assumptions require confirmation during Gate 1 where they represent business behaviour.

---

# Gate 1 Decisions

Approved for implementation on 2026-09-16. Applicability rules are derived from the BRD's own business rules rather than invented.

1. **Payroll applicability.** Required when the approved transfer changes the department/business unit **or** the role/job position, because either can carry a compensation or cost-centre consequence. Derived from BUS-RULE-014 ("only when the transfer has a Payroll impact").
2. **IT applicability.** Required when the approved transfer changes the department, role/job position, **or** location, since each can alter required system access. Derived from BUS-RULE-016.
3. **Facilities applicability.** Required when, and only when, the work location changes. BUS-RULE-015 states this explicitly.
4. **Organisational update.** Always required for every approved transfer (BR-012).
5. **Sequencing.** The organisational update is applied first, as part of orchestration initialisation, because it is the authoritative record every other team depends on. Payroll, IT and Facilities then proceed independently.
6. **Parallelism.** Payroll, IT and Facilities may progress in parallel. No business rule requires serialising them.
7. **Activity failure.** A failed required activity is recorded as `FAILED`, blocks completion, and stays visible. No completed activity is reversed (BRD §15 excludes failed-integration recovery from automated scope).
8. **Failure ownership.** Resolution is a manual operational action performed by an authorised operator through `API02`, which re-records the activity outcome.
9. **Automatic retries.** Not performed. Retrying is an explicit, authorised `API02` call, which keeps retry bounded by construction and avoids duplicating downstream effects.
10. **Manual-intervention threshold.** Not applicable — every retry is already manual.
11. **SLAs.** None. Constitution §17 forbids fabricating SLA values.
12. **Escalations.** None, following decision 11.
13. **Effective date arriving while incomplete.** The effective date is recorded business information; it does not gate, trigger, or fail downstream execution. Orchestration begins at approval.
14. **Partial completion.** Not a valid business outcome. A transfer is either `COMPLETED` (all required activities complete) or still in progress.
15. **Cancellation after downstream start.** Not supported (BRD §15).
16. **Compensation/rollback.** Not applicable, following decision 15.
17. **Employee-visible downstream detail.** Activity type and business-safe status only. Error codes, retry counts, payloads and internal system identifiers are never exposed.
18. **Final business completion.** Every required activity is `COMPLETED` and every non-applicable activity is `NOT_REQUIRED`, per BUS-RULE-017.

### Integration boundaries

No production Payroll, IT or Facilities contract has been supplied. Each is implemented behind an adapter interface with a controlled stub implementation that reports a deterministic result. The stubs are clearly labelled as simulated boundaries and invent no production endpoint, payload, authentication scheme, or SLA. Replacing a stub with a real integration requires only a new adapter implementation.

The organisational update is not a stub: it applies the approved department, location and job position to the employee master record inside the local transaction.

### Authorisation

Starting orchestration and recording activity outcomes are privileged operations gated by the `transfer.orchestrate` portal permission, following the `employee.import` permission pattern already in use. Orchestration is additionally started automatically by the system when HR approval completes.

### API path

Endpoints are served under the normalised `/api/v1/internal-transfers` base path agreed in `employee-transfer-request.spec.md` and addressed by the request reference (`TRF-000001`).

---

# Technical Decisions Deferred to Plan

The following belong in `transfer-downstream-orchestration.plan.md`:

- Database tables.
- ERD and relationships.
- Downstream activity persistence model.
- Integration protocols.
- REST versus messaging/event-driven integration.
- Synchronous versus asynchronous processing.
- Orchestration versus choreography.
- Queue/topic selection.
- Retry implementation.
- Timeout strategy.
- Idempotency mechanism.
- Dead-letter handling.
- Reconciliation process.
- Transaction boundaries.
- Compensation/rollback strategy.
- Concurrency controls.
- Integration authentication.
- Service boundaries.
- Observability implementation.
- Indexing.
- Data retention.
- Failure recovery mechanism.

Any finalized data-model, integration, or architectural decision from the plan must subsequently be reflected in `.ai-context/architecture.md`.

---

# Explicitly Out of Scope

- Creating the Internal Transfer Request.
- Manager approval/rejection.
- HR approval/rejection.
- Employee-facing status UI implementation.
- Final employee notification.
- Defining Payroll's internal business processes.
- Defining IT's internal provisioning implementation.
- Defining Facilities' internal processes.
- Building/replacing external Payroll, IT, HR, or Facilities systems.
- Database schema/ERD design at specification stage.
- Selecting messaging/integration technology.
- Detailed retry algorithms.
- Infrastructure design.

---

# Non-Functional Constraints

## Security

- Only authorised system components/users may initiate downstream processing.
- Downstream activity updates must be authenticated and authorised.
- Integration credentials and secrets must not appear in source-controlled specifications, plans, tasks, prompts, or logs.
- Only the minimum employee information necessary for a downstream activity shall be shared.
- Sensitive downstream responses must not be exposed directly to employees.
- Integration access shall follow least-privilege principles.

## Reliability

- Duplicate orchestration must not create duplicate downstream work.
- Repeated downstream completion messages must not create contradictory states.
- Failure of one downstream activity must not erase successful outcomes of other activities.
- Partial failures must remain recoverable and visible.
- The transfer must not be falsely marked complete while required work remains outstanding.

## Consistency

The following state must never occur:

`Transfer = COMPLETED`

while:

`Required Downstream Activity = PENDING / IN_PROGRESS / FAILED`

Activities marked `NOT_REQUIRED` shall not prevent completion.

## Auditability

The system shall retain sufficient information to determine:

- Transfer request involved.
- Downstream activity involved.
- Activity status.
- Time of status change.
- Available external/reference identifier.
- Authorised source responsible for the update.

---

# Traceability

`BRD → transfer-downstream-orchestration → AC → Test Case → Plan → Task → Implementation → Gate 2`

Examples:

`transfer-downstream-orchestration.AC2`
→ `transfer-downstream-orchestration.UT02/UT03/UT04`

`transfer-downstream-orchestration.AC9`
→ `transfer-downstream-orchestration.UT11/UT16`

`transfer-downstream-orchestration.AC10`
→ `transfer-downstream-orchestration.UT12/UT13`

---

# Gate 1 Questions

Before moving this specification to **Approved**, reviewers should confirm:

1. Which downstream activities are mandatory?
2. What determines Payroll applicability?
3. What determines IT applicability?
4. What determines Facilities applicability?
5. Can downstream activities execute in parallel?
6. What business behaviour is expected when an activity fails?
7. Are retries permitted/required?
8. Are downstream SLAs and escalations required?
9. What happens when the effective date arrives before processing completes?
10. Is cancellation possible after downstream processing starts?
11. Is compensation/rollback required after partial completion?
12. What exactly constitutes final transfer completion?
13. Does this orchestration model align with `transfer-status-tracking.spec.md`?
14. Does the proposed API contract match existing portal/integration conventions?

These questions were answered at Gate 1 on 2026-09-16 and the specification is **Approved v1.1** (see *Status* at the top of this file). They are retained as the record of what was asked; the answers are in the numbered Gate 1 decisions.