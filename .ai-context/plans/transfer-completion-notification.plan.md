# Plan: Transfer Completion Notification

## Plan ID

`transfer-completion-notification`

## Status

Implemented — all tasks complete, RED/GREEN evidence captured, verified against live PostgreSQL on 2026-09-16.

## Derived From

`.ai-context/specs/transfer-completion-notification.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/plans/employee-transfer-request.plan.md`
- `.ai-context/plans/transfer-approval-workflow.plan.md`
- `.ai-context/plans/transfer-status-tracking.plan.md`
- `.ai-context/plans/transfer-downstream-orchestration.plan.md`

---

## 1. Technical Objective

Implement notification handling for the Employee Internal Transfer journey.

The notification feature will inform relevant users when important transfer lifecycle events occur.

Depending on the approved specification, notification events may include:

- transfer request submitted;
- manager action required;
- manager approved;
- manager rejected;
- HR action required;
- HR approved;
- HR rejected;
- downstream processing started;
- downstream activity requiring attention;
- transfer completed.

The feature must ensure that notifications reflect persisted workflow state rather than independently deciding or changing transfer status.

Notification delivery is a secondary effect of a successful business-state transition.

---

## 2. Architecture Approach

Notification handling will be integrated with the existing application architecture.

The notification feature consumes lifecycle events produced by transfer-related features and dispatches notifications through the project's approved notification mechanism.

Conceptual flow:

```text
Transfer Business Action
        |
        v
Persist Business State
        |
        v
Notification Trigger
        |
        v
Transfer Notification Service
        |
        +-------------------+
        |                   |
        v                   v
Recipient Resolution   Template Resolution
        |                   |
        +---------+---------+
                  |
                  v
          Notification Adapter
                  |
                  v
        Existing Notification Channel
```

The transfer domain must not depend directly on vendor-specific email/SMS implementation details.

A notification adapter isolates delivery infrastructure from transfer workflow logic.

---

## 3. Notification Principle

The feature follows:

```text
Business State Change
        ↓
Notification
```

not:

```text
Notification Sent
        ↓
Assume Business State Changed
```

For example, manager approval must first be successfully persisted.

Only then should an approval-related notification be triggered.

Notification failure must not silently reverse a successfully committed approval unless the approved business specification explicitly requires notification delivery to be part of the transaction.

---

## 4. Components Affected

### Transfer Domain Features

Notification triggers may originate from:

```text
employee-transfer-request
transfer-approval-workflow
transfer-downstream-orchestration
```

### Notification Service

Logical component:

```text
TransferNotificationService
        |
        +--> RecipientResolver
        |
        +--> NotificationTemplateResolver
        |
        +--> NotificationAdapter
```

### Frontend

The frontend does not own notification delivery.

It may display confirmation that the transfer action succeeded.

It must not claim that an external email/SMS was delivered unless delivery confirmation is actually part of the contract.

---

## 5. Notification Trigger Events

Notification events should be explicitly defined and stable.

Conceptual event types:

```text
TRANSFER_SUBMITTED

MANAGER_APPROVAL_REQUIRED
MANAGER_APPROVED
MANAGER_REJECTED

HR_APPROVAL_REQUIRED
HR_APPROVED
HR_REJECTED

DOWNSTREAM_PROCESSING_STARTED
DOWNSTREAM_ACTION_REQUIRED

TRANSFER_COMPLETED
```

Only events required by `transfer-completion-notification.spec.md` should be implemented.

The plan must not create additional business notifications based solely on technical convenience.

---

## 6. Event-to-Recipient Mapping

Notifications must resolve recipients from authoritative user/employee information.

Conceptually:

| Event                      | Potential Recipient                      |
| -------------------------- | ---------------------------------------- |
| Transfer submitted         | Employee                                 |
| Manager action required    | Employee's Manager                       |
| Manager approved           | Employee and/or HR                       |
| Manager rejected           | Employee                                 |
| HR action required         | Authorised HR stakeholder                |
| HR approved                | Employee                                 |
| HR rejected                | Employee                                 |
| Downstream action required | Relevant operational team where required |
| Transfer completed         | Employee                                 |

The exact recipient set for each event is a business decision controlled by the specification.

This table represents the technical mapping approach only and must be adjusted to match the approved spec.

---

## 7. Recipient Resolution

### Employee

Resolve from:

```text
transfer_request.employee_id
        ↓
employee
        ↓
portal/contact identity
```

### Manager

Resolve through:

```text
transfer request
      ↓
employee
      ↓
manager_employee_id
      ↓
manager employee/user
```

### HR

Resolve through the existing role/permission or assignment model defined by the approval workflow.

### Downstream Teams

Payroll, IT or Facilities recipients must come from approved application configuration/reference data or an existing notification routing mechanism.

Email addresses or other destinations should not be hardcoded into workflow logic.

---

## 8. Notification Channel Strategy

The feature should reuse the notification channel(s) already approved by the project architecture.

Potential channels may include:

```text
Email
In-Portal Notification
SMS
```

but the implementation must only use channels explicitly established in the specification/project context.

If only email is required for the assessment, additional channels are not introduced.

No new third-party notification vendor should be introduced without architectural/security review.

---

## 9. Delivery Integration

Vendor/platform-specific notification delivery should be hidden behind an adapter.

Conceptually:

```text
TransferNotificationService
        |
        v
NotificationAdapter
        |
        v
Existing Notification Provider
```

The transfer feature therefore requests:

```text
send(notification)
```

rather than knowing how SMTP, an email API or another delivery mechanism works internally.

This keeps transfer-domain logic independent from notification infrastructure.

---

## 10. Notification Payload Model

The internal notification request may contain:

```text
NotificationRequest
-------------------
event_type
transfer_request_id
recipient
template_key
template_data
correlation_id
```

`template_data` must contain only the minimum information necessary to render the approved notification.

The notification layer should not receive the complete employee or transfer database entity by default.

---

## 11. Template Strategy

Notification content should use controlled templates rather than dynamically concatenating arbitrary business messages across service code.

Conceptually:

```text
TRANSFER_SUBMITTED
      ↓
transfer-submitted template
```

```text
MANAGER_APPROVAL_REQUIRED
      ↓
manager-approval-required template
```

```text
TRANSFER_COMPLETED
      ↓
transfer-completed template
```

Templates should use approved business wording.

The Technical Plan does not invent notification copy if the specification/requirement does not provide it.

---

## 12. Data Included in Notifications

Depending on the approved specification, safe contextual information may include:

- transfer request number;
- current transfer status;
- effective date;
- proposed department/location/job position where necessary;
- action required;
- portal link/reference.

Notifications should avoid unnecessary PII.

For example, a notification to Payroll does not automatically require every personal field stored on the employee record.

Data minimisation applies per recipient and purpose.

---

## 13. Security of Notification Links

If notifications contain links back to the portal, the link must not itself grant access.

Example:

```text
https://portal/.../transfer/TR-123
```

The portal still requires authentication and authorization.

Transfer information must not be encoded into unsecured query-string parameters where it could expose sensitive employee data.

A transfer/request identifier is treated as an identifier, not authorization.

---

## 14. Notification Delivery Timing

Notifications are triggered after the relevant business transition is successfully committed.

Conceptually:

```text
BEGIN

apply workflow state change

COMMIT

trigger notification
```

This avoids notifying users about a state change that later rolls back.

If the project uses an existing reliable event/outbox mechanism, that approved mechanism should be reused.

---

## 15. Synchronous vs Asynchronous Delivery

Notification delivery should preferably not block the core transfer request/approval operation when an approved asynchronous mechanism already exists.

Conceptually:

```text
Business Operation
      ↓
Persist Success
      ↓
Queue / Trigger Notification
      ↓
Return Business Response
```

rather than:

```text
Business Operation
      ↓
Call Email Provider
      ↓
Wait
      ↓
Persist / Return
```

A slow notification provider should not unnecessarily make the core employee transfer workflow unavailable.

However, a new queue/broker must not be introduced solely for this feature without ADR/architecture review.

If the current project has no async mechanism, the assessment implementation must follow the approved architecture rather than inventing infrastructure.

---

## 16. Notification Persistence / Audit

If the project requires durable delivery tracking, a logical notification record may be used:

```text
transfer_notifications
----------------------
id
transfer_request_id
event_type
recipient_type
recipient_reference
channel
status
attempt_count
created_at
sent_at
last_attempt_at
last_error_code
```

Possible statuses:

```text
PENDING
SENT
FAILED
```

This table should be introduced only if required for delivery traceability/retry.

If the existing notification system already provides delivery/audit tracking, it should be reused instead of creating duplicate persistence.

---

## 17. Notification Idempotency

The same workflow transition must not unintentionally generate duplicate notifications.

Example risk:

```text
Manager approval succeeds
        ↓
Notification trigger retried
        ↓
Employee receives same message multiple times
```

A stable idempotency key may logically derive from:

```text
transfer_request_id
+
event_type
+
workflow_action_id
```

or another approved stable event identifier.

The exact strategy depends on the existing notification platform.

---

## 18. Notification Failure Handling

A notification failure must be distinguishable from a transfer workflow failure.

Example:

```text
Manager Approval = SUCCESS
Employee Email = FAILED
```

The system must not report:

```text
Manager Approval = FAILED
```

solely because notification delivery failed, unless the approved business contract explicitly couples the two.

The notification failure should instead be recorded and handled according to the delivery retry/support policy.

---

## 19. Retry Strategy

Where notification delivery supports retry:

```text
Send
 |
 +--> Success → SENT
 |
 +--> Transient Failure
 |       ↓
 |     Retry
 |
 +--> Retry Exhausted
         ↓
       FAILED
```

Retries must be bounded.

The exact:

- retry count;
- delay;
- backoff strategy;

should use existing platform standards or approved configuration.

Do not introduce infinite retries.

---

## 20. Permanent Failure

Examples may include:

- invalid recipient destination;
- missing recipient mapping;
- unsupported notification channel;
- invalid template configuration.

These should not be repeatedly retried as if they were transient network failures.

The failure should be recorded and surfaced through the appropriate operational mechanism.

---

## 21. Missing Recipient Handling

If a required recipient cannot be resolved:

```text
Manager Action Required
        ↓
No manager identity/contact found
```

the system must not silently mark the notification as successfully sent.

It should:

- record the resolution failure;
- avoid attempting delivery to an invalid destination;
- expose operational evidence for investigation;
- preserve the transfer workflow state.

If missing approver data also blocks the business workflow itself, that concern belongs to the approval workflow rather than being solved only by notification logic.

---

## 22. Database / Transaction Boundary

Business-state changes and external notification delivery should not be placed into one database transaction that spans an external provider call.

Bad pattern:

```text
BEGIN DATABASE TRANSACTION

update transfer
call external email provider
wait for provider

COMMIT
```

This increases transaction duration and couples database consistency to external availability.

Preferred conceptual boundary:

```text
Persist business transition
        ↓
Commit
        ↓
Create/trigger notification work
        ↓
Attempt external delivery
```

Where reliable message publication is required, an approved outbox/event mechanism may be appropriate.

---

## 23. Integration with Transfer Request

After a transfer is successfully submitted, notification handling may generate the event defined by the specification.

Example:

```text
TRANSFER_SUBMITTED
```

and/or:

```text
MANAGER_APPROVAL_REQUIRED
```

The transfer request service does not compose vendor-specific email logic.

It invokes/emits only the transfer notification event.

---

## 24. Integration with Approval Workflow

Approval transitions may produce events such as:

```text
MANAGER_APPROVED
MANAGER_REJECTED
HR_APPROVAL_REQUIRED
HR_APPROVED
HR_REJECTED
```

The event should be generated from the successfully persisted action/state transition.

This preserves traceability:

```text
Approval Action
      ↓
Workflow History
      ↓
Notification Event
```

---

## 25. Integration with Downstream Orchestration

Downstream orchestration may generate notifications defined by the spec, such as:

```text
DOWNSTREAM_PROCESSING_STARTED
TRANSFER_COMPLETED
```

Technical retry failures should not automatically become employee notifications.

For example:

```text
IT API timeout attempt 1/3
```

should remain an internal operational detail unless the business explicitly requires employee visibility.

---

## 26. Integration with Status Tracking

Status tracking remains the authoritative portal view for progress.

Notifications provide proactive communication but do not replace that status view.

Conceptually:

```text
Transfer State
    |
    +--> Status Tracking
    |
    +--> Notification
```

Both consume the same underlying lifecycle state.

Neither should independently create an alternative version of transfer progress.

---

## 27. Privacy and PII

Notifications can expose employee information outside the core portal, so data minimisation is particularly important.

Controls:

- only required employee information included;
- sensitive fields excluded;
- recipient identity validated;
- no full transfer request object passed into templates;
- no credentials/secrets in notification content;
- avoid sensitive details in notification subject lines where unnecessary;
- notification logs must not store full rendered content where that would duplicate PII;
- portal links remain authenticated.

---

## 28. Logging

Safe events may include:

```text
transfer_notification_created
transfer_notification_sent
transfer_notification_failed
transfer_notification_retry
transfer_notification_recipient_resolution_failed
```

Safe metadata may include:

```text
notification_id
transfer_request_id
event_type
channel
status
attempt_count
```

Avoid logging:

```text
full employee record
full notification body
authentication tokens
provider credentials
sensitive employee attributes
```

---

## 29. External Provider Error Handling

External responses must be treated as untrusted.

Common conditions:

### Provider Timeout

- record failed attempt;
- apply retry policy where permitted.

### Provider 5xx / Temporary Failure

- classify as transient where appropriate;
- retry according to bounded policy.

### Invalid Recipient

- mark permanent failure;
- do not repeatedly retry.

### Invalid Authentication / Configuration

- record operational failure;
- do not expose credentials/configuration to the portal user.

### Unknown Provider Response

Do not assume delivery success.

Treat according to safe failure semantics.

---

## 30. Observability

Operational metrics may include:

```text
notifications_created
notifications_sent
notifications_failed
notification_retry_count
notification_delivery_duration
```

Where available, monitoring should distinguish:

```text
event_type
channel
result
```

without introducing high-cardinality or sensitive employee labels.

---

## 31. Testing Approach

Tests derive from:

`.ai-context/specs/transfer-completion-notification.spec.md`

and expand into:

`.ai-context/test_cases/transfer-completion-notification.test_cases.md`

Expected coverage includes:

- submission triggers required notification event;
- correct manager recipient resolved;
- correct HR recipient resolved;
- employee receives approved/rejected notification where required;
- completed transfer triggers completion notification;
- notification generated only after persisted business transition;
- failed business transition does not generate success notification;
- notification provider timeout handled safely;
- transient failure follows retry policy;
- retry is bounded;
- duplicate trigger does not produce duplicate delivery where idempotency is required;
- permanent recipient failure is not endlessly retried;
- missing recipient resolution handled safely;
- notification failure does not incorrectly roll back transfer workflow;
- only required employee information appears in notification payload;
- unauthenticated portal link still requires authentication;
- provider credentials/tokens are never logged;
- employee PII is not unnecessarily logged.

Tests must be generated and confirmed RED before production implementation.

---

## Rate-Limit Decision

Constitution §5 requires every new or changed endpoint to carry an explicit rate-limit decision in its plan.

**None.** API01 is an authenticated, relationship-gated read. API02 is a privileged operational endpoint (`transfer.orchestrate`) whose duplicate calls are made idempotent by the plan's notification-idempotency rule.

Recorded as a decision, not an omission; the project-wide table is `.ai-context/api-contracts.md` §7. If a limiter is ever needed it would be shared and Redis-backed, which constitution §1 permits for rate limiting.

---

## 32. Constitution Check

- [x] Existing application architecture is reused.
- [x] No new notification vendor introduced without review.
- [x] No new datastore introduced unless delivery persistence is approved.
- [x] No new queue/message broker introduced without ADR where required.
- [x] Notification delivery is separated from transfer business-state authority.
- [x] Test-first discipline is followed.
- [x] Existing authentication/security controls remain in force for portal links.
- [x] Employee PII is minimised in messages and logs.
- [x] Secrets/provider credentials are never stored in spec/plan/task artefacts.
- [x] External failures are handled explicitly.
- [x] Retries are bounded.
- [x] Idempotency is considered for duplicate event delivery.
- [x] Architecture documentation will reflect final notification integration.

---

## 33. Architecture Documentation Update

After plan review, `.ai-context/architecture.md` must be updated with the final approved:

- transfer lifecycle → notification trigger flow;
- notification service boundary;
- notification adapter/integration point;
- recipient-resolution model;
- notification channel(s);
- async/sync delivery decision;
- retry/idempotency approach;
- notification persistence, if any;
- security/privacy boundaries.

The architecture document should reference any ADR created for newly introduced messaging/provider infrastructure.

---

## 34. ADR Assessment

### No ADR Required

No ADR is required if the implementation:

- reuses the existing notification mechanism;
- reuses the current provider/channel;
- introduces no new datastore;
- introduces no new messaging infrastructure.

### ADR Candidate — New Notification Provider

An ADR is required if the project introduces or replaces a major notification platform/provider.

### ADR Candidate — New Async Messaging

An ADR may be required if a new:

- Kafka topic;
- queue;
- broker;
- outbox infrastructure;

is introduced specifically to guarantee notification delivery.

### ADR Candidate — Notification Service

Introducing a dedicated notification microservice where none currently exists is also a significant architectural decision and should not happen implicitly.

---

## 35. Explicitly Deferred

This feature does not introduce:

- new notification vendor unless explicitly approved;
- mobile push notification;
- SMS unless required by the specification;
- employee-configurable notification preferences;
- unsubscribe/preferences centre;
- marketing communications;
- real-time transfer status streaming;
- notification content authoring UI;
- generic enterprise notification platform;
- manual resend dashboard;
- business workflow rollback because of notification failure;
- unlimited automatic retries;
- exposure of low-level Payroll/IT/Facilities errors to employees.

These are separate requirements/architecture concerns.

---

## 36. Dependencies

### Transfer Request

Depends on transfer lifecycle events originating from:

`.ai-context/plans/employee-transfer-request.plan.md`

### Approval Workflow

Depends on persisted approval/rejection actions from:

`.ai-context/plans/transfer-approval-workflow.plan.md`

### Downstream Orchestration

Depends on downstream completion/state changes from:

`.ai-context/plans/transfer-downstream-orchestration.plan.md`

### User / Employee Data

Recipient resolution depends on valid:

- employee identity;
- manager relationship;
- HR role/assignment;
- supported contact information.

### Notification Infrastructure

Requires the existing approved notification provider/mechanism or an explicitly reviewed replacement.

---

## 37. Sequencing

1. Finalise notification events and recipient mapping from the approved specification.
2. Identify and confirm the existing notification mechanism/provider.
3. Define transfer notification service boundary.
4. Implement recipient-resolution logic.
5. Implement controlled notification templates/template mapping.
6. Implement notification adapter over the approved delivery mechanism.
7. Implement transfer-submission notification trigger(s).
8. Implement manager-action notification trigger.
9. Implement manager approval/rejection notifications.
10. Implement HR-action notification trigger.
11. Implement HR approval/rejection notifications.
12. Implement downstream/completion notifications required by the spec.
13. Add notification persistence/audit only if required.
14. Implement duplicate/idempotency protection where applicable.
15. Implement provider timeout/error handling.
16. Implement bounded retry behaviour where applicable.
17. Implement safe operational logging/metrics.
18. Integrate notification triggers with persisted transfer lifecycle changes.
19. Generate and execute spec-derived tests RED → GREEN.
20. Validate privacy, PII, recipient and authenticated-link handling.
21. Validate notification failure does not corrupt transfer state.
22. Update `.ai-context/architecture.md` with final notification integration.
23. Create ADR if new notification/messaging infrastructure is introduced.
24. Generate `transfer-completion-notification.tasks.md`.

---

---

# Revision R2 — Stakeholder Access to the Confirmation (2026-09-18)

Derived from .ai-context/specs/transfer-completion-notification.spec.md v1.2.

## What changed

The completion confirmation is readable by the subject employee **and** by that employee's own
organisational stakeholders — Reporting Manager, Assigned HR, department HR Vice President and an
organisation-level authority — and by nobody else (BR-034, BUS-RULE-030).

Nothing about **when** a confirmation exists changes. A notification remains a consequence of a
committed COMPLETED state and can never produce one; the status and the outstanding-activity count
must still both agree; the unique (transfer_request_id, event_type) constraint still makes
reprocessing idempotent; and a notification failure still never reverts a completed transfer.

## Access delta

```text
findByRequestIdWithRelations(requestId)
   → the transfer  +  the subject employee's EmployeeRelationFacts
                      (one query, joining employee_org_assignments)
findViewerByPortalUserId(portalUserId)
   → the viewer's employeeId and roles

service: resolveAccessBasis(viewer, facts)
   → a basis  → assertCompleted(...) → confirmation, with accessBasis
   → null     → 403
```

`findOwnedByRequestId` and `requestExists` are removed. They existed to distinguish "not yours" from
"does not exist" after an ownership lookup missed; the shared decision answers both questions
directly, so keeping them would have left two descriptions of one rule.

### Authorisation precedes the completion check

This ordering is the security-relevant part of the change. Deciding authorisation **before**
evaluating completion means an unauthorised caller receives 403 and cannot learn from a 409
whether the transfer completed. v1.1 could not leak this because only the owner ever got past the
ownership lookup; with a wider stakeholder set the ordering has to be explicit, and a test asserts
it.

## Contract delta

`accessBasis` is added to the API01 response. API02 — the operational notification endpoint — is
unchanged: it remains a privileged system action behind transfer.orchestrate, and the
organisation-level authority does not hold that permission.

## Failure handling delta

| Condition | Response |
|---|---|
| Viewer has no relationship with the subject | 403; no confirmation content |
| Viewer has no relationship and the transfer is incomplete | 403, never 409 |
| Request does not exist | 404 |
| Transfer not completed, viewer authorised | 409, unchanged |

## Testing delta

RED-first coverage for: each stakeholder basis returning the confirmation with the correct basis; an
unrelated viewer refused with no content; and the 403-before-409 ordering.