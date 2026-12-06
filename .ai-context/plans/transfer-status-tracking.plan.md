# Plan: Transfer Status Tracking

## Plan ID

`transfer-status-tracking`

## Status

Implemented — T01–T26 complete (T01–T24 verified against live PostgreSQL on 2026-09-16; T25–T26 are the R2 tasks of 2026-09-18).

## Derived From

`.ai-context/specs/transfer-status-tracking.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/plans/employee-transfer-request.plan.md`
- `.ai-context/plans/transfer-approval-workflow.plan.md`

Related downstream features:

- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/specs/transfer-completion-notification.spec.md`

---

## 1. Technical Objective

Implement a status-tracking capability that gives an authenticated employee a single view of the progress of their Internal Transfer Request.

The employee should be able to view:

- the current transfer status;
- completed workflow stages;
- current pending stage;
- stakeholder/team with whom action is pending;
- relevant timestamps;
- final outcome when the request is approved, rejected or completed.

The feature is read-oriented.

It does not itself perform approval actions, downstream processing, employee master-data updates or notifications.

Its responsibility is to aggregate the current transfer workflow state into a consistent employee-facing progress view.

---

## 2. Architecture Approach

The status-tracking feature will be implemented inside the existing One-Point Employee Portal frontend and backend.

No new service or datastore is introduced.

Logical flow:

```text
Authenticated Employee
        |
        v
One-Point Employee Portal
        |
        | View Transfer Status
        v
Transfer Status API
        |
        v
Transfer Status Service
        |
        +------------------------------+
        |                              |
        v                              v
Transfer Request Data          Approval History
        |
        +------------------------------+
        |
        v
Downstream Activity State
        |
        v
Build Employee Progress View
        |
        v
Portal Timeline / Status UI
```

The status service does not create a second source of truth for workflow state.

It reads and composes state from the authoritative transfer, approval and downstream entities.

---

## 3. Components Affected

### Frontend

The frontend will provide:

- a transfer-request list/history view where required by the specification;
- a transfer-request detail/status screen;
- current status;
- progress/timeline representation;
- completed stages;
- pending stage;
- pending stakeholder/team;
- relevant action timestamps;
- approved/rejected/completed outcome.

The frontend should display status values through user-friendly labels rather than exposing raw internal enum values where possible.

### Backend

Logical components:

```text
TransferStatusController
        |
        v
TransferStatusService
        |
        +--> TransferRequestRepository
        |
        +--> TransferApprovalRepository
        |
        +--> DownstreamActivityRepository
```

The backend is responsible for:

- validating employee ownership;
- loading request state;
- loading workflow history;
- determining the current pending action;
- composing the status response;
- hiding internal/sensitive workflow details that are not intended for the employee.

### Database

The feature reuses existing transfer workflow data.

No dedicated status-tracking table is required initially.

The status response is derived from:

```text
employee_transfer_requests
transfer_approval_actions
transfer_downstream_activities
```

where downstream activity data is introduced by the orchestration feature.

---

## 4. Source-of-Truth Strategy

Status tracking must not duplicate lifecycle state into a separate independent status record.

The authoritative data remains:

```text
employee_transfer_requests.status
```

for the overall current status.

Approval history remains:

```text
transfer_approval_actions
```

for approval-stage activity.

Downstream progress will remain:

```text
transfer_downstream_activities
```

for Payroll, IT, Facilities and other downstream activities.

The status feature combines these records into a read model for the portal.

This avoids status drift caused by updating multiple independent representations of the same workflow.

---

## 5. Status View Model

The API may expose a logical status model similar to:

```text
TransferStatusView
------------------
transfer_request_id
request_number
current_status
current_stage
pending_with
submitted_at
effective_date
completed_at
stages[]
```

Each stage may expose:

```text
StageStatus
-----------
stage
display_name
status
responsible_party
started_at
completed_at
```

The exact response payload remains governed by `transfer-status-tracking.spec.md`.

The plan defines only the implementation approach.

---

## 6. Progress Stage Model

The employee-facing progress view may represent the journey conceptually as:

```text
Request Submitted
       ↓
Manager Approval
       ↓
HR Validation
       ↓
Downstream Processing
       ↓
Transfer Completed
```

A rejected journey may appear as:

```text
Request Submitted
       ↓
Manager Approval
       ↓
Rejected
```

or:

```text
Request Submitted
       ↓
Manager Approved
       ↓
HR Validation
       ↓
Rejected
```

The exact stages shown to the employee must match the approved specification.

The status feature must not invent workflow stages that are not defined by the feature chain.

---

## 7. Stage Status Values

For presentation and internal mapping, stages may logically resolve to:

```text
NOT_STARTED
PENDING
IN_PROGRESS
COMPLETED
REJECTED
FAILED
```

However, only values required by the approved specifications should be implemented.

Internal technical failure states should not automatically be exposed directly to employees unless the business requirement calls for them.

For example:

```text
PAYROLL_RETRY_PENDING
```

may internally map to a user-facing state such as:

```text
Processing
```

rather than exposing implementation-specific retry details.

---

## 8. Pending-With Resolution

A key assessment requirement is for the employee to view actions that are pending with other stakeholders.

The backend should derive this from the current workflow state rather than accepting a manually maintained text field.

Conceptual mapping:

```text
PENDING_MANAGER_APPROVAL
        ↓
Pending With: Manager

PENDING_HR_VALIDATION
        ↓
Pending With: HR

DOWNSTREAM_PROCESSING
        ↓
Pending With: Payroll / IT / Facilities
```

Where multiple downstream teams are active concurrently, the status response may contain multiple pending parties.

Example:

```text
Pending with:
- Payroll
- IT
```

The exact business-facing labels come from the approved specification.

---

## 9. Employee Ownership and Access Control

An employee must only view transfer requests they are authorised to see.

Default employee access:

```text
authenticated user
       ↓
resolve employee
       ↓
transfer_request.employee_id
       ↓
must match authenticated employee
```

An employee must not be able to manipulate a transfer-request ID in the URL and retrieve another employee's transfer information.

If HR/Manager administrative views are required, those should use explicitly authorised access rules rather than weakening employee ownership checks.

---

## 10. Transfer Request List

If defined by the specification, employees may view their transfer request history.

Logical query:

```text
WHERE employee_id = authenticated_employee_id
ORDER BY created_at DESC
```

Potential summary fields:

```text
request_number
proposed_department
proposed_location
proposed_job_position
effective_date
current_status
submitted_at
```

Pagination should follow existing application conventions where request history can grow over time.

---

## 11. Transfer Status Detail Query

The detail operation conceptually performs:

```text
1. Resolve authenticated employee.
2. Load transfer request by ID.
3. Verify request belongs to employee.
4. Load approval history.
5. Load downstream activities if available.
6. Derive progress stages.
7. Derive pending stakeholder(s).
8. Return employee-safe status representation.
```

The read operation must not modify workflow state.

---

## 12. Approval History Integration

The feature consumes:

```text
transfer_approval_actions
```

to reconstruct completed approval stages.

Example:

```text
Manager Approval
status: COMPLETED
acted_at: <timestamp>

HR Validation
status: PENDING
```

The employee-facing response should expose only the information allowed by the specification.

Internal user identifiers or security-sensitive role metadata should not be leaked.

---

## 13. Downstream Integration

After approval, status tracking must be capable of incorporating downstream activities.

The future orchestration model may contain records such as:

```text
transfer_downstream_activities
------------------------------
id
transfer_request_id
activity_type
status
started_at
completed_at
last_error_code
retry_count
```

Employee status tracking should use business-safe fields such as:

```text
activity_type
status
started_at
completed_at
```

Internal fields such as:

```text
last_error_code
retry_count
technical payload
```

must not automatically be exposed in the employee-facing API.

---

## 14. Overall Status Derivation

The system should maintain one authoritative overall transfer status.

The display layer may derive user-facing labels from that state.

Conceptually:

```text
PENDING_MANAGER_APPROVAL
→ Awaiting Manager Approval

PENDING_HR_VALIDATION
→ Awaiting HR Validation

APPROVED
→ Approved

DOWNSTREAM_PROCESSING
→ Transfer Processing

COMPLETED
→ Transfer Completed

REJECTED
→ Transfer Rejected
```

The mapping should be centralised rather than duplicated independently across frontend components.

---

## 15. Data Model

No new primary domain entity is required for status tracking.

The feature consumes:

```text
employee_transfer_requests
--------------------------
id
request_number
employee_id
status
effective_date
submitted_at
created_at
updated_at
```

and:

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

and, after downstream orchestration is introduced:

```text
transfer_downstream_activities
------------------------------
id
transfer_request_id
activity_type
status
started_at
completed_at
...
```

A separate materialised/read-model table should not be introduced unless actual performance requirements justify it.

---

## 16. Query and Index Strategy

Existing indexes should support status queries.

Required/candidate indexes include:

```text
INDEX employee_transfer_requests(employee_id)
INDEX employee_transfer_requests(employee_id, created_at)

INDEX transfer_approval_actions(transfer_request_id)
INDEX transfer_approval_actions(transfer_request_id, acted_at)

INDEX transfer_downstream_activities(transfer_request_id)
```

If pagination is used for request history, queries should use the application's established pagination pattern.

No dedicated cache is required initially.

---

## 17. API Integration

The feature exposes the API contracts defined in:

`.ai-context/specs/transfer-status-tracking.spec.md`

Logical examples:

```text
GET /api/transfer-requests
```

for the authenticated employee's request history.

And:

```text
GET /api/transfer-requests/{id}/status
```

for a specific transfer's detailed progress.

The plan does not redefine:

- endpoint paths;
- request parameters;
- response payload;
- status codes;
- exception bodies.

Implementation must follow the approved spec contract.

---

## 18. Status Composition Strategy

The backend should compose status in the service layer rather than requiring the frontend to understand internal workflow logic.

Bad approach:

```text
Frontend receives raw DB states
        ↓
Frontend determines workflow
        ↓
Frontend decides pending stakeholder
```

Preferred approach:

```text
Backend loads workflow state
        ↓
Backend derives employee-safe progress model
        ↓
Frontend renders the supplied view
```

This keeps workflow interpretation consistent across clients and prevents business logic from being duplicated in UI components.

---

## 19. Failure Handling

### Transfer Request Not Found

Return the controlled not-found response defined by the specification.

### Employee Requests Another Employee's Transfer

Do not expose whether the request belongs to another employee.

Return the authorised error/not-found behaviour defined by the spec and project security conventions.

### Approval History Missing

If workflow state indicates a stage should exist but corresponding history data is inconsistent:

- do not fabricate approval events;
- return the safest valid current state;
- log the integrity issue using non-sensitive identifiers;
- allow operational investigation.

### Downstream Data Not Yet Created

Before downstream orchestration begins, absence of downstream records is expected.

The feature should represent the relevant stages as not started rather than treating absence as a server error.

### Database Failure

Return a controlled error.

No partial status response should be constructed from unreliable/incomplete reads unless the specification explicitly allows degraded responses.

### Unknown Internal Status

Do not expose raw unknown enum/database values directly to the employee.

Log the unsupported state and use controlled error/fallback behaviour according to project conventions.

---

## 20. Security Considerations

Status APIs expose employee-specific workflow information.

Controls include:

- authentication required;
- employee ownership checked server-side;
- transfer request ID treated as untrusted input;
- no insecure direct object reference access;
- administrative views require explicit role permission;
- no raw workflow/database objects returned directly;
- internal user IDs hidden unless required;
- no technical integration errors exposed to employees;
- no sensitive downstream payloads returned;
- no PII unnecessarily logged;
- parameterised database access;
- only minimum information needed for progress tracking returned.

The key security risk for this feature is horizontal privilege escalation.

---

## 21. Privacy Considerations

The employee-facing timeline should not reveal unnecessary information about approvers or other employees.

For example, if the business requirement only needs:

```text
Pending with Manager
```

the application should not expose:

```text
Manager employee ID
Manager email
Manager internal user ID
```

unless explicitly required.

Likewise, downstream technical contacts and system details remain internal.

---

## 22. Observability

Safe operational events may include:

```text
transfer_status_viewed
transfer_status_query_failed
transfer_status_integrity_issue
unauthorized_transfer_status_access
```

Safe metadata:

```text
transfer_request_id
actor_user_id
result
timestamp
```

Full request details, reasons or employee data should not be dumped into logs.

---

## 23. Performance Approach

The status endpoint is read-heavy and should avoid N+1 query behaviour.

Preferred implementation should retrieve required:

- transfer request;
- approval history;
- downstream activities;

using a bounded number of queries.

The endpoint should not execute separate database calls for each displayed stage when the data can be loaded in grouped queries.

No new cache is introduced initially.

If production usage later demonstrates a performance issue, caching/read-model decisions can be reviewed separately.

---

## 24. Testing Approach

Tests derive from:

`.ai-context/specs/transfer-status-tracking.spec.md`

and are expanded in:

`.ai-context/test_cases/transfer-status-tracking.test_cases.md`

Expected coverage includes:

- employee can view own transfer status;
- employee can view request history where supported;
- employee cannot view another employee's request;
- unauthenticated user cannot access status;
- current workflow status is mapped correctly;
- pending manager stage shows correct pending party;
- pending HR stage shows correct pending party;
- approved state displays correctly;
- rejected state displays correctly;
- downstream-processing state displays correctly;
- multiple downstream pending activities are represented correctly;
- completed stages have correct timestamps;
- not-yet-started stages display correctly;
- missing downstream records before orchestration are handled normally;
- inconsistent workflow history is handled safely;
- internal technical failure details are not exposed;
- query failures produce controlled errors;
- no PII/security-sensitive data appears in logs.

Tests must be generated and confirmed RED before implementation.

---

## Rate-Limit Decision

Constitution §5 requires every new or changed endpoint to carry an explicit rate-limit decision in its plan.

**None.** Both endpoints are authenticated, read-only and change no state.

Recorded as a decision, not an omission; the project-wide table is `.ai-context/api-contracts.md` §7. If a limiter is ever needed it would be shared and Redis-backed, which constitution §1 permits for rate limiting.

---

## 25. Constitution Check

- [x] No new datastore introduced.
- [x] No new service introduced.
- [x] PostgreSQL remains the system of record.
- [x] Status tracking uses authoritative workflow data rather than duplicate state.
- [x] Existing authentication is reused.
- [x] Employee ownership is enforced server-side.
- [x] Test-first discipline is followed.
- [x] Employee PII is not unnecessarily logged.
- [x] Internal integration/security details are not exposed through the employee API.
- [x] Query design avoids unnecessary N+1 behaviour.
- [x] Implementation proceeds through independently verifiable tasks.
- [x] Architecture documentation will be updated when the consolidated workflow model is finalised.

---

## 26. Architecture Documentation Update

After plan review, `.ai-context/architecture.md` must include the consolidated read flow for employee transfer tracking:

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

The architecture update should also document:

- status source of truth;
- status/presentation mapping;
- employee ownership boundary;
- approval-history relationship;
- downstream-activity relationship;
- relevant status-query indexes.

No separate status table should be added unless later architecture review justifies one.

---

## 27. ADR Assessment

### No ADR Required Initially

The status feature:

- uses existing application components;
- reads existing PostgreSQL data;
- introduces no new infrastructure;
- does not introduce a separate read store/cache;
- does not introduce an event-driven projection.

Therefore no significant architectural decision currently requires an ADR.

### Potential ADR Triggers

An ADR may become necessary if future scale requires:

- dedicated status/read-model database;
- CQRS projections;
- event-sourced workflow status;
- Redis caching for progress views;
- real-time WebSocket/SSE status streaming;
- a dedicated workflow/status service.

These should be introduced only through explicit architecture review.

---

## 28. Explicitly Deferred

This feature does not implement:

- approval/rejection actions;
- manager or HR decision processing;
- Payroll processing;
- IT provisioning;
- Facilities processing;
- downstream retries;
- organisational master-data changes;
- notification delivery;
- real-time push/WebSocket status;
- employee cancellation/withdrawal;
- workflow escalation;
- SLA calculation;
- manager/HR administrative reporting;
- analytics dashboards;
- technical downstream error details exposed to employees.

These concerns belong to separate specs/plans.

---

## 29. Dependencies

### Transfer Request

Depends on:

`.ai-context/plans/employee-transfer-request.plan.md`

for the core transfer-request record.

### Approval Workflow

Depends on:

`.ai-context/plans/transfer-approval-workflow.plan.md`

for approval state and approval-action history.

### Downstream Orchestration

The complete progress journey later depends on:

`.ai-context/plans/transfer-downstream-orchestration.plan.md`

for downstream activity records.

The status feature should remain functional before downstream records exist and progressively include them once orchestration begins.

---

## 30. Sequencing

1. Finalise employee-facing status/progress mapping from the approved specification.
2. Implement transfer-request ownership validation.
3. Implement employee transfer-history query if required by the spec.
4. Implement transfer-request status-detail query.
5. Integrate approval-history retrieval.
6. Implement workflow-stage composition logic.
7. Implement current pending-stakeholder derivation.
8. Implement approved/rejected status presentation.
9. Integrate downstream-activity retrieval when available.
10. Implement multiple downstream pending-stage composition.
11. Implement employee-safe API response mapping.
12. Implement status/history API contracts defined by the spec.
13. Implement transfer-history/status frontend screen.
14. Implement progress/timeline UI.
15. Implement controlled loading, empty and failure states.
16. Generate and execute spec-derived tests RED → GREEN.
17. Validate horizontal access-control and data-exposure scenarios.
18. Validate query performance/N+1 behaviour.
19. Update `.ai-context/architecture.md` with the consolidated tracking/read model.
20. Generate `transfer-status-tracking.tasks.md`.

--

---

# Revision R2 — Stakeholder Access and Route-Aware Stages (2026-09-18)

Derived from .ai-context/specs/transfer-status-tracking.spec.md v1.2.

## What changed

1. The journey is readable by the subject employee **and** by that employee's own organisational
   stakeholders, and by nobody else (BR-034, BUS-RULE-030).
2. The journey presents the approval stages of the request's own route, and reports a stage the
   route does not use as NOT_REQUIRED (BR-033).

Unchanged: the view owns no state, composes from the request, the approval history and the
downstream activities, names business functions rather than individual approvers, and exposes no
error codes, retry counts or internal identifiers.

## Access: from an ownership predicate to a shared decision

v1.1 enforced ownership inside the SQL predicate — AND e.portal_user_id = \ — so another
employee's request simply did not match. That is the right shape for a two-outcome rule and the
wrong shape for a five-outcome one, because the basis is now part of the response.

```text
findStatusSource(requestId)
   → the journey  +  the subject employee's EmployeeRelationFacts   (one query, via
                                                                     employee_org_assignments)
findViewerByPortalUserId(portalUserId)
   → the viewer's employeeId and roles                              (one indexed query)

service: resolveAccessBasis(viewer, facts)
   → a basis   → compose and return, with accessBasis on the response
   → null      → 403, and nothing from the journey enters the response
```

The protection is unchanged in strength: the decision is taken before any part of the journey is
composed, let alone returned. What changed is that the decision can now name which relationship
allowed it, which a boolean predicate cannot.

listForEmployee — "my transfer requests" — stays strictly the signed-in employee's own list. It is
a personal list, not a stakeholder view, so widening it would be wrong.

## Route-aware composition

```text
required = stagesForRoute(source.approvalRoute)       imported from transfer-approval

for each of MANAGER_REVIEW, HR_VALIDATION, ORG_AUTHORITY_REVIEW:
  not in `required`            → NOT_REQUIRED
  approval recorded            → COMPLETED
  rejected, and this is the
    first required stage with
    no recorded approval       → COMPLETED    the stage where the rejection happened
  rejected, otherwise          → NOT_STARTED
  status is this stage's
    pending status             → PENDING
  otherwise                    → NOT_STARTED
```

The stage list stays in a fixed display order — Manager, HR, Organisation-Level — so the journey has
one shape whichever route it followed. A stage the route does not use is reported NOT_REQUIRED
rather than omitted, so an employee can see it was not skipped by accident. This reuses the
representation R1 already used for non-applicable downstream activities, so the employee-facing
vocabulary does not grow.

stagesForRoute is imported from the approval feature rather than restated, so the journey cannot
describe a route the workflow does not implement.

The rejection attribution generalises the v1.1 behaviour: v1.1 hard-coded "manager stage completed
on rejection, HR stage completed if the manager had approved". The rule above produces the same
result for the standard route and the right result for the escalated ones.

## Source delta

StatusSource gains `approvalRoute` and croApproved. The repository derives croApproved with the
same EXISTS shape already used for the manager and HR stages, in the same query.

## Contract delta

`approvalRoute` and `accessBasis` are added to the API01 response, and ORG_AUTHORITY_REVIEW joins
the stage list. PENDING_CRO_APPROVAL joins the employee-facing status vocabulary, with the label
"Awaiting organisation-level approval".

## Failure handling delta

| Condition | Response |
|---|---|
| Viewer has no relationship with the subject | 403; no stages, status or organisational values in the body |
| Viewer's portal identity maps to no employee record | 403 |
| Request does not exist | 404 |

## Testing delta

RED-first coverage for: each stakeholder basis returning 200 with the correct basis; each
unauthorised caller returning 403 with a body asserted to contain no journey content; and the
route-aware composition for both escalated routes, including NOT_REQUIRED stages, the escalated
pending stakeholder, and rejection attribution on an escalated route.