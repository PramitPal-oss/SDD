# Spec: Transfer Completion Notification

## Spec ID

`transfer-completion-notification`

## Status

Approved v1.1 — Gate 1 decisions resolved 2026-09-16

## Linked BRD

`.ai-context/BRD.md` — Employee Internal Transfer Digital Journey

## Intent

Notify the employee when their approved Internal Transfer Request has successfully completed all required downstream activities, and provide a clear confirmation of the completed transfer through the One-Point Employee Portal. Completion confirmation shall only occur after all activities required for that specific transfer have successfully completed, preventing the employee from receiving a false or premature completion message.

## Context

- Builds on: `.ai-context/specs/employee-transfer-request.spec.md`
- Builds on: `.ai-context/specs/transfer-approval-workflow.spec.md`
- Builds on: `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- Related: `.ai-context/specs/transfer-status-tracking.spec.md`
- Related: `.ai-context/specs/employee-data-import.spec.md`
- Architecture reference: `.ai-context/architecture.md`
- Business context: The Employee Internal Transfer journey concludes with the employee receiving confirmation.
- This specification defines the business behaviour for transfer-completion confirmation.
- Notification channels and technical delivery mechanisms are deferred to the Technical Plan.

---

# Actor

## Employee

The employee who is the subject of the Internal Transfer Request.

The employee shall receive confirmation when the transfer journey has successfully completed.

---

# Completion Condition

A transfer is considered complete only when:

1. All required approvals have completed successfully.
2. The required organisational update has completed successfully.
3. Every applicable downstream activity has completed successfully.
4. Activities that do not apply to the transfer have been identified as `NOT_REQUIRED`.
5. No required downstream activity remains:
   - `NOT_STARTED`
   - `PENDING`
   - `IN_PROGRESS`
   - `FAILED`

Logical flow:

`Approvals Complete`

→ `Downstream Processing`

→ `All Required Activities Complete`

→ **`Transfer Completed`**

→ **`Employee Confirmation`**

A notification must not itself determine that a transfer is complete.

It reacts to a valid completion state established by the transfer journey.

---

# Confirmation Information

The completion confirmation shall provide enough information for the employee to understand which transfer has completed.

For Draft v1.0, the confirmation may include:

- Transfer request identifier.
- Completion status.
- New department/business unit.
- New location.
- New role/job position.
- Effective date.

The exact employee-facing wording and additional information remain product/UI decisions.

---

# API Contract

## transfer-completion-notification.API01 — GET `/api/internal-transfer/requests/{requestId}/confirmation`

Returns completion confirmation information for an authorised employee.

### Path Parameters

| Field | Type | Required | Description |
|---|---|---:|---|
| `requestId` | string | Yes | Internal Transfer Request identifier |

### Success Response — `200 OK`

```json
{
  "requestId": "string",
  "status": "COMPLETED",
  "transfer": {
    "department": "string",
    "location": "string",
    "role": "string",
    "effectiveDate": "YYYY-MM-DD"
  },
  "completedAt": "ISO-8601 timestamp"
}
```

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `401` | User is not authenticated | `{ "message": "Authentication required" }` |
| `403` | User is not authorised to view this transfer confirmation | `{ "message": "You are not authorised to view this transfer confirmation" }` |
| `404` | Transfer request does not exist | `{ "message": "Transfer request not found" }` |
| `409` | Transfer has not yet completed | `{ "message": "Transfer is not yet completed" }` |

---

## transfer-completion-notification.API02 — POST `/api/internal-transfer/requests/{requestId}/notifications/completion`

Initiates the employee completion-notification operation after the transfer has reached a valid completed state.

This contract represents the required behaviour only. Whether implementation ultimately uses this API, an internal event, or another mechanism is a Technical Plan decision.

### Success Response — `202 Accepted`

```json
{
  "requestId": "string",
  "transferStatus": "COMPLETED",
  "notificationStatus": "PENDING"
}
```

### Exceptions

| Code | Condition | Response Body |
|---|---|---|
| `401` | Caller is not authenticated | `{ "message": "Authentication required" }` |
| `403` | Caller is not authorised to initiate completion notification | `{ "message": "Not authorised to initiate notification" }` |
| `404` | Transfer request does not exist | `{ "message": "Transfer request not found" }` |
| `409` | Transfer has not completed | `{ "message": "Transfer is not eligible for completion notification" }` |

---

# Acceptance Criteria

## transfer-completion-notification.AC1 — Completion is determined only after required activities finish

**Given** an approved Internal Transfer Request has entered downstream processing,  
**When** all activities required for that transfer have completed successfully  
**And** all non-applicable activities have been identified as `NOT_REQUIRED`,  
**Then** the transfer shall be eligible to move to `COMPLETED`.

---

## transfer-completion-notification.AC2 — Incomplete transfer does not trigger completion confirmation

**Given** an Internal Transfer Request has at least one required activity in `NOT_STARTED`, `PENDING`, `IN_PROGRESS`, or `FAILED`,  
**When** completion eligibility is evaluated,  
**Then** the transfer shall not be treated as completed  
**And** completion confirmation shall not be generated.

---

## transfer-completion-notification.AC3 — Completed transfer is reflected in the portal

**Given** an Internal Transfer Request has successfully completed all required activities,  
**When** the employee views the transfer journey in the One-Point Employee Portal,  
**Then** the request shall be displayed as `COMPLETED`.

---

## transfer-completion-notification.AC4 — Employee receives completion confirmation

**Given** an Internal Transfer Request reaches `COMPLETED`,  
**When** the completion state is successfully recorded,  
**Then** a completion confirmation shall be made available to the employee  
**And** the confirmation shall identify the completed Internal Transfer Request.

---

## transfer-completion-notification.AC5 — Confirmation contains approved transfer outcome

**Given** the employee views the completion confirmation for a completed transfer,  
**When** the confirmation information is displayed,  
**Then** the employee shall be able to identify the approved new department/business unit  
**And** new location  
**And** new role/job position  
**And** effective date.

---

## transfer-completion-notification.AC6 — Rejected transfer cannot receive completion confirmation

**Given** an Internal Transfer Request is `REJECTED`,  
**When** completion confirmation is requested or evaluated,  
**Then** the system shall not generate a successful transfer-completion confirmation  
**And** the request shall remain rejected.

---

## transfer-completion-notification.AC7 — Failed downstream processing cannot generate completion confirmation

**Given** one or more required downstream activities are `FAILED`,  
**When** completion eligibility is evaluated,  
**Then** completion confirmation shall not be generated  
**And** the transfer shall remain incomplete until the required failure is resolved.

---

## transfer-completion-notification.AC8 — Non-required activities do not block completion

**Given** a downstream activity does not apply to a particular transfer  
**And** that activity is represented as `NOT_REQUIRED`,  
**When** completion eligibility is evaluated,  
**Then** that activity shall not prevent the transfer from reaching `COMPLETED`.

---

## transfer-completion-notification.AC9 — Employee cannot view another employee's confirmation

**Given** an authenticated employee attempts to access completion confirmation belonging to another employee's transfer request,  
**When** the request is processed,  
**Then** access shall be denied  
**And** no transfer confirmation information shall be exposed.

---

## transfer-completion-notification.AC10 — Duplicate completion processing does not create contradictory results

**Given** completion has already been recorded for an Internal Transfer Request,  
**When** the completion operation is processed again,  
**Then** the transfer shall remain `COMPLETED`  
**And** duplicate processing shall not create contradictory transfer states  
**And** duplicate completion handling shall not corrupt the existing confirmation state.

---

## transfer-completion-notification.AC11 — Completion is auditable

**Given** an Internal Transfer Request reaches `COMPLETED`,  
**When** completion is successfully recorded,  
**Then** the system shall retain the transfer request identifier  
**And** the completion state  
**And** the date and time completion occurred  
**And** sufficient information to trace the completion to the underlying transfer journey.

---

# Unit Test Cases — Spec-Derived

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `transfer-completion-notification.UT01` | AC1 | All required activities successfully complete | Transfer becomes eligible for `COMPLETED` |
| `transfer-completion-notification.UT02` | AC2 | Organisational update remains pending | Completion is not generated |
| `transfer-completion-notification.UT03` | AC2 | IT activity remains in progress | Completion is not generated |
| `transfer-completion-notification.UT04` | AC3 | Completed employee opens transfer journey | Request is displayed as `COMPLETED` |
| `transfer-completion-notification.UT05` | AC4 | Transfer reaches completed state | Completion confirmation becomes available |
| `transfer-completion-notification.UT06` | AC5 | Employee views completed transfer confirmation | Approved department, location, role and effective date are returned |
| `transfer-completion-notification.UT07` | AC6 | Rejected transfer requests completion confirmation | Confirmation is not generated |
| `transfer-completion-notification.UT08` | AC7 | Required Payroll activity has failed | Completion is not generated |
| `transfer-completion-notification.UT09` | AC8 | Facilities is `NOT_REQUIRED` and all required activities complete | Transfer can become `COMPLETED` |
| `transfer-completion-notification.UT10` | AC9 | Employee accesses another employee's confirmation | Access is denied |
| `transfer-completion-notification.UT11` | AC10 | Completion operation is processed twice | Existing completion remains valid without contradictory state |
| `transfer-completion-notification.UT12` | AC11 | Transfer completion is recorded | Request ID and completion timestamp are retained |
| `transfer-completion-notification.UT13` | AC2 | Required activity is `NOT_STARTED` | Transfer remains incomplete |
| `transfer-completion-notification.UT14` | AC7 | One activity fails while others complete | Transfer remains incomplete and completed activity states remain unchanged |

---

# Business Rules

1. The employee receives confirmation only after successful completion of the transfer journey.
2. Approval alone does not mean that the transfer has completed.
3. Every required downstream activity must complete before final completion.
4. Activities identified as `NOT_REQUIRED` do not block completion.
5. A failed required activity prevents completion.
6. A rejected transfer cannot become completed.
7. The completed state must be visible through the employee's One-Point Employee Portal journey.
8. Completion confirmation must correspond to the approved transfer outcome.
9. Completion must be auditable.
10. The employee must not receive another employee's transfer confirmation.

---

# Assumptions

For Draft v1.0:

1. The portal provides at least an in-portal confirmation when the transfer completes.
2. The employee is the primary recipient of completion confirmation.
3. The approved department/business unit, location, role and effective date can be displayed in the confirmation.
4. Completion is based on required downstream activities rather than the effective date alone.
5. A transfer cannot be considered completed while a required activity has failed.
6. `NOT_REQUIRED` activities do not affect completion eligibility.
7. Notification delivery failure does not reverse a successfully completed employee transfer.
8. External notification channels such as email, SMS, or push notification are not assumed unless confirmed by the business.

---

# Gate 1 Decisions

Approved for implementation on 2026-09-16.

1. **Channel.** Portal only. BR-021 requires confirmation "through the One-Point Employee Portal", and no approved email/SMS/push integration exists to reuse. Introducing a external provider would require an ADR under constitution §16.
2. **Timing.** Confirmation becomes available immediately once the transfer reaches a valid `COMPLETED` state.
3. **Waiting for the effective date.** No. Completion is determined by required activities, not the calendar (consistent with `transfer-downstream-orchestration` Gate 1 decision 13).
4. **Confirmation content.** Exactly the API01 payload: request reference, completion status, new department/business unit, new location, new role/job position, effective date, completion timestamp.
5. **New manager.** Not shown. Not required by BR-021, and omitting it minimises exposed personal data.
6. **Help/contact information.** Not included. No approved support routing exists to reference.
7. **Employee acknowledgement.** Not required. BR-021 asks for confirmation, not an acknowledgement workflow.
8. **Manager / HR notification.** No. The employee is the only recipient named by BR-021 and the spec's Actor section.
9. **Destination manager notification.** No, per decision 8.
10. **Downstream-team notification.** No. Downstream teams act through their own activity records.
11. **External delivery failure.** Not applicable — with a portal-only channel there is no external delivery step that can fail independently of the completion state itself.
12. **Retries.** Not applicable, per decision 11.
13. **Notification SLA.** None (constitution §17).
14. **Confirmation visibility.** Indefinite, matching the transfer-history retention decision in `transfer-status-tracking.spec.md`.
15. **Rejection notification.** Out of scope. A rejected transfer is represented through the status journey as `REJECTED`.
16. **Intermediate status notifications.** Out of scope, per `transfer-status-tracking` Gate 1 decision 14.

### Completion record

Completion is recorded once per transfer in a notification record holding the request, event type, recipient employee, channel (`PORTAL`), status and timestamps. Recording is idempotent: reprocessing an already-completed transfer leaves the existing record and the `COMPLETED` state untouched, satisfying AC10.

### Authorisation

`API01` is employee-facing and requires ownership of the transfer request. `API02` initiates completion processing and is gated by the same `transfer.orchestrate` permission used by downstream orchestration, since it is a system/operational action rather than an employee one.

### API path

Endpoints are served under the normalised `/api/v1/internal-transfers` base path agreed in `employee-transfer-request.spec.md`.

---

# Technical Decisions Deferred to Plan

The following shall be determined in `transfer-completion-notification.plan.md`:

- Notification architecture.
- Event-driven versus direct invocation.
- Notification service integration.
- Email/SMS provider integration if required.
- Queue/topic design.
- Retry implementation.
- Delivery-state persistence.
- Idempotency mechanism.
- Duplicate-event handling.
- Database tables.
- Notification-history table.
- ERD and relationships.
- Indexing.
- Completion-state persistence.
- Transaction boundaries.
- Eventual-consistency handling.
- Notification templates.
- Observability.
- Failure/recovery mechanism.

Any finalized database, integration, or system-design decisions must subsequently be reflected in `.ai-context/architecture.md`.

---

# Explicitly Out of Scope

- Employee master-data import.
- Creating a transfer request.
- Manager approval/rejection.
- HR eligibility validation.
- Performing organisational updates.
- Performing Payroll updates.
- Performing IT access changes.
- Performing Facilities activities.
- Defining downstream orchestration implementation.
- Employee withdrawal/cancellation.
- Rejection notification unless separately confirmed.
- Intermediate progress notifications unless separately confirmed.
- Selecting an email/SMS/push provider.
- Database table/ERD design at specification stage.

---

# Non-Functional Constraints

## Security

- Completion confirmation requires authentication.
- Employee access must be authorised against the relevant transfer request.
- Completion information belonging to another employee must not be exposed.
- Notification content shall contain only information required for the employee's transfer confirmation.
- Secrets, credentials, tokens, and unnecessary PII must not appear in logs.
- External notification integrations, if introduced, must follow project security requirements.

## Reliability

- Completion must not depend on successful delivery of an optional external notification.
- Duplicate completion processing must not create contradictory journey states.
- Notification retries, if implemented, must not generate inconsistent completion state.
- A temporary notification-system failure must not cause a successfully completed transfer to revert to an incomplete state.

## Consistency

The following must never be represented simultaneously:

`Transfer = COMPLETED`

and

`Required Activity = PENDING / IN_PROGRESS / FAILED / NOT_STARTED`

A notification is a consequence of completion, not the source of truth for completion.

## Auditability

The system shall retain sufficient information to determine:

- Which transfer completed.
- When it completed.
- Which approved transfer outcome was confirmed.
- Whether completion confirmation processing occurred.

Detailed notification delivery auditing depends on the notification channel selected during planning.

---

# Traceability

`BRD → transfer-completion-notification → AC → Test Case → Plan → Task → Implementation → Gate 2`

Examples:

`transfer-completion-notification.AC2`
→ `UT02 / UT03 / UT13`

`transfer-completion-notification.AC7`
→ `UT08 / UT14`

`transfer-completion-notification.AC10`
→ `UT11`

---

# Gate 1 Questions

Before this specification moves to **Approved**, reviewers should confirm:

1. What exactly constitutes business completion of the transfer?
2. Is confirmation portal-only or must another notification channel be used?
3. Should notification occur at processing completion or on the effective date?
4. What transfer information should appear in the confirmation?
5. Who besides the employee should receive completion notification?
6. What happens if notification delivery fails?
7. Are retries required?
8. Is employee acknowledgement required?
9. Are rejection notifications part of this assessment?
10. Are intermediate status notifications required?
11. Does this completion definition align with `transfer-downstream-orchestration.spec.md`?
12. Does the final status align with `transfer-status-tracking.spec.md`?
13. Does the proposed API contract match existing One-Point Employee Portal conventions?

Until these decisions and assumptions are reviewed:

**Status: Draft v1.0**