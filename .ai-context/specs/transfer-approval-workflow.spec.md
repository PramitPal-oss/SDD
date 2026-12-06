# Spec: Transfer Approval Workflow

## Spec ID

`transfer-approval-workflow`

## Status

Approved v1.2 — role-dependent approval routes, organisation-level authority, scoped HR approver,
and circular-approval prevention added 2026-09-18 (v1.1: Gate 1 decisions resolved 2026-09-16)

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/transfer-approval-workflow.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*. **v1.3 is a Draft awaiting Gate 1** — see "Revision v1.3" at the end of this file.

### v1.2 revision summary

BRD R2 (BR-033, BUS-RULE-031, BUS-RULE-032) makes the approval chain depend on what the
**transferring employee** is:

| Route | Stage 1 | Stage 2 |
|---|---|---|
| `STANDARD` — a regular employee | Reporting Manager | Assigned HR |
| `MANAGER_TRANSFER` — the employee is a Manager | Assigned HR | Organisation-level authority |
| `HR_TRANSFER` — the employee is an HR user | Reporting Manager | Organisation-level authority |

Every route has exactly **two** approval stages. The escalated routes replace a standard stage
rather than adding one, so no route gains an approval level.

Two previously approved decisions are changed. Both conflicts and their resolutions are recorded in
BRD §17.2 and in ADR-0003:

- **CR-001** — v1.1 Gate 1 decision 14 ("Additional approval levels. None.") is superseded for the
  two escalated routes.
- **CR-002** — v1.1 Gate 1 decision 4 ("Any portal user holding the `HR` role may perform HR
  validation") is narrowed: only the employee's Assigned HR, or their department's HR Vice
  President, may action the HR stage.

The route shapes for Manager and HR transfers, and the identity of the organisation-level approver,
are **proposed design decisions** (BRD §17.3 PDD-001 to PDD-003), because the assessment does not
name that approver. They are marked as proposals wherever they appear.

The standard employee route, the state-transition discipline, the rejection rules, the one-decision-
per-stage rule, the stale-action handling and the audit requirements are all unchanged.

## Linked BRD

`.ai-context/BRD.md#BRD-006` — Employee Internal Transfer Digital Journey

## Intent

Provide a controlled approval workflow for a submitted employee internal transfer request so that the appropriate business stakeholders can review the proposed transfer, approve or reject it, and provide the decision required before downstream transfer activities begin.

This specification starts **after an internal transfer request has been successfully submitted**. It does not define how the employee data is imported or how the transfer request itself is created; those responsibilities belong to the related specifications.

## Context

- Base path: every endpoint is served under `/api/v1/internal-transfers`. The path was normalised at Gate 1 (see `employee-transfer-request.spec.md`, "API contract reconciliation"); API identifiers are unchanged. Corrected here on 2026-12-06 — the headings below still carried the superseded `/api/internal-transfer/requests` form.
- Builds on: `.ai-context/specs/employee-transfer-request.spec.md`
- Related: `.ai-context/specs/employee-data-import.spec.md`
- Architecture reference: `.ai-context/architecture.md`
- Business context: The assessment states that the manager confirms the transfer and HR validates eligibility before organisational information and other downstream systems are updated.
- This specification intentionally does not decide the technical implementation of the workflow engine, database schema, notification mechanism, or integration mechanism. Those decisions belong in the Technical Plan.

---

## Actors

### Manager

The manager responsible for the employee's transfer request reviews the submitted request and records an approval or rejection decision.

### HR

HR reviews a transfer request at the HR stage, validates the employee's eligibility for the proposed
transfer, and records an approval or rejection decision.

**v1.2:** the HR stage may be actioned only by the **Assigned HR** of the employee being transferred
— the HR mapped to that employee's department and location — or by the **HR Vice President** of that
department. Holding the `HR` role is not sufficient (CR-002).

### HR Vice President — v1.2

The HR Vice President is the HR escalation for a department. They may action the HR stage for any
employee of their department, and are the eligible approver where the Assigned HR cannot act — for
example because the Assigned HR is the subject of the transfer, or reports to the employee being
transferred.

### Organisation-Level Authority — v1.2

The organisation-level authority actions the second stage of the two escalated routes. They review
the transfer of a Manager or of an HR user, where the standard stakeholders cannot provide an
impartial decision, and record an approval or rejection.

The specific role is a proposed design decision (Gate 1 decision 15, BRD §17.3 PDD-001).

### Employee

The employee is the subject of the transfer request and can observe the resulting request status through the transfer journey.

The employee does **not** approve their own transfer request, whatever roles they hold.

---

## Business Workflow

### v1.1 — the standard employee route, unchanged

`Transfer Request Submitted → Manager Review → HR Validation → Approved for Downstream Processing`

### v1.2 — the route depends on the transferring employee

```text
                     Transfer Request Submitted
                                │
        ┌───────────────────────┼────────────────────────┐
        │                       │                        │
  a regular employee      a Manager                an HR user
        │                       │                        │
        ▼                       ▼                        ▼
  Manager Review          HR Validation          Manager Review
        │                       │                        │
        ▼                       ▼                        ▼
  HR Validation      Organisation-Level       Organisation-Level
        │                  Approval                 Approval
        │                       │                        │
        └───────────────────────┼────────────────────────┘
                                ▼
                 Approved for Downstream Processing
```

The employee's roles decide the route, and the route is fixed at submission
(`employee-transfer-request` BR9). The employee cannot influence it beyond the roles they already
hold, and cannot influence their approvers at all.

Rejection can occur during **either** stage of **any** route:

`Stage 1 → Rejected` or `Stage 2 → Rejected`

A rejected request does not proceed to downstream transfer processing.

### Why the escalated routes are shaped this way — proposed design decisions

**A Manager transfer runs HR → organisation-level authority.** A manager's own transfer cannot
meaningfully be "confirmed by their manager" at the same level, which is what the requirement calls
a simplified escalation. HR eligibility validation is kept because BR-011 requires it for the
journey and R2 does not revoke it. The result is one higher-level approval and no extra stage
(PDD-002).

**An HR transfer runs Reporting Manager → organisation-level authority.** Stated explicitly by the
requirement. The HR-validation stage is dropped because the subject *is* the HR user: having an HR
colleague validate their own team lead is the self-review R2 asks us to avoid (PDD-003).

---

# API Contract

> The assessment requires API contracts to be defined in the feature specification. Exact service structure, persistence design and implementation technology remain Technical Plan decisions.

## transfer-approval-workflow.API01 — GET `/api/v1/internal-transfers/{requestId}/approval`

Returns the approval information required by an authorised approver.

### Path Parameters

| Field       | Type   | Required | Description                                 |
| ----------- | ------ | -------: | ------------------------------------------- |
| `requestId` | string |      Yes | Identifier of the internal transfer request |

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "approvalRoute": "STANDARD",
  "employee": {
    "employeeId": "string",
    "name": "string",
    "currentDepartment": "string",
    "currentLocation": "string",
    "currentRole": "string",
    "currentManager": "string|null",
    "assignedHr": "string|null"
  },
  "proposedTransfer": {
    "department": "string",
    "location": "string",
    "role": "string",
    "effectiveDate": "YYYY-MM-DD",
    "reason": "string|null"
  },
  "requestStatus": "PENDING_MANAGER_APPROVAL",
  "pendingWith": "MANAGER",
  "managerApprovalCompleted": false,
  "hrApprovalCompleted": false,
  "history": [
    {
      "stage": "SUBMISSION",
      "action": "ROUTE",
      "actorRole": "SYSTEM",
      "actorName": null,
      "comment": null,
      "previousStatus": "SUBMITTED",
      "newStatus": "PENDING_MANAGER_APPROVAL",
      "actedAt": "2026-09-18T10:00:00.000Z"
    }
  ]
}
```

Added in v1.2:

- `approvalRoute` — `STANDARD`, `MANAGER_TRANSFER` or `HR_TRANSFER`, so an approver can see why the
  request reached them and which stage follows;
- `employee.currentManager` and `employee.assignedHr` — the organisational mapping an approver needs
  to judge the request (BR-029);
- `hrApprovalCompleted` — completes the pair with the existing `managerApprovalCompleted`, so a
  reviewer on an escalated route can see which earlier stage has been decided;
- `history` — the approval history required by AC10, previously specified as retained but not
  exposed. It is available to authorised approvers and audit consumers only, never through the
  employee-facing journey (Gate 1 decision 13).

### Exceptions

| Code  | Condition                                    | Response Body                                                    |
| ----- | -------------------------------------------- | ---------------------------------------------------------------- |
| `401` | User is not authenticated                    | `{ "message": "Authentication required" }`                       |
| `403` | User is not authorised to review the request | `{ "message": "You are not authorised to review this request" }` |
| `404` | Transfer request does not exist              | `{ "message": "Transfer request not found" }`                    |
| `409` | Request is not at an approval stage          | `{ "message": "Request is not available for approval" }`         |

---

## transfer-approval-workflow.API02 — POST `/api/v1/internal-transfers/{requestId}/approval`

Records an approval decision for the stakeholder currently responsible for the request.

### Request Payload

```json
{
  "decision": "APPROVE",
  "comment": "string|null"
}
```

### Success Response — `200 OK`

Example after Manager approval:

```json
{
  "requestId": "string",
  "decision": "APPROVE",
  "completedBy": "MANAGER",
  "requestStatus": "PENDING_HR_APPROVAL",
  "pendingWith": "HR"
}
```

Example after final HR approval on the standard route:

```json
{
  "requestId": "string",
  "decision": "APPROVE",
  "completedBy": "HR",
  "requestStatus": "APPROVED",
  "pendingWith": null
}
```

Example after HR approval on a **Manager transfer**, which escalates rather than completing — v1.2:

```json
{
  "requestId": "string",
  "decision": "APPROVE",
  "completedBy": "HR",
  "requestStatus": "PENDING_CRO_APPROVAL",
  "pendingWith": "CRO"
}
```

Example after the organisation-level approval completes an escalated route — v1.2:

```json
{
  "requestId": "string",
  "decision": "APPROVE",
  "completedBy": "CRO",
  "requestStatus": "APPROVED",
  "pendingWith": null
}
```

`completedBy` reports the role the actor acted **as**: `MANAGER`, `HR`, `HRVP` or `CRO`. An HR Vice
President acting at the HR stage is reported as `HRVP`, so the history records which of the two
eligible HR approvers decided.

### Exceptions

| Code  | Condition                                                                           | Response Body                                                     |
| ----- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `400` | Invalid decision payload                                                            | `{ "message": "Invalid approval decision" }`                      |
| `401` | User is not authenticated                                                           | `{ "message": "Authentication required" }`                        |
| `403` | User is not the stakeholder currently authorised to approve the request             | `{ "message": "You are not authorised to approve this request" }` |
| `403` | The user is the employee being transferred — v1.2                                   | `{ "code": "SELF_APPROVAL_FORBIDDEN", "message": "You are not authorised to approve this request" }` |
| `403` | The user reports, directly or indirectly, to the employee being transferred — v1.2  | `{ "code": "CIRCULAR_APPROVAL_FORBIDDEN", "message": "You are not authorised to approve this request" }` |
| `404` | Transfer request does not exist                                                     | `{ "message": "Transfer request not found" }`                     |
| `409` | Request is not currently awaiting this user's approval or has already been actioned | `{ "message": "Request is not available for approval" }`          |

The two `403` codes added in v1.2 carry distinct codes so the refusal is diagnosable, while the
message stays identical to every other authorisation refusal and discloses nothing about the
request.

---

## transfer-approval-workflow.API03 — POST `/api/v1/internal-transfers/{requestId}/rejection`

Records rejection of the transfer request by the stakeholder currently responsible for it.

### Request Payload

```json
{
  "decision": "REJECT",
  "comment": "string"
}
```

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "decision": "REJECT",
  "rejectedBy": "MANAGER",
  "requestStatus": "REJECTED",
  "pendingWith": null
}
```

### Exceptions

| Code  | Condition                                                                       | Response Body                                                    |
| ----- | ------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `400` | Rejection comment is missing or invalid                                         | `{ "message": "Rejection comment is required" }`                 |
| `401` | User is not authenticated                                                       | `{ "message": "Authentication required" }`                       |
| `403` | User is not authorised to reject the request                                    | `{ "message": "You are not authorised to reject this request" }` |
| `404` | Transfer request does not exist                                                 | `{ "message": "Transfer request not found" }`                    |
| `409` | Request has already been actioned or is no longer pending with this stakeholder | `{ "message": "Request is not available for rejection" }`        |

---

## transfer-approval-workflow.API04 — GET `/api/v1/internal-transfers/pending-approvals`

Returns the transfer requests awaiting a decision from the signed-in user.

Documented in v1.2. The endpoint existed in the v1.1 implementation; the revision adds
`approvalRoute` to each entry and scopes the HR queue to the requests the user is the named approver
for (AC15).

### Request

No body. Authentication required.

### Success Response — `200 OK`

```json
{
  "requests": [
    {
      "requestId": "TRF-000001",
      "employeeName": "string",
      "approvalRoute": "MANAGER_TRANSFER",
      "proposedDepartment": "string",
      "proposedLocation": "string",
      "proposedRole": "string",
      "effectiveDate": "YYYY-MM-DD",
      "requestStatus": "PENDING_HR_APPROVAL",
      "pendingWith": "HR"
    }
  ]
}
```

The queue contains only requests for which the signed-in user is the named approver of the current
stage, and never the user's own transfer request (AC15). An empty queue is `200` with an empty list.

### Exceptions

| Code  | Condition | Response Body |
| ----- | --------- | ------------- |
| `401` | User is not authenticated | `{ "message": "Authentication required" }` |
| `403` | The portal identity maps to no employee record | `{ "message": "You are not authorised to review this request" }` |
| `500` | Queue cannot be retrieved | Safe generic server error |

---

# Acceptance Criteria

## transfer-approval-workflow.AC1 — Manager receives submitted request

**Given** an employee internal transfer request has been successfully submitted,
**When** the approval workflow begins,
**Then** the request shall enter `PENDING_MANAGER_APPROVAL` status
**And** the pending stakeholder shall be the appropriate Manager.

---

## transfer-approval-workflow.AC2 — Manager can review transfer information

**Given** a transfer request is pending Manager approval,
**When** the authorised Manager opens the request,
**Then** the Manager shall be able to view the employee's relevant current organisational information
**And** the proposed department/business unit
**And** proposed location
**And** proposed role/job position
**And** effective date
**And** the employee-provided reason when one was supplied.

---

## transfer-approval-workflow.AC3 — Manager approval routes request to HR

**Given** a transfer request is in `PENDING_MANAGER_APPROVAL` status,
**When** the authorised Manager approves the request,
**Then** the Manager's decision shall be recorded
**And** the request status shall change to `PENDING_HR_APPROVAL`
**And** the pending stakeholder shall change to HR
**And** the request shall not yet begin downstream transfer processing.

---

## transfer-approval-workflow.AC4 — Manager can reject the request

**Given** a transfer request is in `PENDING_MANAGER_APPROVAL` status,
**When** the authorised Manager rejects the request and provides the required rejection comment,
**Then** the rejection decision shall be recorded
**And** the request status shall change to `REJECTED`
**And** no further approval shall be pending
**And** the request shall not proceed to HR validation or downstream transfer processing.

---

## transfer-approval-workflow.AC5 — HR can review Manager-approved request

**Given** the Manager has approved the transfer request
**And** the request is in `PENDING_HR_APPROVAL` status,
**When** the authorised HR stakeholder opens the request,
**Then** HR shall be able to view the transfer request information required to validate the employee's eligibility
**And** shall be able to see that Manager approval has been completed.

---

## transfer-approval-workflow.AC6 — HR approval completes approval workflow

**Given** a transfer request is in `PENDING_HR_APPROVAL` status,
**When** the authorised HR stakeholder validates the request as eligible and approves it,
**Then** the HR approval shall be recorded
**And** the request status shall change to `APPROVED`
**And** no approval stakeholder shall remain pending
**And** the request shall become eligible for downstream transfer processing.

---

## transfer-approval-workflow.AC7 — HR can reject an ineligible request

**Given** a Manager-approved transfer request is pending HR validation,
**When** HR determines that the transfer is not eligible and rejects the request with a rejection comment,
**Then** the HR rejection shall be recorded
**And** the request status shall change to `REJECTED`
**And** no further stakeholder action shall remain pending
**And** downstream transfer processing shall not begin.

---

## transfer-approval-workflow.AC8 — Only the current approver can action a request

**Given** a transfer request is awaiting approval from a specific stakeholder,
**When** another unauthorised user attempts to approve or reject the request,
**Then** the system shall reject the action
**And** shall not change the request status
**And** shall not modify the existing approval state.

---

## transfer-approval-workflow.AC9 — Completed approval cannot be actioned again

**Given** a stakeholder has already approved or rejected a transfer request,
**When** another approval or rejection attempt is made for the same completed approval stage,
**Then** the system shall reject the duplicate action
**And** shall preserve the previously recorded decision
**And** shall not create duplicate approval activity.

---

## transfer-approval-workflow.AC10 — Approval decision is auditable

**Given** an authorised Manager or HR stakeholder approves or rejects a request,
**When** the decision is successfully recorded,
**Then** the system shall retain the decision
**And** the stakeholder responsible for the decision
**And** the date and time of the decision
**And** the decision comment where applicable
**And** the information shall be available for authorised audit and journey-tracking purposes.

---

## transfer-approval-workflow.AC11 — Approval route determines the stages — v1.2

**Given** a submitted transfer request
**When** the approval workflow begins
**Then** the request shall enter the first stage of the route recorded against it:

| Route | First stage | Second stage |
|---|---|---|
| `STANDARD` | `PENDING_MANAGER_APPROVAL` | `PENDING_HR_APPROVAL` |
| `MANAGER_TRANSFER` | `PENDING_HR_APPROVAL` | `PENDING_CRO_APPROVAL` |
| `HR_TRANSFER` | `PENDING_MANAGER_APPROVAL` | `PENDING_CRO_APPROVAL` |

**And** a transition that belongs to a different route shall be refused
**And** no route shall require more than two approval stages.

---

## transfer-approval-workflow.AC12 — Only the employee's own HR may action the HR stage — v1.2

**Given** a transfer request at the HR stage
**When** the acting user is the Assigned HR of the employee being transferred, or the HR Vice
President of that employee's department
**Then** the system shall permit the action and record which of the two acted.

**Given** the same request
**When** the acting user holds an HR role but is neither that employee's Assigned HR nor their
department's HR Vice President
**Then** the system shall refuse the action
**And** shall not change the request status or the approval history.

Narrows v1.1 Gate 1 decision 4 (BRD §17.2 CR-002).

---

## transfer-approval-workflow.AC13 — Self-approval and circular approval are refused — v1.2

**Given** a transfer request at any approval stage
**When** the acting user is the employee being transferred
**Then** the system shall refuse the action, whatever roles that user holds.

**Given** a transfer request at any approval stage
**When** the acting user reports, directly or indirectly, to the employee being transferred
**Then** the system shall refuse the action
**And** shall not change the request status or the approval history.

Where the refused user was the Assigned HR, the department's HR Vice President remains eligible
(AC12), so the request is not stalled.

---

## transfer-approval-workflow.AC14 — Only the organisation-level authority may action the escalated stage — v1.2

**Given** a transfer request at `PENDING_CRO_APPROVAL`
**When** the acting user holds the organisation-level authority role, is not the employee being
transferred, and does not report to them
**Then** the system shall permit the approval or rejection.

**Given** the same request
**When** the acting user is a Manager, an HR user or an HR Vice President
**Then** the system shall refuse the action
**And** shall not change the request status or the approval history.

---

## transfer-approval-workflow.AC15 — Pending queues are scoped to the named approver — v1.2

**Given** a user with pending approvals
**When** they retrieve their pending-approval queue
**Then** it shall contain only requests for which they are the named approver of the current stage:

- a Manager sees requests at the manager stage where they are the recorded Reporting Manager;
- an HR user or HR Vice President sees requests at the HR stage where they are the recorded Assigned
  HR or department HR Vice President;
- an organisation-level authority sees requests at the escalated stage;

**And** it shall never contain their own transfer request
**And** an HR user shall not see requests awaiting HR action for employees who are not mapped to
them.

---

## transfer-approval-workflow.AC16 — Approval history is available to authorised approvers — v1.2

**Given** a transfer request at an approval stage the viewer is the named approver of
**When** they open it
**Then** they shall receive the recorded history of the request: each stage, the action taken, the
role that acted, the actor where one is recorded, the status transition, the comment where one was
supplied, and the time of the action
**And** the history shall not be available through the employee-facing journey (Gate 1 decision 13)
**And** the history shall be append-only: a later decision shall never overwrite an earlier one.

### Scope boundary — the approval view is stage-scoped

API01 is the *approver's* view, and it is available only while the request is at a stage the viewer
is the named approver of. Once the route completes — or the request is rejected — no stage remains to
review and API01 returns `409`. This is v1.1 behaviour, unchanged by v1.2.

The history is therefore **retained** for every request, as AC10 requires, and **readable through
API01** only while an approval stage is open.

Retrieval of the history for a concluded request — an audit read rather than an approval read — is a
capability this specification does not define, and no endpoint provides it. It is recorded as open
decision OD-006 rather than invented here, because it needs its own authorisation rule: the
stakeholders who may audit a concluded decision are not necessarily the ones who were entitled to
make it.

---

# Unit Test Cases — Spec-Derived

| Test ID                           | Maps to AC | Scenario                                          | Expected                                                               |
| --------------------------------- | ---------- | ------------------------------------------------- | ---------------------------------------------------------------------- |
| `transfer-approval-workflow.UT01` | AC1        | Submitted transfer enters approval workflow       | Status becomes `PENDING_MANAGER_APPROVAL` and Manager is pending       |
| `transfer-approval-workflow.UT02` | AC2        | Manager opens assigned request                    | Current and proposed transfer information is returned                  |
| `transfer-approval-workflow.UT03` | AC3        | Manager approves request                          | Decision recorded and status becomes `PENDING_HR_APPROVAL`             |
| `transfer-approval-workflow.UT04` | AC4        | Manager rejects with comment                      | Request becomes `REJECTED` and processing stops                        |
| `transfer-approval-workflow.UT05` | AC4        | Manager rejects without required comment          | Request is rejected by validation and approval state remains unchanged |
| `transfer-approval-workflow.UT06` | AC5        | HR opens Manager-approved request                 | Transfer information and completed Manager approval are available      |
| `transfer-approval-workflow.UT07` | AC6        | HR approves eligible request                      | Request becomes `APPROVED`                                             |
| `transfer-approval-workflow.UT08` | AC7        | HR rejects request                                | Request becomes `REJECTED` and downstream processing does not begin    |
| `transfer-approval-workflow.UT09` | AC8        | Unauthorised user attempts approval               | `403` returned and request remains unchanged                           |
| `transfer-approval-workflow.UT10` | AC9        | Manager submits duplicate approval                | `409` returned and original decision remains unchanged                 |
| `transfer-approval-workflow.UT11` | AC9        | HR attempts action after request already rejected | `409` returned and request remains rejected                            |
| `transfer-approval-workflow.UT12` | AC10       | Approval is completed                             | Approver, decision and timestamp are retained                          |
| `transfer-approval-workflow.UT13` | AC10       | Rejection is completed                            | Rejector, decision, timestamp and comment are retained                 |
| `transfer-approval-workflow.UT14` | AC8        | Manager attempts to perform HR approval           | Action is rejected and HR approval remains pending                     |
| `transfer-approval-workflow.UT15` | AC11       | Route classified from the subject employee's roles | `EMPLOYEE` → `STANDARD`; `MANAGER` → `MANAGER_TRANSFER`; `HR` or `HRVP` → `HR_TRANSFER`; HR and MANAGER together → `HR_TRANSFER` |
| `transfer-approval-workflow.UT16` | AC11       | Manager transfer route stages                     | Entry `PENDING_HR_APPROVAL`; approval leads to `PENDING_CRO_APPROVAL`, then `APPROVED` |
| `transfer-approval-workflow.UT17` | AC11       | HR transfer route stages                          | Entry `PENDING_MANAGER_APPROVAL`; approval leads to `PENDING_CRO_APPROVAL`, then `APPROVED` |
| `transfer-approval-workflow.UT18` | AC12       | HR user who is neither the Assigned HR nor the department HRVP | `403`; state and history unchanged |
| `transfer-approval-workflow.UT19` | AC12       | Department HR Vice President acts at the HR stage | Approval recorded with `HRVP` as the acting role |
| `transfer-approval-workflow.UT20` | AC13       | Approver reports to the employee being transferred | `403 CIRCULAR_APPROVAL_FORBIDDEN`; nothing recorded |
| `transfer-approval-workflow.UT21` | AC11, AC14 | Manager transfer walked through HR then the authority | `PENDING_CRO_APPROVAL`, then `APPROVED` |
| `transfer-approval-workflow.UT22` | AC11, AC14 | HR transfer walked through the reporting manager  | `PENDING_CRO_APPROVAL` with `CRO` pending |
| `transfer-approval-workflow.UT23` | AC14       | Manager, HR or HRVP attempts the escalated stage  | `403`; nothing recorded |
| `transfer-approval-workflow.UT24` | AC10, AC16 | Organisation-level decision recorded              | Stage `CRO_APPROVAL`, actor role `CRO`, transition and comment retained |
| `transfer-approval-workflow.UT25` | AC16       | Authorised approver opens a request               | The approval history is returned |
| `transfer-approval-workflow.UT26` | AC15       | Each approver retrieves their pending queue       | Only requests they are the named approver for; never their own |

---

# Business Rules

1. A submitted transfer request enters the first stage of the approval route recorded against it. On
   the standard employee route that is Manager review, followed by HR validation.
2. Each stage of a route occurs only after the preceding stage of that route has been approved.
3. Rejection at any stage terminates the approval workflow.
4. Only the stakeholder currently responsible for an approval stage may perform that approval action.
5. An approval stage can reach a final decision only once.
6. A rejected request must not proceed to downstream processing.
7. A request becomes eligible for downstream processing only after every stage of its route has successfully completed.
8. Rejection requires a comment so that the reason for stopping the journey is traceable.
9. Approval and rejection decisions must be auditable.
10. **v1.2** — The approval route is determined by the organisational roles of the employee being
    transferred and is fixed at submission. No route has more than two approval stages.
11. **v1.2** — The HR stage may be actioned only by the Assigned HR of the employee being
    transferred, or by the HR Vice President of that employee's department.
12. **v1.2** — The escalated stage may be actioned only by an organisation-level authority.
13. **v1.2** — An employee never approves their own transfer request, whatever roles they hold.
14. **v1.2** — A stakeholder who reports, directly or indirectly, to the employee being transferred
    must not approve that employee's transfer.
15. **v1.2** — A pending-approval queue contains only the requests the user is the named approver
    for, and never their own request.

Rules 1 to 3 restate v1.1 rules 1 to 4 in route-neutral terms. The standard employee route is
unchanged; the restatement is what makes the rules true of the escalated routes as well
(BRD §17.2 CR-003, CR-004).

---

# Assumptions

The assessment itself does not fully define the approval hierarchy. For the purpose of this specification, the following assumptions are being made and should be confirmed during Gate 1:

1. The approval sequence is **Manager → HR**.
2. Manager refers to the appropriate manager associated with the employee/request.
3. HR is responsible for the business eligibility validation described in the assessment.
4. A rejection is final for the submitted request; editing and resubmitting a rejected request is not included in this feature.
5. A rejection comment is mandatory.
6. Approval comments are optional.
7. HR approval represents completion of the approval portion of the journey.
8. Downstream Payroll, IT, Facilities and organisational updates start only after final approval.

---

# Gate 1 Decisions

Approved for implementation on 2026-09-16.

1. **Required Manager.** The employee's *current* manager, resolved from the manager relationship captured on the transfer request at submission time. Derived from BRD §6.2 and AS-006. The employee can never influence approver selection.
2. **One Manager approval is sufficient.** BRD BR-010 describes a single manager confirmation step.
3. **Destination-manager approval is not required.** No BRD requirement exists; organisation-structure administration is out of scope.
4. **HR responsibility.** Any portal user holding the `HR` organisational access role may perform HR validation. BRD §6.8 defines HR as a role, not a named individual.
5. **HR eligibility rules.** HR validates that the employee remains `Employment Status = ACTIVE`. AS-007 states the employee is eligible in the assessed journey; no further automated eligibility rule is introduced.
6. **Delegation.** Not supported. BRD §15 excludes exceptional/manual escalation processes.
7. **Approver unavailable.** No reassignment or timeout behaviour. Follows decision 6.
8. **Approval SLA.** None. Constitution §17 forbids fabricating SLA values.
9. **Reminders / escalations.** Not implemented, per BRD §15.
10. **Withdrawal while pending.** Not supported. BRD §15 excludes the cancellation/withdrawal journey.
11. **Rejected request resubmission.** A rejected request is terminal and cannot be edited or reopened. Because `REJECTED` is terminal it no longer blocks a new request, so the employee may submit a fresh Internal Transfer Request.
12. **Approval comments.** Optional on approval, mandatory on rejection, so the reason for stopping the journey stays traceable (spec Business Rule 9).
13. **Comment visibility.** Approval and rejection comments are visible to Manager, HR and audit consumers only. They are not exposed through the employee-facing status journey, per the constitution's data-minimisation rule.
14. **Additional approval levels.** None. No transfer type requires extra approvals.

    > **Superseded for the escalated routes on 2026-09-18 (v1.2).** BRD R2 BR-033 requires an
    > organisation-level approval for Manager and HR transfers. The intent of this decision — do not
    > pile on approval levels — is preserved: every route still has exactly two approval stages, so
    > the escalation replaces a standard stage rather than adding one. The standard employee route is
    > unchanged. See BRD §17.2 CR-001 and decisions 15 to 21 below.

Added 2026-09-18 for v1.2. Decisions 15 to 18 are **proposed design decisions** (BRD §17.3), because
the assessment does not name the organisation-level approver.

15. **Organisation-level authority.** Role code `CRO`, labelled "Chief Resourcing Officer"
    (PDD-001). The code is what the workflow depends on; the label may be renamed by the business
    without a schema or code change.
16. **Manager transfer route.** Assigned HR, then organisation-level authority (PDD-002). Manager
    confirmation is replaced by the escalation. HR eligibility validation is kept because BR-011
    requires it and R2 does not revoke it.
17. **HR transfer route.** Reporting Manager, then organisation-level authority (PDD-003), exactly
    as R2 states. The HR-validation stage is dropped because the subject is the HR user.
18. **Route precedence.** An employee holding both HR and Manager roles is routed as an HR transfer:
    the more sensitive of the two (PDD-004).
19. **HR approver scope.** The Assigned HR snapshotted on the request, or the HR Vice President of
    the request's department. This narrows decision 4 above (BRD §17.2 CR-002). The premise of
    decision 4 still holds — HR is a role, not a named individual — but the role is now scoped by the
    department and location mapping rather than being organisation-wide.
20. **Approvers are read from the request snapshot, never resolved live.** The department HR mapping
    is mutable by design; re-mapping it must not move an in-flight request to a different approver,
    and the approval history must keep explaining why a particular person was asked
    (`employee-transfer-request` BR10).
21. **Circular approval.** A stakeholder who reports, directly or indirectly, to the employee being
    transferred is refused (PDD-006). For the HR stage the department's HR Vice President remains
    eligible, so the request is not stalled.
22. **Approval history is exposed to authorised approvers, while a stage is open.** v1.1 required the
    history to be retained (AC10) without stating who could read it. v1.2 returns it on API01, to the
    named approver of the current stage. Decision 13 is unchanged: it is not exposed through the
    employee-facing journey. Reading the history of a **concluded** request is an audit capability
    that no endpoint provides and that this specification does not define — see open decision OD-006.
    The history is retained regardless; only its retrieval path is undefined.
23. **The organisation-level authority's own transfer.** Out of scope for this revision (PDD-011,
    open decision OD-004). A `CRO`-only account holds no `transfer.request` permission.
24. **Approval SLA for the escalated stage.** None. Decision 8 applies unchanged: constitution §17
    forbids fabricating SLA values (open decision OD-003).

### Rejection scope reconciliation

BRD §15 lists the rejection journeys as out of scope for the *positive-path narrative* of the assessment, while this specification defines rejection fully (AC4, AC7, API03, UT04/UT05/UT08/UT11/UT13). Gate 1 resolves this in favour of the specification: rejection is implemented as specified, because the workflow cannot safely offer an approve action without a defined counterpart, and explicit failure paths are a constitution §9 requirement. The positive journey remains the primary demonstrated path.

### Workflow entry

A successfully submitted request is routed by the system from `SUBMITTED` to `PENDING_MANAGER_APPROVAL` immediately after creation commits, recorded as a `ROUTE` action with a `SYSTEM` actor. Routing is idempotent: it only ever applies to a request still in `SUBMITTED`.

### API path

Endpoints are served under the normalised `/api/v1/internal-transfers` base path agreed in `employee-transfer-request.spec.md`, addressed by the request reference (`TRF-000001`). API identifiers are unchanged.

---

# Technical Decisions Deferred to Plan

The following shall **not** be decided by this specification:

- Approval/workflow database tables.
- Approval-history table structure.
- Transfer-request state representation in the database.
- Database relationships and foreign keys.
- Indexing strategy.
- Transaction boundaries.
- Optimistic/pessimistic locking strategy for concurrent approval actions.
- Workflow engine versus application-service implementation.
- Role/permission implementation mechanism.
- Notification mechanism.
- Retry strategy.
- Event/message architecture.
- Downstream orchestration implementation.
- Exact audit persistence implementation.

These belong in `transfer-approval-workflow.plan.md` and, where the decisions affect the wider system design, `.ai-context/architecture.md`.

---

# Explicitly Out of Scope

- Employee master-data import.
- Creating the internal transfer request.
- Editing a submitted transfer request.
- Employee withdrawal/cancellation unless confirmed as a business requirement.
- Payroll updates.
- IT access provisioning/de-provisioning.
- Facilities arrangements.
- Updating the employee's final organisational assignment.
- Detailed downstream orchestration.
- Final transfer completion notification.
- Reminder/escalation workflow unless subsequently confirmed.
- Designing database tables or ERD.
- Selecting the technical workflow implementation.

---

# Non-Functional Constraints

## Security

- Only authenticated users may access approval functionality.
- Approval and rejection operations require appropriate authorisation.
- A user must not gain approval capability merely by knowing a transfer request identifier.
- Approval actions must be validated server-side.
- Sensitive employee information must not be unnecessarily exposed to approvers.
- Secrets and PII must not be written into application logs, specifications, prompts or prompt history.
- Approval/audit information must only be available to authorised users.

## Integrity

- An approval stage must not be completed more than once.
- Concurrent or repeated actions must not result in contradictory decisions.
- Failed approval operations must not partially change the workflow state.
- A rejected request must never accidentally enter downstream processing.

## Auditability

The system must maintain sufficient information to establish:

- Which stakeholder performed the action.
- Which request was actioned.
- Whether the action was approval or rejection.
- When the action occurred.
- The associated comment where applicable.

## Traceability

All implementation work for this feature must trace back through:

`BRD → transfer-approval-workflow → AC → Test Case → Plan → Task → Implementation → Gate 2`

| Business requirement | Acceptance criteria | Tests |
|---|---|---|
| BR-010 Manager confirmation (standard route) | AC1, AC2, AC3, AC4 | UT01–UT05 |
| BR-011 HR validation | AC5, AC6, AC7 | UT06–UT08 |
| BR-019 Role-based access | AC8, AC12, AC14 | UT09, UT14, UT18, UT23 |
| BR-033 Role-dependent approval routes (R2) | AC11, AC12, AC14 | UT15–UT19, UT21–UT23 |
| BR-034 Employee information access (R2) | AC2, AC15, AC16 | UT02, UT25, UT26 |
| BUS-RULE-009 Manager before HR on the standard route | AC1, AC3 | UT01, UT03 |
| BUS-RULE-010 Route completes before fulfilment | AC6, AC11 | UT07, UT16, UT17, UT21 |
| BUS-RULE-021 HR approver is the employee's own HR (R2) | AC12 | UT18, UT19 |
| BUS-RULE-031 Route fixed at submission (R2) | AC11 | UT15–UT17 |
| BUS-RULE-032 No circular approval (R2) | AC13 | UT20 |
| Auditability | AC9, AC10, AC16 | UT10–UT13, UT24, UT25 |

---

# Gate 1 Questions

Before this specification can move from **Draft** to **Approved**, reviewers should specifically confirm:

1. Is `Manager → HR` the correct approval sequence?
2. Which Manager is the actual approver?
3. Is destination-manager approval required?
4. What eligibility rules does HR apply?
5. Is rejection final?
6. Is rejection comment mandatory?
7. Are delegation, reminder and escalation behaviours required?
8. Can an employee withdraw a pending request?
9. Are additional approval levels required under particular transfer conditions?
10. Does the proposed API behaviour match the portal's existing API conventions?

Questions 1 to 10 were answered by the Gate 1 decisions above and the specification was approved as
v1.1 on 2026-09-16.

## Gate 1 Questions — v1.2

BRD R2 reopened question 9 and added others. Reviewers should confirm:

11. Is the Manager transfer route — Assigned HR, then organisation-level authority — correct, or
    should manager confirmation by a higher-level manager be retained as well? (PDD-002)
12. Is `CRO` the right organisation-level authority, and is "Chief Resourcing Officer" the right
    label? (PDD-001)
13. Is narrowing the HR approver to the employee's Assigned HR or department HRVP correct, given
    that it changes v1.1 Gate 1 decision 4? (CR-002)
14. Should the HR Vice President be the standing fallback approver for the HR stage? (PDD-005)
15. Must a second organisation-level authority holder exist so that the topmost HR user's own
    transfer is not approved by one person at both stages? (OD-001)
16. Who approves the organisation-level authority's own transfer? (OD-004)
17. Is an SLA, reminder or escalation required for the organisation-level approval stage? (OD-003)

Questions 11 to 14 are implemented as proposals so the journey is demonstrable, and are labelled as
proposals wherever they appear. Questions 15 to 17 are **not** implemented and remain open.

---

# Revision v1.3 — Decision Outcome Reporting (Draft)

**Status:** Draft v1.3 — **implemented ahead of Gate 1**, retro-documented on 2026-12-06. It needs a named
peer reviewer who is not the author before it can be *Approved* (blueprint §12). Nothing in v1.2 changes.

**Why it exists.** The approval screen's outcome banner was changed in commits `efbed0e` and `293c562`
without a specification: it now carries a tone, and the final approver's result (`pendingWith: null`)
no longer renders as "pending with null". Both are user-observable behaviour, so they belong in the
spec, not only in a code comment.

## transfer-approval-workflow.AC17 — The decision outcome is reported accurately — v1.3

**Given** an approver records a decision on the approval screen
**When** an approval succeeds and a later stage is now pending
**Then** the screen shall report the request reference and the stakeholder it is now pending with
**And** the report shall be presented as a success.

**Given** the approval completes the route, so API02 returns `pendingWith: null`
**When** the screen reports the outcome
**Then** it shall state that the request is fully approved and that no further approval is needed
**And** the text `null` shall never be shown.

**Given** an approver rejects a request
**When** the rejection succeeds
**Then** the screen shall report the rejection as an alert, not as a success.

**Given** the decision is refused (`401`, `403`), conflicts with the request's state (`409`), or fails
**When** the screen reports it
**Then** the message shall be controlled and presented as an alert
**And** on `409` the opened request shall be closed and the pending queue refreshed.

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `transfer-approval-workflow.UT27` | AC17 | Final approver's decision returns `pendingWith: null` | Banner says the request is fully approved; does not contain `null` |
| `transfer-approval-workflow.UT28` | AC17 | Approval to a later stage, then a rejection, then a `409` | Approval banner is a success; rejection and `409` banners are alerts; `409` refreshes the queue |

**Test coverage today:** `UT27` is covered by *reports the completed chain when the last approver leaves
nobody pending* in `ApprovalPage.test.tsx`. `UT28` is **not yet covered** — the existing tests assert the
banner text but not its tone. Recorded as a gap, not a pass.
