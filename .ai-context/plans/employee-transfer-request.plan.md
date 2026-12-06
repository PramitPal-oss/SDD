# Plan: Employee Transfer Request

## Plan ID

`employee-transfer-request`

## Status

Implemented — T01–T22 complete (T01–T15 verified against live PostgreSQL on 2026-09-16; T16–T22 are the R2 tasks of 2026-09-18).

## Derived From

`.ai-context/specs/employee-transfer-request.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`

Related downstream features:

- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/specs/transfer-completion-notification.spec.md`

---

## 1. Technical Objective

Implement the employee-facing Internal Transfer Request capability within the One-Point Employee Portal.

An authenticated employee will be able to create a transfer request by selecting the proposed:

- department/business unit;
- location;
- role/job position;
- effective date;

and optionally providing a transfer reason.

The system will validate the request against employee and organisational master data, persist the request, and submit it into the transfer workflow so that subsequent approval and downstream-processing features can operate against a stable transfer-request record.

The feature owns **request creation and submission only**.

Approval/rejection processing, downstream Payroll/IT/Facilities activities, progress tracking and notifications are handled by their respective feature plans.

---

## 2. Architecture Approach

The transfer-request capability will be implemented within the existing One-Point Employee Portal frontend and backend application.

No separate microservice or datastore is introduced.

Logical interaction:

```text
Authenticated Employee
        |
        v
One-Point Employee Portal
        |
        | Create / Submit Transfer Request
        v
Transfer Request API
        |
        v
Transfer Request Service
        |
        +-----------------------------+
        |                             |
        v                             v
Employee Validation          Organisation Master Data
        |                             |
        +--------------+--------------+
                       |
                       v
              Business Validation
                       |
                       v
               Transfer Persistence
                       |
                       v
                   PostgreSQL
                       |
                       v
              Workflow-ready Request
```

### Frontend

The frontend will provide the transfer-request form.

Responsibilities:

- identify the authenticated employee;
- load selectable department/business-unit options;
- load selectable location options;
- load selectable role/job-position options;
- collect effective date;
- collect optional transfer reason;
- perform basic client-side validation;
- submit the request;
- prevent accidental duplicate submissions;
- display controlled validation/API errors;
- display successful submission confirmation.

The frontend must not trust employee identifiers supplied manually by the client.

Employee identity is derived from the authenticated session/token.

### Backend

The backend will contain logical responsibilities equivalent to:

```text
TransferRequestController
        |
        v
TransferRequestService
        |
        +--> EmployeeRepository
        |
        +--> DepartmentRepository
        |
        +--> LocationRepository
        |
        +--> JobPositionRepository
        |
        +--> TransferRequestRepository
```

The controller handles transport concerns.

Business validation and state transitions remain inside the service/domain layer rather than being implemented directly in the controller.

### Persistence

PostgreSQL remains the system of record.

The transfer request is persisted as its own business entity and references:

- employee;
- current organisational assignment;
- proposed organisational assignment;
- effective date;
- reason;
- current request status.

This record becomes the source entity used by approval, status-tracking and downstream-orchestration features.

---

## 3. Master Data Integration

Transfer request selections must come from controlled organisational reference data rather than arbitrary free-text values.

The feature consumes employee/master data established by the employee-data-import capability.

Required reference data includes:

```text
employees
departments / business_units
locations
job_positions
```

Only eligible/active reference values defined by the approved specification should be selectable or accepted.

The backend must independently verify reference identifiers even if the options came from the portal UI.

An employee must not be able to manipulate the request payload to submit nonexistent or invalid organisational identifiers.

---

## 4. Employee Context

The transfer request must be associated with the authenticated employee.

Logical resolution:

```text
Authentication identity
        ↓
Portal user
        ↓
Employee record
        ↓
Current organisational assignment
```

The backend derives the employee record from the authenticated identity rather than accepting arbitrary `employee_id` ownership from the request body.

If no valid employee record is associated with the authenticated account, transfer creation fails with the controlled response defined by the specification.

---

## 5. Transfer Request Data Model

A dedicated transfer-request entity will persist the lifecycle of an Internal Transfer Request.

Proposed logical structure:

```text
employee_transfer_requests
--------------------------
id
request_number
employee_id

current_department_id
current_location_id
current_job_position_id

proposed_department_id
proposed_location_id
proposed_job_position_id

effective_date
reason

status

submitted_at
created_at
updated_at
```

### Identifier Strategy

`id`

Internal database identifier.

`request_number`

Human-readable/stable business reference for displaying and tracking the transfer request.

The exact formatting of `request_number` should remain an implementation choice unless the approved specification defines a required format.

---

## 6. Current vs Proposed Assignment

The request should preserve both the employee's current and requested future organisational state.

Example:

```text
Employee
Current:
    Department A
    Location Kolkata
    Position Software Engineer

Transfer Request
Proposed:
    Department B
    Location Bangalore
    Position Senior Software Engineer
```

Persisting the current assignment on the transfer request protects historical traceability.

If the employee's master record changes later, the transfer request should still represent what the employee's organisational state was when the request was created/submitted.

This avoids reconstructing historical request context from mutable current employee data.

---

## 7. Relationships

Logical relationships:

```text
Employee
   1
   |
   *
EmployeeTransferRequest


Department
   1
   |
   *  current_department
EmployeeTransferRequest
   *
   |
   1
Department
   proposed_department


Location
   1
   |
   *  current_location
EmployeeTransferRequest
   *
   |
   1
Location
   proposed_location


JobPosition
   1
   |
   *  current_job_position
EmployeeTransferRequest
   *
   |
   1
JobPosition
   proposed_job_position
```

The request remains connected to master-data entities through stable identifiers while retaining sufficient historical request context.

---

## 8. Request Status Model

The transfer-request record requires a stable workflow status.

At the request-creation stage, only the statuses required by the approved specification should be introduced.

The initial flow is expected to begin conceptually as:

```text
Draft / Created
      ↓
Submitted
```

After submission, further status transitions are owned by the approval/workflow plan.

For example, statuses such as:

```text
Pending Manager Approval
Pending HR Validation
Approved
Rejected
In Progress
Completed
```

must not be implemented here merely because they may exist later.

Their exact state machine will be finalised in:

`.ai-context/plans/transfer-approval-workflow.plan.md`

The transfer-request feature only needs to establish the initial workflow-compatible state.

---

## 9. Database Constraints

Candidate constraints include:

- `employee_id` must reference a valid employee.
- proposed department must reference valid organisational master data.
- proposed location must reference valid location master data.
- proposed job position must reference valid job-position master data.
- effective date must be present.
- status must contain an approved workflow state.
- request number must be unique.
- reason length must respect the specification-defined maximum if one exists.
- timestamps must be maintained.

Foreign keys must protect reference integrity.

Application validation remains responsible for business rules that cannot be expressed safely as simple database constraints.

---

## 10. Indexing Strategy

Candidate indexes:

```text
UNIQUE INDEX employee_transfer_requests(request_number)

INDEX employee_transfer_requests(employee_id)
INDEX employee_transfer_requests(status)
INDEX employee_transfer_requests(effective_date)
INDEX employee_transfer_requests(created_at)
```

A combined index may later be introduced for employee status/history queries if supported by actual query patterns:

```text
INDEX employee_transfer_requests(employee_id, status)
```

Indexes should be validated against expected access patterns during implementation.

---

## 11. Transfer Request Validation

Validation occurs at multiple levels.

### Authentication Validation

Confirm:

- caller is authenticated;
- authenticated account maps to a valid employee.

### Input Validation

Validate:

- proposed department/business unit provided;
- proposed location provided;
- proposed role/job position provided;
- effective date provided;
- optional reason respects allowed length/format;
- payload contains no unexpected identifiers intended to impersonate another employee.

### Reference Validation

Confirm:

- proposed department exists;
- proposed location exists;
- proposed role/job position exists;
- selected master-data records are valid/active where required.

### Business Validation

Business rules defined by the approved specification must be checked here.

For example, if the specification states that:

- employee must be active;
- effective date cannot be in the past;
- current and proposed assignment cannot be identical;
- an employee cannot have another active transfer request;

then those rules must be enforced by the service layer.

No new eligibility rule should be invented in the plan if the specification does not define it.

---

## 12. Duplicate / Concurrent Request Handling

The system must protect against duplicate transfer submissions.

There are two different concerns:

### Duplicate HTTP Submission

The user may double-click Submit or the client may retry the request.

The frontend should disable repeated submission while the first request is processing.

Backend protection should also be considered because frontend prevention alone is insufficient.

### Multiple Active Transfer Requests

Whether an employee can have more than one active transfer request is a **business rule**.

If the approved specification prohibits this, backend validation must reject a new request while another qualifying request remains active.

If the specification is silent, the plan must not decide the rule independently.

The specification does prohibit it (BR4 / AC7, BUS-RULE-011). Two points the implementation must
respect:

- **The blocking status set is defined by exclusion.** `COMPLETED` and `REJECTED` are terminal;
  every other status blocks a new submission (spec decisions 18 and 19). A status list written out
  by hand drifts as soon as the workflow gains a stage — which is what happened when
  `PENDING_CRO_APPROVAL` was added — so whatever form the implementation takes, adding a workflow
  status must not silently add a way past this rule.
- **The application check alone is not sufficient.** Two concurrent submissions can both read "no
  active request" before either writes, so the rule needs a database-level guarantee as well as the
  service check. This is a data-integrity invariant, not only an input rule, for the same reason the
  same-assignment rule is enforced at three layers (ADR-0003 D5).

---

## 13. Submission Transaction

Creating and submitting a request should produce a consistent workflow-ready record.

Conceptually:

```text
BEGIN

resolve authenticated employee

validate employee
validate proposed department
validate proposed location
validate proposed job position
validate effective date
validate applicable business rules

create transfer request
set initial submitted status
capture submitted_at

COMMIT
```

If persistence fails:

```text
ROLLBACK
```

A request must not appear successfully submitted in the UI unless the corresponding record has been committed successfully.

---

## 14. API Integration

The feature uses the endpoint(s) defined in `employee-transfer-request.spec.md`.

Logical examples may include:

```text
GET /api/transfer-options
```

or existing master-data endpoints for:

```text
departments
locations
job positions
```

and:

```text
POST /api/transfer-requests
```

for submission.

The Plan does **not** redefine the API payload, response shape, status codes or exception contract specified in the approved spec.

Those remain product-level contracts established at specification stage.

The implementation must match the API IDs/contracts defined in the spec exactly.

---

## 15. Reference-Data Loading Strategy

Reference-data APIs should return only values relevant to transfer selection.

Where the system already exposes suitable master-data APIs, they should be reused rather than creating duplicate endpoints.

For example:

```text
Portal
  |
  +--> Department master-data API
  |
  +--> Location master-data API
  |
  +--> Job-position master-data API
```

No new caching infrastructure is introduced solely for these lookups unless performance requirements later justify it.

---

## 16. Security Considerations

The transfer request contains employee and organisational information and must follow the project's security posture.

Controls include:

- authentication required;
- employee identity derived server-side;
- employee cannot submit on behalf of another employee unless a future authorised role explicitly supports it;
- reference IDs validated server-side;
- parameterised database access;
- request body size limits;
- transfer reason treated as untrusted text;
- no executable content derived from reason input;
- API errors must not expose stack traces/database details;
- employee PII must not be unnecessarily written to logs;
- role/permission checks must be server-side;
- only required fields returned to the client.

Logs should prefer:

```text
transfer_request_id
request_number
actor_user_id
status
timestamp
```

rather than dumping complete request payloads containing employee information.

---

## 17. Failure Handling

### Authenticated User Has No Employee Record

Result:

- request creation denied;
- controlled error returned;
- no transfer record created.

### Invalid Department

Result:

- validation failure;
- request not persisted.

### Invalid Location

Result:

- validation failure;
- request not persisted.

### Invalid Job Position

Result:

- validation failure;
- request not persisted.

### Invalid Effective Date

Handled according to the exact rule in the approved specification.

### Business Rule Violation

Examples may include ineligible employee or duplicate active request where defined by the spec.

Result:

- controlled business-validation response;
- no partial record submitted.

### Database Failure

Result:

- transaction rolled back;
- controlled server error returned;
- failure logged without exposing sensitive request content.

### Master Data Changed Between UI Load and Submission

The backend revalidates all identifiers at submission time.

The UI's previously loaded data is never treated as proof that the reference value remains valid.

---

## 18. Audit and Traceability

Important request lifecycle events should be traceable.

At minimum, the transfer request contains:

```text
created_at
submitted_at
updated_at
```

Operational logging may capture:

```text
transfer_request_created
transfer_request_submitted
transfer_request_submission_failed
```

with the transfer-request ID and authenticated actor identifier.

Detailed workflow action history will be designed in the approval-workflow plan rather than duplicated here.

---

## 19. Testing Approach

Testing follows the mandatory Red → Green process.

Tests are generated from:

`.ai-context/specs/employee-transfer-request.spec.md`

and expanded in:

`.ai-context/test_cases/employee-transfer-request.test_cases.md`

Expected coverage includes:

- authenticated employee can submit valid request;
- unauthenticated request rejected;
- employee identity cannot be spoofed;
- missing proposed department rejected;
- invalid department rejected;
- missing/invalid location rejected;
- missing/invalid role/job position rejected;
- invalid effective date rejected according to AC;
- optional reason accepted when valid;
- reason validation enforced;
- applicable eligibility rules enforced;
- duplicate/concurrent request behaviour matches specification;
- database failure does not leave partial request;
- current employee assignment correctly captured;
- request begins in correct initial status;
- sensitive employee/request data not exposed in logs/errors.

Tests must exist and fail before corresponding implementation begins.

---

## Rate-Limit Decision

Constitution §5 requires every new or changed endpoint to carry an explicit rate-limit decision in its plan.

**None.** Both endpoints are authenticated, and writes are bounded by the one-active-request rule (BUS-RULE-011), which also holds at the database as a partial unique index.

Recorded as a decision, not an omission; the project-wide table is `.ai-context/api-contracts.md` §7. If a limiter is ever needed it would be shared and Redis-backed, which constitution §1 permits for rate limiting.

---

## 20. Constitution Check

- [x] PostgreSQL remains the system of record.
- [x] No new datastore introduced.
- [x] No new service introduced.
- [x] Existing authentication mechanism is reused.
- [x] Server-side authorisation/identity validation is enforced.
- [x] Test-first discipline will be followed.
- [x] Employee PII must not be logged unnecessarily.
- [x] Input is treated as untrusted.
- [x] Database integrity is protected through foreign keys/constraints.
- [x] No agent-generated dependency is introduced without review.
- [x] Implementation proceeds against approved tasks by stable IDs.
- [x] Architectural changes will be reflected in `architecture.md`.

---

## 21. Architecture Documentation Update

This plan introduces the central business entity for the Internal Transfer journey.

After plan review, `.ai-context/architecture.md` must be updated with the approved:

- `employee_transfer_requests` entity;
- employee-to-transfer relationship;
- current organisational assignment references;
- proposed organisational assignment references;
- request identifier strategy;
- initial request state;
- foreign-key relationships;
- constraints;
- indexes;
- transfer-request submission flow.

The full workflow state machine should be added only after the approval-workflow plan finalises it.

---

## 22. ADR Assessment

### No ADR Required Initially

The feature:

- uses the existing frontend/backend application;
- uses existing PostgreSQL;
- uses existing authentication;
- performs standard synchronous API/database operations;
- introduces no new infrastructure.

Therefore, no significant architecture decision currently requires an ADR.

### Possible ADR Triggers

An ADR should be considered if future planning introduces:

- a dedicated workflow engine;
- event sourcing for transfer lifecycle;
- a separate transfer microservice;
- a new datastore;
- asynchronous event-based request creation;
- external HRMS as authoritative transfer storage;
- another architectural change whose reversal would require significant rework.

Such decisions must not emerge silently during implementation.

---

## 23. Explicitly Deferred

This feature deliberately does not implement:

- manager approval/rejection;
- HR approval/validation;
- approval delegation;
- escalation;
- approval history;
- final transfer completion;
- employee organisational master-data update after approval;
- Payroll activity;
- IT access provisioning/de-provisioning;
- Facilities activity;
- downstream orchestration;
- downstream retry handling;
- employee progress/status timeline;
- pending-stakeholder view;
- transfer notifications;
- cancellation/withdrawal unless explicitly defined in the approved specification;
- external HRMS synchronisation.

These concerns are addressed by subsequent feature specifications/plans.

---

## 24. Dependencies

This feature depends on:

### Employee Master Data

`.ai-context/specs/employee-data-import.spec.md`

The authenticated portal user must resolve to a valid employee.

### Organisational Reference Data

Required master data:

- department/business unit;
- location;
- role/job position.

### Authentication

Existing portal authentication must identify the requesting user.

### Downstream Workflow

The persisted request must provide sufficient stable information for:

`.ai-context/plans/transfer-approval-workflow.plan.md`

to start processing the request without reconstructing the original submission from mutable employee master data.

---

## 25. Sequencing

1. Finalise the transfer-request persistence model.
2. Add transfer-request database migration, relationships and constraints.
3. Add required query indexes.
4. Implement authenticated employee-context resolution.
5. Implement department/business-unit reference validation.
6. Implement location reference validation.
7. Implement role/job-position reference validation.
8. Implement effective-date and request-field validation.
9. Implement specification-defined transfer business rules.
10. Implement transactional transfer-request creation/submission.
11. Implement transfer-request API endpoint according to the spec contract.
12. Implement/reference master-data lookup endpoints required by the form.
13. Implement employee transfer-request frontend form.
14. Implement submission success/error handling and duplicate-submit protection.
15. Write and execute spec-derived tests using Red → Green.
16. Validate authentication, input-manipulation, failure and transaction paths.
17. Update `.ai-context/architecture.md` with the approved transfer-request model.
18. Generate `employee-transfer-request.tasks.md`.

---

---

# Revision R2 — Same-Assignment Prevention and Approval Routing (2026-09-18)

Derived from .ai-context/specs/employee-transfer-request.spec.md v1.2.

## What changed

1. A request whose proposed location, department **and** role all match the employee's current
   assignment is refused (BR8).
2. The approval route is derived from the transferring employee's own roles and recorded on the
   request, together with a snapshot of the approvers that route will ask (BR9, BR10).

Request creation is otherwise unchanged: identity from the session, Zod validation of the payload,
reference revalidation at submission, the one-active-request rule, and the atomic insert.

## Same-assignment prevention — three layers

```text
form            submit disabled, with an explanation      convenience
service         400 UNCHANGED_ASSIGNMENT                  the control
database        transfer_request_assignment_must_change    the invariant
```

The database constraint is not redundant. The rule is a data-integrity invariant, not only an input
rule: a future importer, migration or fix script must not be able to create a transfer that changes
nothing. It is added NOT VALID so an existing demo row is not rewritten, while every new and
updated row is checked (ADR-0003 D5).

GET /options gained currentAssignment so the form can apply the rule before submission. It
exposes only the employee's own assignment, so it carries no authorisation weight.

### Where the check sits in the service

Immediately after payload parsing, before any reference lookup. It is a comparison against data the
service already holds, so it costs nothing, and refusing early keeps an invalid request from
touching persistence at all. Tests assert that neither the reference lookup nor the active-request
lookup is reached.

## Approval routing

```text
employee roles (from employee_org_assignments + employee_roles)
        │
        ▼
routeForSubjectRoles()          HR or HRVP → HR_TRANSFER
        │                       MANAGER    → MANAGER_TRANSFER
        │                       otherwise  → STANDARD
        ▼
assertApproversAvailable()      refuse 409 APPROVER_UNAVAILABLE if the route
        │                       has no reachable approver
        ▼
createRequest(employee, input, route)
        writes approval_route, current_manager_employee_id,
        current_hr_employee_id, current_hrvp_employee_id
```

The route function lives in transfer-approval and is imported here, so the classification and the
stage table it feeds are declared together and cannot disagree.

### Why the approvers are snapshotted

The department HR mapping is mutable by design. Without the snapshot, re-mapping a department's HR
would move every in-flight request to a different approver, and the approval history would no longer
explain why a particular person was asked. Same reasoning as the existing organisational snapshot.

### Why availability is checked at submission

A request accepted onto a route with no reachable approver would consume the employee's single
active-request slot and stall invisibly. The check costs one query — and only for the escalated
routes, since manager and HR availability are already in the employee context.

An employee who is their own department's Assigned HR does not count as a reachable HR approver for
their own transfer, because an employee never approves their own request; the HRVP is then the
reachable approver.

## Repository delta

`findEmployeeByPortalUserId` now reads employee_org_assignments and aggregates the employee's
roles in the same query, so the complete organisational context — including Assigned HR and HRVP —
costs one round trip rather than three.

## Failure handling delta

| Condition | Response |
|---|---|
| All three dimensions unchanged | 400 UNCHANGED_ASSIGNMENT, naming all three fields |
| Route has no reachable approver | 409 APPROVER_UNAVAILABLE, naming what is missing and nothing more |

## Testing delta

RED-first coverage for: the unchanged-assignment refusal and each single-dimension acceptance; the
refusal preceding persistence; route classification for each role combination including HR+MANAGER;
approver-availability refusals; the HRVP fallback; and the form behaviour, including the case where
currentAssignment is absent and the server's refusal is what the employee sees.