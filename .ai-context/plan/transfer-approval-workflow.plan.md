# Plan: Transfer Approval Workflow

## Plan ID

`transfer-approval-workflow`

## Derived From

`.ai-context/specs/transfer-approval-workflow.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`
- `.ai-context/plans/employee-transfer-request.plan.md`

Related downstream features:

- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/specs/transfer-completion-notification.spec.md`

---

## 1. Technical Objective

Implement the approval workflow for a submitted Internal Transfer Request.

Once an employee submits a transfer request, the system will route the request through the approval stages defined by the approved specification.

The workflow will:

- identify the stakeholder responsible for the current approval stage;
- allow only that authorised stakeholder to act;
- support approval and rejection;
- record each approval/rejection action;
- transition the request to the correct next state;
- prevent duplicate or stale actions;
- preserve an auditable history of workflow decisions;
- expose sufficient workflow state for status tracking and downstream processing.

The approval workflow operates on the transfer request created by `employee-transfer-request`.

---

## 2. Architecture Approach

The approval workflow will be implemented within the existing backend application.

No separate workflow service or third-party workflow engine is introduced for the assessment implementation.

Logical flow:

```text
Employee submits Transfer Request
              |
              v
      Transfer Request
              |
              v
      Manager Approval
         /          \
    Approve         Reject
       |               |
       v               v
 HR Validation       Rejected
    /      \
Approve    Reject
   |          |
   v          v
Approved    Rejected
   |
   v
Ready for Downstream Processing
```

The exact approval stages and business rules remain governed by `transfer-approval-workflow.spec.md`.

The implementation will use explicit workflow states and controlled state transitions rather than allowing arbitrary status updates.

---

## 3. Components Affected

### Frontend

The portal will provide approval actions to authorised stakeholders.

Responsibilities:

- display requests pending action for the logged-in stakeholder;
- display transfer-request details required for a decision;
- display the current workflow state;
- provide Approve and Reject actions;
- collect rejection reason where required by the specification;
- prevent repeated action while a request is being processed;
- display controlled success/error responses;
- remove or refresh requests after a successful decision.

The frontend must not determine whether the user is authorised to approve solely from UI state.

Backend authorisation remains mandatory.

### Backend

Logical components:

```text
TransferApprovalController
          |
          v
TransferApprovalService
          |
          +--> TransferRequestRepository
          |
          +--> EmployeeRepository
          |
          +--> WorkflowActionRepository
          |
          +--> Authorization / Role Resolution
```

The service layer owns:

- current-state validation;
- actor validation;
- approval/rejection rules;
- state transition;
- workflow-history creation;
- transaction management.

### Database

PostgreSQL remains the system of record.

The existing transfer request stores the current overall workflow state.

A separate workflow-action/history entity records individual decisions.

---

## 4. Workflow State Model

The workflow must use explicit states rather than free-text status updates.

Conceptually:

```text
SUBMITTED
    |
    v
PENDING_MANAGER_APPROVAL
    |
    +------ Reject ------> REJECTED
    |
  Approve
    |
    v
PENDING_HR_VALIDATION
    |
    +------ Reject ------> REJECTED
    |
  Approve
    |
    v
APPROVED
```

`APPROVED` means the approval workflow has completed successfully.

It does **not necessarily mean that the employee's transfer has been operationally completed**.

Downstream Payroll, IT, Facilities and organisational updates are handled separately.

Therefore:

```text
APPROVED ≠ COMPLETED
```

This distinction prevents approval status from being confused with completion of the complete employee-transfer journey.

---

## 5. State Transition Rules

State transitions must be explicit.

Conceptual transition table:

| Current State            | Actor   | Action  | Next State               |
| ------------------------ | ------- | ------- | ------------------------ |
| SUBMITTED                | System  | Route   | PENDING_MANAGER_APPROVAL |
| PENDING_MANAGER_APPROVAL | Manager | Approve | PENDING_HR_VALIDATION    |
| PENDING_MANAGER_APPROVAL | Manager | Reject  | REJECTED                 |
| PENDING_HR_VALIDATION    | HR      | Approve | APPROVED                 |
| PENDING_HR_VALIDATION    | HR      | Reject  | REJECTED                 |

Only transitions explicitly permitted by the approved specification may occur.

For example:

```text
PENDING_MANAGER_APPROVAL
        ↓
     APPROVED
```

must not be allowed if HR validation is mandatory.

Similarly:

```text
REJECTED
   ↓
APPROVED
```

must not occur unless a future specification explicitly defines reopening/resubmission behaviour.

---

## 6. Approver Resolution

### Manager Approval

The responsible manager should be resolved from authoritative employee/organisation data rather than being supplied by the requesting employee.

Conceptually:

```text
Transfer Request
       ↓
Employee
       ↓
manager_employee_id
       ↓
Manager Portal Identity
```

The employee cannot select their own approver through the transfer-request payload unless the business specification explicitly introduces such behaviour.

### HR Approval / Validation

HR authorisation should use the existing portal role/permission model.

Conceptually:

```text
Authenticated User
       ↓
Employee / User
       ↓
Role / Permission
       ↓
HR Approval Permission
```

If the specification defines more granular HR assignment rules, those rules take precedence over a general HR role.

---

## 7. Data Model

The existing:

```text
employee_transfer_requests
```

stores the current workflow state.

Relevant fields include:

```text
employee_transfer_requests
--------------------------
id
request_number
employee_id
...
status
submitted_at
updated_at
```

A separate workflow history entity is proposed:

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

### Purpose

`employee_transfer_requests.status`

answers:

> What state is the transfer currently in?

`transfer_approval_actions`

answers:

> Who made which decision, at which stage, and when?

The history table must be append-oriented.

Historical approval actions should not be overwritten when the request progresses to another stage.

---

## 8. Relationships

```text
Employee
   1
   |
   *
TransferRequest
   1
   |
   *
TransferApprovalAction
   *
   |
   1
Employee/User (Actor)
```

A transfer request can therefore contain multiple workflow actions while maintaining one current state.

Example:

```text
TR-000123
|
+-- Manager Approved
|      acted_by: Manager A
|
+-- HR Approved
       acted_by: HR User B
```

---

## 9. Workflow Action Values

The implementation should use controlled values for workflow actions.

Conceptually:

```text
APPROVE
REJECT
```

Workflow stages may use controlled values such as:

```text
MANAGER_APPROVAL
HR_VALIDATION
```

Exact values should follow project naming conventions and the approved specification.

Free-text action/status values should not be accepted from clients.

---

## 10. Rejection Handling

When rejection is permitted, the system transitions the request to `REJECTED`.

The rejection action records:

- request;
- stage;
- actor;
- rejection reason where required;
- previous state;
- resulting state;
- timestamp.

Example:

```text
PENDING_MANAGER_APPROVAL
          |
        Reject
          |
          v
       REJECTED
```

or:

```text
PENDING_HR_VALIDATION
          |
        Reject
          |
          v
       REJECTED
```

Whether rejection reason is mandatory is controlled by the approved specification.

The plan must not invent that requirement if the spec does not establish it.

---

## 11. Approval Validation Strategy

Validation occurs in layers.

### Authentication Validation

Confirm that the caller is authenticated.

### Request Validation

Confirm:

- transfer request exists;
- request is in an actionable state;
- requested action is supported;
- required action data is present.

### Actor Validation

Confirm:

- manager action is performed by the manager authorised for that request;
- HR action is performed by an authorised HR user;
- employee who submitted the request cannot approve their own request unless explicitly permitted by the specification.

### State Validation

Confirm the requested action is valid for the current state.

Example:

If:

```text
status = PENDING_HR_VALIDATION
```

a manager attempting another manager approval must be rejected.

---

## 12. Authorization Strategy

Authorization is enforced by the backend.

Example:

```text
Approval Request
      ↓
Authentication
      ↓
Load Transfer Request
      ↓
Determine Required Actor/Role
      ↓
Compare with Authenticated Actor
      ↓
Allow / Reject
```

Hiding an Approve button in the frontend is not sufficient authorization.

An attacker manually calling the API must receive the same protection.

---

## 13. Transaction Strategy

Approval/rejection is a state-changing operation and must be atomic.

Conceptually:

```text
BEGIN

load transfer request
validate current status
validate actor
validate requested action

insert approval action
update transfer request status

COMMIT
```

If either the history insert or state update fails:

```text
ROLLBACK
```

This prevents situations such as:

```text
Approval history says "Approved"
but
Transfer request remains "Pending"
```

or the reverse.

---

## 14. Concurrent Approval Protection

Two requests may attempt to act on the same transfer simultaneously.

Example:

```text
Manager opens request
       |
       +----------------+
       |                |
Browser A            Browser B
Approve              Approve
```

The backend must prevent both requests from independently producing valid transitions.

The implementation should use an appropriate database concurrency mechanism, such as conditional state update or transactional row locking, consistent with the existing application architecture.

Conceptually:

```text
UPDATE employee_transfer_requests
SET status = <next_status>
WHERE id = ?
AND status = <expected_current_status>
```

If no row is updated because the status already changed, the second action is treated as stale/conflicting.

The exact persistence implementation is decided during implementation according to the existing data-access conventions.

---

## 15. Stale UI Handling

A stakeholder may keep an approval page open while another authorised actor changes the request.

When the stale page later attempts an action:

```text
UI thinks:
PENDING_HR_VALIDATION

Database now:
APPROVED
```

the backend rejects the stale transition rather than applying the action against outdated state.

The client then refreshes the latest request state.

---

## 16. API Integration

The approval workflow exposes/uses the API contracts defined in `transfer-approval-workflow.spec.md`.

Logical examples:

```text
GET /api/transfer-requests/pending
```

for authorised stakeholders to retrieve pending actions.

Action endpoints may conceptually be:

```text
POST /api/transfer-requests/{id}/approve
POST /api/transfer-requests/{id}/reject
```

or an equivalent action-oriented contract defined by the specification.

The Plan does not redefine:

- endpoint paths;
- payloads;
- HTTP status codes;
- response shapes;
- exception responses.

Implementation must follow the approved API contract.

---

## 17. Pending Action Query

The system must be able to determine which requests require action from the authenticated stakeholder.

Conceptually:

### Manager

```text
WHERE status = PENDING_MANAGER_APPROVAL
AND employee.manager_employee_id = authenticated_employee_id
```

### HR

```text
WHERE status = PENDING_HR_VALIDATION
```

combined with the appropriate HR permission/assignment rule.

The exact filtering logic follows the approved specification and organisation model.

---

## 18. Indexing Strategy

Candidate indexes supporting workflow operations:

```text
INDEX employee_transfer_requests(status)
INDEX employee_transfer_requests(employee_id)
INDEX transfer_approval_actions(transfer_request_id)
INDEX transfer_approval_actions(acted_by)
INDEX transfer_approval_actions(acted_at)
```

Depending on query patterns, a composite index may support pending-action queries.

Indexes should be confirmed against actual persistence/query patterns rather than added without evidence.

---

## 19. Failure Handling

### Transfer Request Not Found

Result:

- controlled not-found response;
- no workflow action created.

### Unauthorized Actor

Examples:

- unrelated manager attempts approval;
- employee attempts self-approval;
- non-HR user attempts HR action.

Result:

- action denied;
- state unchanged.

### Invalid State Transition

Example:

```text
Current: PENDING_MANAGER_APPROVAL
Attempt: HR Approve
```

Result:

- controlled workflow/state conflict;
- no action persisted.

### Already Processed Request

If another request has already transitioned the workflow:

- stale action rejected;
- latest state returned/refetched as appropriate.

### Missing/Invalid Rejection Reason

Handled according to the approved specification.

### Database Failure

Result:

- transaction rolled back;
- state and action history remain consistent;
- controlled error returned.

### Actor Mapping Failure

If manager/user identity cannot be resolved:

- action denied;
- no state transition occurs;
- operational failure logged without unnecessary employee PII.

---

## 20. Security Considerations

The approval workflow is a privileged state-changing capability.

Controls include:

- authentication required;
- backend authorization for every action;
- employee cannot control approver identity through request payload;
- current workflow state always loaded from the database;
- action values validated against controlled values;
- state transitions validated server-side;
- parameterised database operations;
- no trust in frontend-hidden controls;
- rejection reason treated as untrusted input;
- no employee PII unnecessarily logged;
- no full transfer payload dumped into logs;
- no credentials/secrets stored in workflow history;
- database transaction protects state/history consistency.

Security review must pay particular attention to horizontal and vertical privilege escalation.

---

## 21. Auditability

Every approval/rejection must remain attributable to a human actor.

The history should allow reconstruction such as:

```text
Transfer: TR-000123

10:00
Employee submitted request

11:15
Manager A approved
PENDING_MANAGER_APPROVAL
→ PENDING_HR_VALIDATION

14:30
HR User B approved
PENDING_HR_VALIDATION
→ APPROVED
```

The approval history must not depend only on application logs.

Application logs are operational evidence.

`transfer_approval_actions` is business workflow history.

---

## 22. Observability

Operational events may include:

```text
transfer_approval_attempted
transfer_approved
transfer_rejected
transfer_approval_denied
transfer_state_conflict
transfer_approval_failed
```

Safe metadata may include:

```text
transfer_request_id
actor_user_id
workflow_stage
action
result
timestamp
```

Do not log complete employee or transfer payloads.

---

## 23. Testing Approach

Tests derive from:

`.ai-context/specs/transfer-approval-workflow.spec.md`

and are expanded in:

`.ai-context/test_cases/transfer-approval-workflow.test_cases.md`

Expected coverage includes:

- correct manager can approve;
- unrelated manager cannot approve;
- unauthenticated user cannot act;
- normal employee cannot perform HR approval;
- authorised HR user can perform HR action;
- manager approval moves request to correct next state;
- manager rejection produces correct state;
- HR approval produces approved state;
- HR rejection produces rejected state;
- invalid transition rejected;
- already-processed request cannot be processed again;
- stale concurrent action rejected;
- action history created correctly;
- state and history update atomically;
- database failure rolls back both changes;
- rejection reason follows specification;
- employee cannot manipulate approver identity;
- sensitive information is not exposed in logs/errors.

Tests must be created and confirmed RED before implementation.

---

## 24. Constitution Check

- [x] PostgreSQL remains the system of record.
- [x] No new datastore introduced.
- [x] No new microservice introduced.
- [x] No workflow engine introduced without architectural review.
- [x] Existing authentication and role/permission mechanisms are reused.
- [x] State-changing operations are test-first.
- [x] Backend authorisation protects all approval actions.
- [x] PII is not unnecessarily written to logs.
- [x] Workflow changes are transactional.
- [x] State transitions are explicit and validated.
- [x] Implementation proceeds through independently verifiable tasks.
- [x] Architecture documentation will be updated with the approved workflow model.

---

## 25. Architecture Documentation Update

After plan review, `.ai-context/architecture.md` must be updated with the approved:

- transfer workflow state model;
- approval-stage sequence;
- `transfer_approval_actions` entity;
- relationship between transfer request and approval history;
- actor/approver resolution;
- transactional state-transition approach;
- concurrency protection;
- relevant indexes and constraints.

The architecture document should describe the consolidated workflow rather than copy this entire feature plan.

---

## 26. ADR Assessment

### No ADR Required Initially

The current design:

- remains within the existing application;
- uses PostgreSQL;
- uses explicit application-level workflow states;
- uses the existing authentication/authorization mechanism.

Therefore no significant new architecture is currently introduced.

### ADR Candidate — Workflow Engine

An ADR becomes necessary if the project decides to introduce a dedicated workflow/orchestration engine instead of application-managed state transitions.

Examples of such a future decision could include introducing a general workflow platform because transfer workflows become:

- highly configurable;
- dynamically defined;
- long-running across many systems;
- reusable across multiple employee journeys.

That would be a significant architectural decision and should not be introduced silently.

---

## 27. Explicitly Deferred

The approval workflow deliberately does not implement:

- Payroll processing;
- IT provisioning/de-provisioning;
- Facilities processing;
- employee master-data update;
- downstream retry/orchestration;
- transfer completion;
- employee progress UI;
- notifications;
- escalation rules unless explicitly defined by the approved specification;
- approval delegation unless explicitly defined;
- approval reminders;
- SLA timers;
- request withdrawal/cancellation;
- reopening rejected requests;
- modification of submitted requests;
- dynamic workflow configuration;
- third-party workflow engine.

These concerns belong to their respective specifications or future requirements.

---

## 28. Dependencies

### Employee Data

Depends on valid employee, manager and role information established through employee/master-data management.

### Transfer Request

Depends on:

`.ai-context/plans/employee-transfer-request.plan.md`

A valid submitted transfer request must exist before approval processing begins.

### Authentication / Authorization

The portal must provide reliable authenticated user identity and role/permission information.

### Downstream Orchestration

Successful final approval produces a workflow state that can later trigger:

`.ai-context/plans/transfer-downstream-orchestration.plan.md`

The approval workflow does not itself perform those downstream activities.

---

## 29. Sequencing

1. Finalise approval workflow states and permitted transitions from the approved spec.
2. Add/update transfer-request workflow status representation.
3. Add `transfer_approval_actions` persistence and constraints.
4. Add required workflow query indexes.
5. Implement manager/HR actor resolution.
6. Implement backend approval authorization.
7. Implement workflow state-transition validation.
8. Implement manager approval.
9. Implement manager rejection.
10. Implement HR approval.
11. Implement HR rejection.
12. Implement transactional state + action-history persistence.
13. Implement concurrent/stale-action protection.
14. Implement pending-action query/API behaviour.
15. Implement approval/rejection API contracts from the spec.
16. Implement stakeholder approval UI.
17. Implement stale/error/success frontend handling.
18. Generate and execute spec-derived tests RED → GREEN.
19. Validate privilege-escalation, concurrency and failure scenarios.
20. Update `.ai-context/architecture.md` with the approved workflow state machine and data model.
21. Generate `transfer-approval-workflow.tasks.md`.

---
