# Spec: Transfer Approval Workflow

## Spec ID

`transfer-approval-workflow`

## Status

Approved v1.1 — Gate 1 decisions resolved 2026-09-16

## Linked BRD

`.ai-context/BRD.md` — Employee Internal Transfer Digital Journey

## Intent

Provide a controlled approval workflow for a submitted employee internal transfer request so that the appropriate business stakeholders can review the proposed transfer, approve or reject it, and provide the decision required before downstream transfer activities begin.

This specification starts **after an internal transfer request has been successfully submitted**. It does not define how the employee data is imported or how the transfer request itself is created; those responsibilities belong to the related specifications.

## Context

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

HR reviews a manager-approved transfer request, validates the employee's eligibility for the proposed transfer, and records an approval or rejection decision.

### Employee

The employee is the subject of the transfer request and can observe the resulting request status through the transfer journey.

The employee does **not** approve their own transfer request.

---

## Business Workflow

The approval sequence for this assessment will be:

`Transfer Request Submitted → Manager Review → HR Validation → Approved for Downstream Processing`

Rejection can occur during either approval stage:

`Manager Review → Rejected`

or

`HR Validation → Rejected`

A rejected request does not proceed to downstream transfer processing.

---

# API Contract

> The assessment requires API contracts to be defined in the feature specification. Exact service structure, persistence design and implementation technology remain Technical Plan decisions.

## transfer-approval-workflow.API01 — GET `/api/internal-transfer/requests/{requestId}/approval`

Returns the approval information required by an authorised approver.

### Path Parameters

| Field       | Type   | Required | Description                                 |
| ----------- | ------ | -------: | ------------------------------------------- |
| `requestId` | string |      Yes | Identifier of the internal transfer request |

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "employee": {
    "employeeId": "string",
    "name": "string",
    "currentDepartment": "string",
    "currentLocation": "string",
    "currentRole": "string"
  },
  "proposedTransfer": {
    "department": "string",
    "location": "string",
    "role": "string",
    "effectiveDate": "YYYY-MM-DD",
    "reason": "string|null"
  },
  "requestStatus": "PENDING_MANAGER_APPROVAL",
  "pendingWith": "MANAGER"
}
```

### Exceptions

| Code  | Condition                                    | Response Body                                                    |
| ----- | -------------------------------------------- | ---------------------------------------------------------------- |
| `401` | User is not authenticated                    | `{ "message": "Authentication required" }`                       |
| `403` | User is not authorised to review the request | `{ "message": "You are not authorised to review this request" }` |
| `404` | Transfer request does not exist              | `{ "message": "Transfer request not found" }`                    |

---

## transfer-approval-workflow.API02 — POST `/api/internal-transfer/requests/{requestId}/approval`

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

Example after final HR approval:

```json
{
  "requestId": "string",
  "decision": "APPROVE",
  "completedBy": "HR",
  "requestStatus": "APPROVED",
  "pendingWith": null
}
```

### Exceptions

| Code  | Condition                                                                           | Response Body                                                     |
| ----- | ----------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `400` | Invalid decision payload                                                            | `{ "message": "Invalid approval decision" }`                      |
| `401` | User is not authenticated                                                           | `{ "message": "Authentication required" }`                        |
| `403` | User is not the stakeholder currently authorised to approve the request             | `{ "message": "You are not authorised to approve this request" }` |
| `404` | Transfer request does not exist                                                     | `{ "message": "Transfer request not found" }`                     |
| `409` | Request is not currently awaiting this user's approval or has already been actioned | `{ "message": "Request is not available for approval" }`          |

---

## transfer-approval-workflow.API03 — POST `/api/internal-transfer/requests/{requestId}/rejection`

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

---

# Business Rules

1. A submitted transfer request requires Manager review before HR validation.
2. HR validation occurs only after Manager approval.
3. Manager rejection terminates the approval workflow.
4. HR rejection terminates the approval workflow.
5. Only the stakeholder currently responsible for an approval stage may perform that approval action.
6. An approval stage can reach a final decision only once.
7. A rejected request must not proceed to downstream processing.
8. A request becomes eligible for downstream processing only after all required approval stages have successfully completed.
9. Rejection requires a comment so that the reason for stopping the journey is traceable.
10. Approval and rejection decisions must be auditable.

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

Until these business decisions are confirmed, this specification should remain:

**Status: Draft v1.0**
