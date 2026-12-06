# Spec: Transfer Status Tracking

## Spec ID

`transfer-status-tracking`

## Status

Approved v1.2 — stakeholder access and route-aware stages added 2026-09-18
(v1.1: Gate 1 decisions resolved 2026-09-16)

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/transfer-status-tracking.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*.

### v1.2 revision summary

Two changes, both driven by BRD R2:

1. **Who may read a journey.** v1.1 protected the journey by ownership alone: the employee, and
   nobody else. BR-034 and BUS-RULE-030 require that employee's Reporting Manager, Assigned HR,
   department HR Vice President and an organisation-level authority to reach it as well, and require
   every other user to be refused. AC11 is restated and AC13 is added. BUS-RULE-019 is unchanged and
   still constrains employees (BRD §17.2 CR-008).
2. **Route-aware stages.** BR-033 gives a request one of three approval routes. The journey view
   therefore shows an Organisation-Level Approval stage, and reports a stage that the request's route
   does not use as **not required** rather than omitting it. AC14 is added.

Everything else — the read-only guarantee, the business-function rather than named-approver
presentation, the data-minimisation rules, the downstream stage representation — is unchanged.

## Linked BRD

`.ai-context/BRD.md#BRD-008` — Employee Internal Transfer Digital Journey

## Intent

Provide the employee with a single, read-only view of the progress of an Internal Transfer Request after submission, including its current overall status, completed journey stages, and actions currently pending with other stakeholders. The feature allows the employee to understand where the transfer request is in the journey without contacting Manager, HR, IT, Payroll, Facilities, or other teams individually.

## Context

- Base path: every endpoint is served under `/api/v1/internal-transfers`. The path was normalised at Gate 1 (see `employee-transfer-request.spec.md`, "API contract reconciliation"); API identifiers are unchanged. Corrected here on 2026-12-06 — the headings below still carried the superseded `/api/internal-transfer/requests` form.
- Builds on: `.ai-context/specs/employee-transfer-request.spec.md`
- Related: `.ai-context/specs/transfer-approval-workflow.spec.md`
- Related: `.ai-context/specs/employee-data-import.spec.md`
- Architecture reference: `.ai-context/architecture.md`
- Business requirement: Employee must be able to view the current status of the request and actions pending with other stakeholders.
- The portal acts as the employee's single view of progress across the transfer journey.
- This specification defines the employee-facing status representation and behaviour.
- The technical mechanism used to collect, persist, calculate, or synchronise statuses is deferred to the Technical Plan.

---

# Actors

## Employee

The employee who is the subject of the Internal Transfer Request.

The employee can:

- View their transfer request.
- View its current overall status.
- View journey progress.
- View completed stages.
- View pending stakeholder actions.

The employee does not perform Manager, HR, Payroll, IT, or Facilities actions through this status-tracking feature.

---

# Journey Status Model

For this assessment, the employee-facing journey may represent the following logical stages:

1. Request Submitted
2. Manager Review
3. HR Validation
4. Organisational Update
5. Payroll Update
6. IT Access Update
7. Facilities Update
8. Transfer Completed

Not every downstream activity is necessarily required for every transfer. For example, Payroll, IT, or Facilities actions may depend on the nature of the transfer.

Whether those activities execute sequentially or in parallel is a **Technical Plan / orchestration decision** and is not defined by this specification.

---

# Employee-Facing Overall Status

The status view shall expose a meaningful overall request status.

For this assessment, the following logical statuses are recognised:

| Status | Meaning |
|---|---|
| `SUBMITTED` | Transfer request has been successfully submitted |
| `PENDING_MANAGER_APPROVAL` | Manager action is required |
| `PENDING_HR_APPROVAL` | HR action is required |
| `PENDING_CRO_APPROVAL` — v1.2 | Organisation-level approval is required. Occurs only on the Manager and HR transfer routes |
| `APPROVED` | Every approval stage of the request's route is complete |
| `IN_PROGRESS` | Required downstream transfer activities are being processed |
| `COMPLETED` | Required transfer activities have completed |
| `REJECTED` | Transfer request has been rejected |

Additional internal technical statuses may be introduced in the Technical Plan if necessary, but they must map to a clear employee-facing state.

---

# Progress Stage States

Each journey stage exposed to the employee shall have one of the following logical states:

- `NOT_STARTED`
- `PENDING`
- `COMPLETED`
- `FAILED`
- `NOT_REQUIRED`

The exact persistence mechanism for these states is not part of this specification.

---

# API Contract

## transfer-status-tracking.API01 — GET `/api/v1/internal-transfers/{requestId}/status`

Returns the current status and progress of an Internal Transfer Request.

### Path Parameters

| Field | Type | Required | Description |
|---|---|---:|---|
| `requestId` | string | Yes | Internal Transfer Request identifier |

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "overallStatus": "PENDING_HR_APPROVAL",
  "approvalRoute": "STANDARD",
  "accessBasis": "SELF",
  "pendingActions": [
    {
      "stakeholder": "HR",
      "action": "Validate transfer eligibility",
      "status": "PENDING"
    }
  ],
  "stages": [
    {
      "stage": "REQUEST_SUBMITTED",
      "status": "COMPLETED"
    },
    {
      "stage": "MANAGER_REVIEW",
      "status": "COMPLETED"
    },
    {
      "stage": "HR_VALIDATION",
      "status": "PENDING"
    },
    {
      "stage": "ORG_AUTHORITY_REVIEW",
      "status": "NOT_REQUIRED"
    },
    {
      "stage": "ORGANISATIONAL_UPDATE",
      "status": "NOT_STARTED"
    }
  ]
}
```

Added in v1.2:

- `approvalRoute` — `STANDARD`, `MANAGER_TRANSFER` or `HR_TRANSFER`, so the employee can see which
  approval chain their request follows;
- `accessBasis` — the relationship that permitted this read: `SELF`, `MANAGER`, `HR`, `HRVP` or
  `CRO` (`employee-data-access-control` FR8);
- the `ORG_AUTHORITY_REVIEW` stage, reported as `NOT_REQUIRED` on the standard employee route.

The view continues to name **business functions** rather than individual approvers, and continues to
expose no error codes, retry counts or internal identifiers.

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `401` | User is not authenticated | `{ "message": "Authentication required" }` |
| `403` | User has no organisational relationship with the employee the request belongs to | `{ "message": "You are not authorised to view this transfer request" }` |
| `404` | Transfer request does not exist | `{ "message": "Transfer request not found" }` |

The `403` body contains no part of the journey — no stages, no status, no organisational values
(`employee-data-access-control` FR6).

---

## transfer-status-tracking.API02 — GET `/api/v1/internal-transfers`

Returns Internal Transfer Requests available to the authenticated employee so that the employee can locate a request and access its progress.

### Success Response — `200 OK`

```json
{
  "requests": [
    {
      "requestId": "string",
      "proposedDepartment": "string",
      "proposedLocation": "string",
      "proposedRole": "string",
      "effectiveDate": "YYYY-MM-DD",
      "overallStatus": "PENDING_MANAGER_APPROVAL"
    }
  ]
}
```

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `401` | User is not authenticated | `{ "message": "Authentication required" }` |

---

# Acceptance Criteria

## transfer-status-tracking.AC1 — Employee can view submitted transfer requests

**Given** an authenticated employee has submitted one or more Internal Transfer Requests,  
**When** the employee opens the Internal Transfer Request area,  
**Then** the system shall display the transfer requests available to that employee  
**And** each request shall provide sufficient information to identify the requested transfer  
**And** each request shall display its current overall status.

---

## transfer-status-tracking.AC2 — Employee can view current request status

**Given** an employee has an Internal Transfer Request,  
**When** the employee opens the status of that request,  
**Then** the system shall display the current overall status of the request  
**And** the displayed status shall reflect the latest successfully recorded journey state.

---

## transfer-status-tracking.AC3 — Employee can view journey progress

**Given** an Internal Transfer Request has entered the transfer journey,  
**When** the employee views the request status,  
**Then** the system shall display the applicable journey stages  
**And** shall distinguish completed stages from pending stages  
**And** shall distinguish stages that have not yet started  
**And** shall identify stages that are not required where applicable.

---

## transfer-status-tracking.AC4 — Manager-pending action is visible

**Given** a transfer request is in `PENDING_MANAGER_APPROVAL`,  
**When** the employee views the request progress,  
**Then** Manager Review shall be shown as pending  
**And** the employee shall be able to understand that action is currently pending with the Manager.

---

## transfer-status-tracking.AC5 — HR-pending action is visible

**Given** Manager approval has been completed  
**And** the request is in `PENDING_HR_APPROVAL`,  
**When** the employee views the request progress,  
**Then** Manager Review shall be shown as completed  
**And** HR Validation shall be shown as pending  
**And** the employee shall be able to understand that action is currently pending with HR.

---

## transfer-status-tracking.AC6 — Approval progress is reflected

**Given** all required business approvals have completed successfully,  
**When** the employee views the request status,  
**Then** the approval stages shall be shown as completed  
**And** the overall request shall no longer be shown as pending Manager or HR approval.

---

## transfer-status-tracking.AC7 — Downstream pending actions are visible

**Given** the transfer request has completed the required approvals  
**And** one or more downstream activities are required,  
**When** the employee views the request progress,  
**Then** the system shall show the applicable downstream activities  
**And** shall identify which activities are completed, pending, not started, failed, or not required  
**And** the employee shall be able to understand which stakeholder action remains outstanding.

---

## transfer-status-tracking.AC8 — Rejected request is clearly represented

**Given** the transfer request has been rejected by an authorised stakeholder,  
**When** the employee views the request,  
**Then** the overall status shall be displayed as `REJECTED`  
**And** no subsequent unstarted journey stage shall be represented as actively pending.

---

## transfer-status-tracking.AC9 — Completed transfer is clearly represented

**Given** all required activities for the Internal Transfer Request have successfully completed,  
**When** the employee views the request,  
**Then** the overall status shall be displayed as `COMPLETED`  
**And** all required journey stages shall be represented as completed  
**And** there shall be no pending stakeholder action.

---

## transfer-status-tracking.AC10 — Non-required downstream stages are distinguishable

**Given** a downstream activity is not applicable to a particular Internal Transfer Request,  
**When** the employee views journey progress,  
**Then** that activity shall not be presented as an outstanding action  
**And** where the stage is displayed, it shall be identified as `NOT_REQUIRED`.

---

## transfer-status-tracking.AC11 — An unrelated user cannot view a transfer journey

**Given** an authenticated user with no organisational relationship to the employee a transfer
request belongs to,
**When** the status request is processed,
**Then** the system shall deny access
**And** shall not expose that employee's transfer information or journey progress.

Restated in v1.2. v1.1 stated this as "an employee cannot view another employee's transfer". The
rule is the same and is now expressed in terms of the relationship rather than of ownership, because
some other users — those in AC13 — legitimately can view it. BUS-RULE-019 continues to constrain
employees, and no employee gains access to another employee's request (BRD §17.2 CR-008).

---

## transfer-status-tracking.AC13 — The employee's own stakeholders can view the journey — v1.2

**Given** a transfer request belonging to an employee,
**When** any of the following users requests its status
- that employee,
- that employee's Reporting Manager,
- that employee's Assigned HR,
- the HR Vice President of that employee's department,
- an organisation-level authority,

**Then** the system shall return the journey
**And** shall state the relationship that permitted the read.

**Given** the same request,
**When** a Manager of another team, an HR user of another department, an unrelated employee, the
employee-data administrator, or a portal identity that maps to no employee record requests it,
**Then** the system shall deny access (AC11).

The rule, and the full set of positive and negative cases, is specified in
`employee-data-access-control.spec.md`. This acceptance criterion binds the transfer journey to it.

---

## transfer-status-tracking.AC14 — Journey stages follow the request's approval route — v1.2

**Given** an Internal Transfer Request following one of the three approval routes,
**When** the employee views journey progress,
**Then** the approval stages shall reflect that route:

| Route | Manager Review | HR Validation | Organisation-Level Approval |
|---|---|---|---|
| `STANDARD` | applicable | applicable | `NOT_REQUIRED` |
| `MANAGER_TRANSFER` | `NOT_REQUIRED` | applicable | applicable |
| `HR_TRANSFER` | applicable | `NOT_REQUIRED` | applicable |

**And** a stage the route does not use shall be identified as `NOT_REQUIRED` rather than omitted, so
the employee can see it was not skipped by accident
**And** a `NOT_REQUIRED` stage shall never be presented as an outstanding action
**And** a completed journey shall have no stage left in `PENDING`, `NOT_STARTED` or `FAILED`.

---

## transfer-status-tracking.AC12 — Status view is read-only

**Given** an employee is viewing transfer progress,  
**When** the employee interacts with the status-tracking feature,  
**Then** the employee shall not be able to approve, reject, or manually change the status of Manager, HR, Payroll, IT, Facilities, or other stakeholder activities through this feature.

---

# Unit Test Cases — Spec-Derived

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `transfer-status-tracking.UT01` | AC1 | Employee has submitted requests | Employee's requests and statuses are returned |
| `transfer-status-tracking.UT02` | AC2 | Employee opens a request | Latest overall status is returned |
| `transfer-status-tracking.UT03` | AC3 | Request contains multiple journey stages | Correct state is returned for each applicable stage |
| `transfer-status-tracking.UT04` | AC4 | Manager approval is pending | Manager shown as pending stakeholder |
| `transfer-status-tracking.UT05` | AC5 | Manager approved and HR is pending | Manager completed; HR pending |
| `transfer-status-tracking.UT06` | AC6 | HR completes final required approval | Approval stages shown completed |
| `transfer-status-tracking.UT07` | AC7 | Downstream activities are processing | Applicable pending stakeholder activities are returned |
| `transfer-status-tracking.UT08` | AC8 | Manager rejects transfer | Overall status is `REJECTED` |
| `transfer-status-tracking.UT09` | AC8 | HR rejects transfer | Overall status is `REJECTED` |
| `transfer-status-tracking.UT10` | AC9 | All required activities complete | Overall status is `COMPLETED` and no pending action exists |
| `transfer-status-tracking.UT11` | AC10 | Payroll update is not applicable | Payroll is not represented as pending |
| `transfer-status-tracking.UT12` | AC11 | Employee requests another employee's request | Access denied and transfer data is not returned |
| `transfer-status-tracking.UT13` | AC12 | Employee attempts status modification | Status cannot be modified through tracking functionality |
| `transfer-status-tracking.UT14` | AC3 | Stage has not started | Stage is represented as `NOT_STARTED` |
| `transfer-status-tracking.UT15` | AC7 | Applicable downstream stage fails | Stage is represented as failed without incorrectly marking the journey complete |
| `transfer-status-tracking.UT16` | AC13 | Reporting Manager, Assigned HR, department HRVP and organisation-level authority each request the journey | `200` each, with the correct access basis |
| `transfer-status-tracking.UT17` | AC11 | Manager of another team, HR user of another department, unrelated employee, employee-data administrator, or identity with no employee record | `403`; no journey content in the body |
| `transfer-status-tracking.UT18` | AC14 | Manager transfer route viewed | Manager Review is `NOT_REQUIRED`; HR Validation pending |
| `transfer-status-tracking.UT19` | AC14 | HR transfer route viewed | HR Validation is `NOT_REQUIRED`; Manager Review pending |
| `transfer-status-tracking.UT20` | AC14 | Escalated stage pending | Organisation-Level Authority is the pending stakeholder |
| `transfer-status-tracking.UT21` | AC14, AC9 | Escalated route approved and completed | Both applicable approval stages completed; nothing pending |

---

# Business Rules

1. An employee must be able to view the current status of their Internal Transfer Request.
2. An employee must be able to see actions pending with other stakeholders.
3. The portal provides the employee with a single view of the transfer journey.
4. Status information must reflect completed and outstanding journey stages.
5. A rejected request must not appear as if normal transfer processing is continuing.
6. A completed request must have no outstanding required stakeholder actions.
7. Activities that are not applicable to a transfer must not be represented as outstanding work.
8. The employee's status view is informational and does not provide stakeholder approval capabilities.
9. **v1.2** — A transfer journey is readable by the employee it belongs to and by that employee's own
   organisational stakeholders, and by nobody else.
10. **v1.2** — The journey presents the approval stages of the request's own route, and reports a
    stage the route does not use as not required.

---

# Assumptions

The supplied assessment does not fully define how progress should be represented. For Draft v1.0, the following assumptions are made:

1. Status tracking becomes available after a transfer request has been successfully submitted.
2. Employees can view only transfer requests they are authorised to access.
3. Manager and HR approval progress is included in the journey.
4. Downstream activities may include organisational updates, Payroll, IT, and Facilities.
5. Not every downstream activity is necessarily required for every transfer.
6. The employee-facing status view is read-only.
7. Detailed technical errors from downstream systems will not be exposed directly to employees.
8. The portal presents a consolidated state even if multiple underlying systems participate in the journey.

These assumptions require confirmation during Gate 1 where they represent unresolved business behaviour.

---

# Gate 1 Decisions

Approved for implementation on 2026-09-16.

1. **Employee-facing statuses.** Exactly the seven listed in the Employee-Facing Overall Status table above: `SUBMITTED`, `PENDING_MANAGER_APPROVAL`, `PENDING_HR_APPROVAL`, `APPROVED`, `IN_PROGRESS`, `COMPLETED`, `REJECTED`. No additional business-facing status is introduced.
2. **Downstream visibility.** All stages applicable to that transfer are shown with their state, not only the currently pending one. This matches the consolidated progress view in BRD §12, whose whole purpose is a single view of the journey.
3. **Stakeholder identification.** Business function only — `Manager`, `HR`, `Organisational Administration`, `Payroll`, `IT`, `Facilities`. BRD BR-017 names business functions, and withholding individual identities satisfies the constitution's data-minimisation rule.
4. **Rejection comments.** Not exposed through the employee-facing status journey (see `transfer-approval-workflow` Gate 1 decision 13). The employee sees the `REJECTED` outcome.
5. **Failed downstream detail.** The stage is shown as `FAILED` with no error code, retry count, payload, or internal system identifier.
6. **Completed-stage timestamps.** Not returned. The API01 response schema defined above carries stage status only; no timestamp field is added beyond it.
7. **Estimated completion / SLA.** Not displayed. No SLA exists to display (constitution §17).
8. **Historical requests.** Employees can view their completed and rejected requests as well as the active one, since BR-018 requires visibility of the completed journey.
9. **History retention.** History remains visible indefinitely. No retention or expiry rule is introduced.
10. **`FAILED` presentation.** Shown as `FAILED` directly. The value is already a clean business-safe state and hiding it would contradict the constitution's ban on silent failure.
11. **Mandatory vs conditional activities.** Identical to the `transfer-downstream-orchestration` Gate 1 decisions: organisational update always required; Payroll, IT and Facilities conditional.
12. **Applicability conditions.** As decided in `transfer-downstream-orchestration.spec.md` (decisions 1–3). Status tracking reads those outcomes and never recalculates them.
13. **Concurrent downstream actions.** Yes — multiple downstream stages may be pending at once, so `pendingActions` may contain more than one stakeholder.
14. **Notifications on status change.** No intermediate notifications. Only the final completion confirmation exists, per `transfer-completion-notification.spec.md`. The employee sees progress by opening the portal.

### Rejected-journey stage representation

The stage at which a rejection occurred is represented as `COMPLETED`, because the review genuinely concluded, and every later stage stays `NOT_STARTED`. The overall `REJECTED` status carries the outcome. `FAILED` is reserved for downstream execution failures so that a business decision is never conflated with a technical fault.

### API path

Endpoints are served under the normalised `/api/v1/internal-transfers` base path agreed in `employee-transfer-request.spec.md`.

---

# Technical Decisions Deferred to Plan

The following belong to the Technical Plan:

- Status database schema.
- Transfer-stage tables.
- Status-history/audit tables.
- ERD and database relationships.
- Status indexing strategy.
- Whether overall status is stored or derived.
- Status aggregation algorithm.
- Polling versus event-driven updates.
- Real-time updates versus refresh-based status retrieval.
- Integration mechanism with downstream systems.
- Retry and reconciliation mechanisms.
- Failure-state persistence.
- Caching strategy.
- API implementation structure.
- Parallel versus sequential technical orchestration.
- Event/message architecture.
- Concurrency strategy.

Any resulting system-wide data model or integration decision must subsequently be reflected in `.ai-context/architecture.md`.

---

# Explicitly Out of Scope

- Creating a transfer request.
- Editing a transfer request.
- Manager approval/rejection implementation.
- HR approval/rejection implementation.
- Performing Payroll updates.
- Performing IT provisioning/de-provisioning.
- Performing Facilities arrangements.
- Updating employee organisational records.
- Implementing downstream orchestration.
- Final notification delivery.
- Employee withdrawal/cancellation unless separately confirmed.
- Reminder/escalation behaviour.
- Database table and ERD design.

---

# Non-Functional Constraints

## Security

- Status APIs require authentication.
- Authorisation must be enforced server-side.
- An employee must not obtain another employee's transfer details by modifying a request identifier.
- Only information necessary for the employee journey should be exposed.
- Sensitive internal integration details must not be returned in employee-facing responses.
- PII, credentials, secrets, and tokens must not be logged improperly.

## Consistency

- The overall status and journey-stage statuses must not contradict one another.
- `COMPLETED` must not be returned while a required stage remains pending or failed.
- `REJECTED` must not be represented simultaneously as active downstream processing.
- `NOT_REQUIRED` stages must not contribute to outstanding-action calculations.

## Reliability

A temporary failure retrieving status information must not modify the underlying transfer workflow.

The status-tracking feature is observational; reading the journey must not cause workflow transitions.

---

# Traceability

This feature maintains the SDD chain:

`BRD → transfer-status-tracking → AC → Test Case → Plan → Task → Implementation → Gate 2`

Examples:

`transfer-status-tracking.AC5 → transfer-status-tracking.UT05`

`transfer-status-tracking.AC9 → transfer-status-tracking.UT10`

`transfer-status-tracking.AC11 → transfer-status-tracking.UT12`

---

# Gate 1 Questions

Before moving this specification to **Approved**, reviewers should confirm:

1. Are the proposed employee-facing statuses appropriate?
2. Which journey stages must be visible to the employee?
3. Which downstream activities are conditional?
4. Should rejected reasons/comments be shown?
5. Should failed downstream actions be visible directly to the employee?
6. Should timestamps be displayed?
7. Should historical requests remain accessible?
8. Should stakeholder names or only stakeholder roles be displayed?
9. Are notifications part of status tracking or a separate feature?
10. Does the proposed API contract match existing One-Point Employee Portal conventions?
11. Does the status model correctly align with `transfer-approval-workflow.spec.md`?
12. Are any additional business states required before Technical Plan authoring?

These questions were answered at Gate 1 on 2026-09-16 and the specification is **Approved v1.2** (see *Status* at the top of this file). They are retained as the record of what was asked; the answers are in the numbered Gate 1 decisions.