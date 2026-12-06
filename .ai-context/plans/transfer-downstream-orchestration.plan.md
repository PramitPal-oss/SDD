# Plan: Transfer Downstream Orchestration

## Plan ID

`transfer-downstream-orchestration`

## Status

Implemented — T01–T24 complete, RED/GREEN evidence captured, verified against live PostgreSQL on 2026-09-16. Payroll, IT and Facilities remain clearly labelled simulated adapter boundaries because no production contract was supplied.

## Derived From

`.ai-context/specs/transfer-downstream-orchestration.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/plans/employee-transfer-request.plan.md`
- `.ai-context/plans/transfer-approval-workflow.plan.md`
- `.ai-context/plans/transfer-status-tracking.plan.md`

Related feature:

- `.ai-context/specs/transfer-completion-notification.spec.md`

---

## 1. Technical Objective

Implement the downstream orchestration required after an Internal Transfer Request has completed its approval workflow.

Once the transfer reaches the approved state, the system must coordinate the downstream activities required to operationalise the employee's transfer.

These activities may include:

- organisational/employee master-data update;
- Payroll update;
- IT access provisioning or removal;
- Facilities/location-related activity.

The orchestration layer must:

- start downstream activities only after the transfer is approved;
- track each activity independently;
- handle activities that succeed or fail independently;
- support retry behaviour where defined;
- expose downstream progress for status tracking;
- prevent duplicate processing;
- determine when all mandatory downstream activities have completed;
- transition the overall transfer journey to completion only when the required work is finished.

The exact participating downstream systems and mandatory/optional activity rules remain governed by `transfer-downstream-orchestration.spec.md`.

---

## 2. Architecture Approach

The downstream orchestration will remain within the existing application architecture for the assessment implementation.

No separate orchestration microservice or dedicated workflow engine is introduced initially.

Logical flow:

```text
Transfer Approval Completed
          |
          v
      APPROVED
          |
          v
Downstream Orchestration Service
          |
          +---------------------------+
          |             |             |
          v             v             v
 Organisational      Payroll          IT
 Update              Update        Provisioning
          |
          +---------------------------+
                      |
                      v
                  Facilities
                      |
                      v
          Track Activity Results
                      |
             +--------+--------+
             |                 |
             v                 v
       All Complete       Failure/Pending
             |
             v
       Transfer Completed
```

Each downstream activity is tracked independently.

A failure in one downstream activity must not cause successful activities to be lost or falsely marked as failed.

---

## 3. Orchestration Principle

The transfer request remains the parent business entity.

Downstream work is modelled as child activities.

Conceptually:

```text
Transfer Request
      |
      +-- Organisation Update
      |
      +-- Payroll Update
      |
      +-- IT Provisioning
      |
      +-- Facilities Activity
```

Each activity has its own lifecycle.

This allows the system to answer:

- Which activities were required?
- Which have completed?
- Which are still pending?
- Which failed?
- Which require retry?
- Is the overall transfer complete?

---

## 4. Trigger Condition

Downstream processing starts only when the approval workflow reaches its final approved state.

Conceptually:

```text
PENDING_MANAGER_APPROVAL
        ↓
PENDING_HR_VALIDATION
        ↓
APPROVED
        ↓
Start Downstream Processing
```

The orchestration service must not start downstream work from:

```text
SUBMITTED
PENDING_MANAGER_APPROVAL
PENDING_HR_VALIDATION
REJECTED
```

unless the approved specification explicitly defines an exception.

---

## 5. Overall Transfer State

The transfer workflow needs to distinguish approval from downstream execution.

Conceptual overall states:

```text
APPROVED
    ↓
DOWNSTREAM_PROCESSING
    ↓
COMPLETED
```

If downstream activities cannot complete:

```text
DOWNSTREAM_PROCESSING
        ↓
DOWNSTREAM_ACTION_REQUIRED
```

or an equivalent state defined by the approved specification.

The exact external/business-facing state names must follow the spec.

The plan must not invent a new business status if the specification does not define one.

---

## 6. Downstream Activity Data Model

A separate activity table is proposed:

```text
transfer_downstream_activities
------------------------------
id
transfer_request_id
activity_type
status
attempt_count
started_at
completed_at
last_attempt_at
last_error_code
created_at
updated_at
```

Potential controlled `activity_type` values:

```text
ORGANISATION_UPDATE
PAYROLL_UPDATE
IT_PROVISIONING
FACILITIES_UPDATE
```

Only activity types supported by the approved specification should be implemented.

---

## 7. Activity Status Model

Each downstream activity must have its own state.

Conceptual states:

```text
PENDING
IN_PROGRESS
COMPLETED
FAILED
```

If retry behaviour is explicitly represented:

```text
RETRY_PENDING
```

may also be used.

Example:

```text
Payroll
status = COMPLETED

IT
status = FAILED

Facilities
status = IN_PROGRESS
```

The overall transfer remains incomplete until all mandatory activities reach their required terminal-success state.

---

## 8. Relationships

```text
EmployeeTransferRequest
          1
          |
          *
TransferDownstreamActivity
```

A transfer request can therefore have multiple downstream activities.

Example:

```text
TR-000123
|
+-- ORGANISATION_UPDATE
|      COMPLETED
|
+-- PAYROLL_UPDATE
|      COMPLETED
|
+-- IT_PROVISIONING
|      IN_PROGRESS
|
+-- FACILITIES_UPDATE
       PENDING
```

---

## 9. Activity Creation Strategy

When a transfer becomes eligible for downstream processing, the orchestration service creates the required activity records.

Conceptually:

```text
Transfer Approved
      ↓
Determine Required Activities
      ↓
Create Activity Records
      ↓
Begin Processing
```

The required activities must come from business rules defined in the specification.

For example, if Facilities work is only required when the employee changes location, that is a business rule and must be defined by the spec rather than invented by implementation.

---

## 10. Duplicate Processing Protection

The same approved transfer must not generate duplicate downstream activity sets.

Protection should exist at both service and database level where practical.

Candidate uniqueness rule:

```text
UNIQUE (
  transfer_request_id,
  activity_type
)
```

This prevents:

```text
TR-000123 + PAYROLL_UPDATE
```

from being created twice.

The orchestration entry point must be idempotent.

Calling it repeatedly for the same already-initialised transfer should not duplicate downstream work.

---

## 11. Organisational Employee Update

One downstream activity is the update of the employee's organisational information after approval.

Relevant employee fields may include:

```text
department_id
location_id
job_position_id
manager_employee_id
```

The exact fields to update remain defined by the approved requirements.

The source of the new assignment is the approved transfer request.

Conceptually:

```text
Approved Transfer
      |
      v
proposed_department_id
proposed_location_id
proposed_job_position_id
      |
      v
Employee Master Record
```

The update must not occur before approval is complete.

---

## 12. Effective Date Handling

The transfer request contains an effective date.

The timing of downstream execution relative to that effective date is a business rule.

Possible behaviours include:

```text
Approved → process immediately
```

or:

```text
Approved → wait until effective date → process
```

The plan must follow the behaviour defined in the approved specification.

If the specification does not state when downstream changes become effective, that remains an open business decision and must not be guessed during implementation.

---

## 13. Payroll Integration

Payroll processing may need to receive the approved employee transfer information.

The exact integration mechanism depends on what is established in the project context/specification.

Possible integration patterns could include:

```text
Application
    |
    v
Existing Payroll API
```

or:

```text
Application
    |
    v
Existing Messaging / Integration Layer
    |
    v
Payroll
```

The implementation must reuse the project's approved integration pattern where one exists.

No new integration technology should be introduced solely for this feature without architectural review.

---

## 14. IT Integration

IT may need to:

- provision new system access;
- remove obsolete access;
- update access based on department/role/location changes.

The orchestration records IT as an independently tracked activity.

Conceptually:

```text
Approved Transfer
      ↓
IT Provisioning Request
      ↓
Success / Failure
      ↓
Update IT Activity Status
```

The portal must not assume IT succeeded merely because a request was sent.

Completion should reflect confirmed downstream success according to the integration contract.

---

## 15. Facilities Integration

Facilities activity may be required when the transfer affects employee location or workplace assignment.

Conceptually:

```text
Location Changed?
      |
   Yes|No
      |
      v
Facilities Activity
```

Whether Facilities is always required or conditional is a business decision from the approved specification.

The implementation must not create Facilities work for every transfer unless required.

---

## 16. Integration Strategy

For each downstream activity, integration should be isolated behind an adapter/interface.

Logical structure:

```text
TransferOrchestrationService
        |
        +--> OrganisationUpdateHandler
        |
        +--> PayrollIntegrationAdapter
        |
        +--> ITIntegrationAdapter
        |
        +--> FacilitiesIntegrationAdapter
```

This avoids embedding external-system-specific code directly into workflow orchestration logic.

Benefits:

- easier testing;
- controlled failure handling;
- replaceable external integrations;
- reduced coupling;
- easier future migration.

---

## 17. Synchronous vs Asynchronous Processing

Downstream integrations may involve external systems and may take longer than a normal portal request.

The preferred architecture is to avoid tying long-running downstream work to the employee's HTTP request path.

Conceptually:

```text
HR Approves Transfer
        |
        v
Persist Approval
        |
        v
Mark Transfer Ready for Processing
        |
        v
Start / Queue Downstream Work
```

The approval response should not have to wait for Payroll, IT and Facilities to finish.

However, introducing new queue/message infrastructure is an architectural decision.

If the existing platform already has approved asynchronous messaging, it should be reused.

If no such infrastructure exists, the assessment implementation may use controlled background/application processing only if supported by the constitution and project architecture.

A brand-new queue/broker must not be introduced silently.

---

## 18. Retry Strategy

External downstream calls can fail temporarily.

Retry behaviour must distinguish transient from permanent failure.

Conceptually:

```text
Attempt Activity
      |
      +--> Success → COMPLETED
      |
      +--> Transient Failure
      |        ↓
      |     Retry
      |
      +--> Permanent / Exhausted Failure
               ↓
             FAILED
```

The retry configuration may include:

```text
attempt_count
maximum_attempts
retry_delay
```

The exact retry count/backoff is an implementation/configuration decision only if not defined as a business SLA in the specification.

Unbounded retry loops are prohibited.

---

## 19. Retry Idempotency

A retry must not cause the same downstream operation to be applied multiple times.

Example risk:

```text
Payroll received request
        ↓
Payroll processed request
        ↓
Network timeout before response
        ↓
Application retries
        ↓
Payroll processes same transfer twice
```

Where supported by the downstream contract, integrations should use a stable idempotency/reference key based on the transfer and activity.

Conceptually:

```text
transfer_request_id + activity_type
```

or a stable generated activity identifier.

The exact contract must match the downstream system's capabilities.

---

## 20. Partial Failure Handling

The downstream journey must tolerate partial success.

Example:

```text
Organisation Update → COMPLETED
Payroll             → COMPLETED
IT                  → FAILED
Facilities          → COMPLETED
```

The system must **not** roll back successful external activities merely because another independent downstream system failed unless the business process explicitly requires compensating actions.

Instead:

```text
Overall:
DOWNSTREAM_PROCESSING / ACTION_REQUIRED

IT:
FAILED

Others:
remain COMPLETED
```

This preserves accurate operational state.

---

## 21. Compensation Strategy

Distributed downstream activities generally cannot be treated as one database transaction.

For example:

```text
Payroll updated successfully
IT failed
```

PostgreSQL rollback cannot reverse the external Payroll update.

Therefore, compensation must be explicit where required.

No automatic compensation is introduced unless the approved business/integration specification defines it.

If future requirements demand cross-system rollback, that becomes an architecture/business-process decision and likely an ADR candidate.

---

## 22. Local Transaction Strategy

Local orchestration state changes should remain transactional.

For example:

```text
BEGIN

create downstream activity
update activity status

COMMIT
```

Or when finalising the whole transfer:

```text
BEGIN

verify mandatory activities COMPLETED
update transfer status = COMPLETED
set completed_at

COMMIT
```

Local transaction boundaries must not be presented as distributed transactions across external systems.

---

## 23. Final Completion Rule

The transfer can move to `COMPLETED` only when every mandatory downstream activity has reached the required successful terminal state.

Conceptually:

```text
Organisation = COMPLETED
Payroll      = COMPLETED
IT           = COMPLETED
Facilities   = COMPLETED
              |
              v
      Transfer COMPLETED
```

If an activity is optional/not applicable, it must not block completion.

The mandatory/optional determination must come from the approved specification.

---

## 24. Employee Master-Data Timing

The employee master-data update must occur at the point defined by the business process.

It must not be assumed that employee organisational data should be changed immediately after approval.

Possible valid points could include:

- after approval;
- on effective date;
- after all downstream systems complete.

The correct behaviour must come from the approved specification.

This is particularly important because changing the employee record too early could make the portal show the employee in the new organisation before the transfer is operationally complete.

---

## 25. Database Constraints

Candidate constraints for downstream activities:

```text
transfer_request_id NOT NULL
activity_type NOT NULL
status NOT NULL
attempt_count >= 0
```

and:

```text
UNIQUE (transfer_request_id, activity_type)
```

Foreign key:

```text
transfer_request_id
    → employee_transfer_requests.id
```

Controlled status/activity values should follow project database conventions.

---

## 26. Indexing Strategy

Candidate indexes:

```text
INDEX transfer_downstream_activities(transfer_request_id)

INDEX transfer_downstream_activities(status)

INDEX transfer_downstream_activities(activity_type, status)

INDEX transfer_downstream_activities(last_attempt_at)
```

Indexes should support:

- transfer status aggregation;
- failed/retry processing;
- operations/support queries.

Final indexes should be validated against implementation query patterns.

---

## 27. API / Integration Contracts

The orchestration feature must use the contracts defined in:

`.ai-context/specs/transfer-downstream-orchestration.spec.md`

and any approved external integration contracts referenced there.

The plan does not invent:

- external payloads;
- authentication mechanism;
- success response;
- exception response;
- SLA;
- retry limits.

If the actual Payroll, IT or Facilities contracts are unavailable, adapters should remain mock/stubbed for assessment purposes rather than fabricating production contracts.

---

## 28. Downstream Authentication

Credentials for external systems must use the project's approved secret-management mechanism.

Rules:

- no credentials in source code;
- no secrets in plan/spec/tasks;
- no access tokens logged;
- least-privilege service identity;
- use approved transport security.

Integration authentication details should remain configuration/secret references, not business artefacts.

---

## 29. Security Considerations

Downstream processing handles employee-related organisational information and may cross system boundaries.

Controls include:

- orchestration starts only for a valid approved transfer;
- external payload contains only required fields;
- no unnecessary PII transmitted;
- all downstream inputs derived from authoritative transfer data;
- external responses treated as untrusted;
- no credentials/tokens logged;
- no complete downstream payloads logged where they contain employee data;
- errors sanitised before employee-facing exposure;
- integration adapters enforce timeouts;
- retries are bounded;
- idempotency prevents duplicate downstream changes;
- database queries are parameterised.

---

## 30. Timeout Strategy

External system calls must have explicit timeouts.

A downstream service should not be allowed to block processing indefinitely.

Conceptually:

```text
Call Payroll
   |
   +--> Success within timeout
   |
   +--> Timeout
          ↓
    Retry / Fail according to policy
```

The timeout value should use existing platform standards where available.

---

## 31. Failure Handling

### Orchestration Triggered for Non-Approved Request

Result:

- processing denied;
- no downstream activities created.

### Duplicate Orchestration Trigger

Result:

- existing activity set reused/detected;
- duplicate activities not created.

### Organisation Update Failure

Result:

- activity marked according to retry/failure policy;
- overall transfer not completed.

### Payroll Failure

Result:

- Payroll activity records failure/retry state;
- successful unrelated activities remain unchanged.

### IT Failure

Result:

- IT activity remains failed/pending retry;
- transfer remains incomplete.

### Facilities Failure

Handled independently according to mandatory/optional business rules.

### External Timeout

Result:

- activity attempt recorded;
- bounded retry policy applied.

### Database Failure

Local orchestration state transaction rolled back.

Previously successful external system operations must not be falsely marked as undone.

### Unknown External Response

Treat as failure rather than assuming success.

---

## 32. Error Information

Internal orchestration may retain safe technical error metadata such as:

```text
last_error_code
attempt_count
last_attempt_at
```

The employee-facing status API should not expose:

```text
HTTP 500 from Payroll
connection timeout details
internal hostnames
stack traces
credentials
raw integration payload
```

These remain operational/support details.

---

## 33. Observability

Operational events may include:

```text
downstream_processing_started
downstream_activity_started
downstream_activity_completed
downstream_activity_failed
downstream_activity_retry_scheduled
downstream_processing_completed
downstream_processing_action_required
```

Safe metadata:

```text
transfer_request_id
activity_id
activity_type
attempt_count
result
timestamp
```

Avoid logging full employee payloads.

---

## 34. Auditability

The downstream activity table itself provides durable operational/business evidence of progress.

Example:

```text
Transfer TR-000123

Organisation Update
COMPLETED
09:15

Payroll Update
COMPLETED
09:18

IT Provisioning
COMPLETED
09:32

Facilities
COMPLETED
10:05

Transfer
COMPLETED
10:05
```

This history supports:

- employee status tracking;
- operational troubleshooting;
- Gate 2 evidence;
- audit traceability.

---

## 35. Status Tracking Integration

`transfer-status-tracking` consumes downstream activity states.

Conceptually:

```text
transfer_downstream_activities
          |
          v
Transfer Status Service
          |
          v
Employee Progress View
```

The status feature may show business-safe progress such as:

```text
Payroll — Completed
IT — In Progress
Facilities — Pending
```

Internal retry/error data remains hidden unless business requirements explicitly expose it.

---

## 36. Notification Integration

The orchestration feature produces state changes that may require notifications.

Examples:

- downstream processing started;
- transfer completed;
- downstream failure requiring action.

Notification delivery itself remains the responsibility of:

`.ai-context/specs/transfer-completion-notification.spec.md`

The orchestration plan does not embed email/SMS sending logic directly into each integration handler.

---

## 37. Testing Approach

Tests derive from:

`.ai-context/specs/transfer-downstream-orchestration.spec.md`

and expand into:

`.ai-context/test_cases/transfer-downstream-orchestration.test_cases.md`

Expected coverage includes:

- downstream orchestration starts only after approval;
- required activity records created correctly;
- duplicate trigger does not create duplicate activities;
- organisation update success tracked correctly;
- Payroll success tracked correctly;
- IT success tracked correctly;
- Facilities success tracked correctly;
- transient failure follows defined retry behaviour;
- retry limit respected;
- successful activity not reset because another activity fails;
- partial failure represented correctly;
- external timeout handled safely;
- duplicate retry does not duplicate downstream change;
- overall transfer completes only when mandatory activities complete;
- optional/not-applicable activity does not block completion where defined;
- failed mandatory activity prevents completion;
- database failure preserves local consistency;
- external technical errors are not exposed to employee;
- no secrets or sensitive payloads logged.

Tests must be created and confirmed RED before implementation.

---

## Rate-Limit Decision

Constitution §5 requires every new or changed endpoint to carry an explicit rate-limit decision in its plan.

**None.** Both endpoints are privileged operational endpoints (`transfer.orchestrate`); retries are explicit and bounded by construction (see the retry strategy), and duplicate starts are prevented by the uniqueness constraint.

Recorded as a decision, not an omission; the project-wide table is `.ai-context/api-contracts.md` §7. If a limiter is ever needed it would be shared and Redis-backed, which constitution §1 permits for rate limiting.

---

## 38. Constitution Check

- [x] Existing application architecture is reused.
- [x] PostgreSQL remains the system of record.
- [x] No new datastore introduced.
- [x] No new orchestration service introduced.
- [x] No new queue/message broker introduced without architecture review.
- [x] External integrations are isolated behind adapters.
- [x] Test-first discipline is followed.
- [x] Secrets are not stored in specification/plan/task artefacts.
- [x] Employee PII is not unnecessarily logged.
- [x] External calls use explicit timeout/failure handling.
- [x] Retries are bounded.
- [x] Idempotency is considered for downstream actions.
- [x] Partial failures are represented explicitly rather than hidden.
- [x] Architecture documentation will be updated with final integration decisions.

---

## 39. Architecture Documentation Update

After plan review, `.ai-context/architecture.md` must be updated with the approved:

- downstream orchestration flow;
- `transfer_downstream_activities` entity;
- transfer-to-activity relationship;
- activity type/status model;
- organisational update flow;
- Payroll integration point;
- IT integration point;
- Facilities integration point;
- retry/idempotency approach;
- timeout/failure strategy;
- overall completion rule;
- effective-date execution decision;
- relevant constraints/indexes.

Where actual external systems are unavailable for the assessment, architecture should clearly distinguish mocked/stubbed integration boundaries from confirmed production contracts.

---

## 40. ADR Assessment

### No ADR Required for Basic In-Application Orchestration

If the assessment implementation:

- remains inside the existing backend;
- uses existing PostgreSQL;
- uses existing approved integration mechanisms;
- introduces no new infrastructure;

then no ADR is required merely for creating downstream activity records and adapters.

### ADR Candidate — Asynchronous Messaging

An ADR is required if the design introduces a new:

- Kafka topic;
- message broker;
- queue service;
- background orchestration platform;

that is not already approved by the project architecture.

### ADR Candidate — Workflow / Saga Architecture

An ADR should also be considered if the system adopts:

- Saga orchestration;
- Saga choreography;
- a dedicated workflow engine;
- distributed compensation framework.

These are significant architectural decisions because reversing them later would affect several integrations.

---

## 41. Explicitly Deferred

This plan deliberately does not introduce:

- new Payroll platform;
- new IT provisioning platform;
- new Facilities platform;
- replacement HRMS;
- direct employee control over downstream activity states;
- distributed ACID transactions across external systems;
- automatic compensation unless explicitly required;
- unlimited automatic retries;
- manual operations dashboard unless specified;
- SLA escalation engine;
- real-time WebSocket progress;
- email/SMS notification implementation;
- detailed external system contracts that have not been provided;
- additional downstream systems not identified by the approved requirements.

---

## 42. Dependencies

### Transfer Approval Workflow

Depends on:

`.ai-context/plans/transfer-approval-workflow.plan.md`

Only approved transfers are eligible for orchestration.

### Transfer Status Tracking

Downstream activity state becomes an input to:

`.ai-context/plans/transfer-status-tracking.plan.md`

### Employee Data

Approved transfer information must resolve to a valid employee and valid proposed organisational values.

### External Systems

Where actual integrations are implemented, approved contracts/access are required for:

- Payroll;
- IT;
- Facilities;
- organisational/HR data update.

If such contracts are unavailable in the assessment, the integration boundaries should be simulated without inventing undocumented production behaviour.

---

## 43. Sequencing

1. Finalise downstream activities and mandatory/conditional rules from the approved specification.
2. Finalise downstream execution timing relative to effective date.
3. Add `transfer_downstream_activities` persistence model.
4. Add activity constraints, uniqueness and indexes.
5. Implement approved-transfer eligibility validation.
6. Implement idempotent orchestration initialisation.
7. Implement organisation-update activity handler.
8. Implement Payroll integration adapter.
9. Implement IT integration adapter.
10. Implement Facilities integration adapter.
11. Implement individual activity state management.
12. Implement external timeout handling.
13. Implement specification-approved retry behaviour.
14. Implement retry idempotency.
15. Implement partial-failure handling.
16. Implement overall downstream progress calculation.
17. Implement mandatory-activity completion check.
18. Implement transfer transition to `COMPLETED`.
19. Integrate downstream state with transfer-status tracking.
20. Expose orchestration events/state required by notification feature.
21. Generate and execute spec-derived tests RED → GREEN.
22. Validate duplicate processing, timeout, retry and partial-failure scenarios.
23. Perform security review of external payloads, credentials and logs.
24. Update `.ai-context/architecture.md` with final downstream integration/data-model decisions.
25. Create ADR(s) if new messaging/workflow infrastructure is selected.
26. Generate `transfer-downstream-orchestration.tasks.md`.

---
