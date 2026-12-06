# Tasks: Transfer Completion Notification

## Status

Implemented — all tasks complete, RED/GREEN evidence captured, verified against live PostgreSQL on 2026-09-16.

## Derived From

`.ai-context/plans/transfer-completion-notification.plan.md`

## Related Specification

`.ai-context/specs/transfer-completion-notification.spec.md`

> Traceability note: the plan/spec/task slug mismatch previously present here (plan ID `transfer-notification` vs. spec ID `transfer-completion-notification`) has been reconciled. All artefacts now consistently use the `transfer-completion-notification` slug.

---

## Sequence

- [x] `transfer-completion-notification.T01` — Finalise completion-notification event and employee recipient mapping
  - **Work:** Confirm the completion trigger as `TRANSFER_COMPLETED` and define the employee as the required recipient for the completion-confirmation flow.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC5`
  - **Verification:** Event/recipient mapping is explicit, stable, and contains no additional recipients not approved by the specification.

- [x] `transfer-completion-notification.T02` — Implement transfer notification service boundary
  - **Work:** Add the logical `TransferNotificationService` boundary that receives lifecycle notification requests without owning or mutating transfer workflow state.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC10`
  - **Verification:** Notification handling is invoked only after a valid persisted completion state and cannot independently mark a transfer as completed.

- [x] `transfer-completion-notification.T03` — Implement employee recipient resolution
  - **Work:** Resolve the employee recipient from the authoritative transfer request / employee identity and supported contact or portal identity data.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC9`
  - **Verification:** The correct employee is resolved and another employee cannot receive or access the confirmation.

- [x] `transfer-completion-notification.T04` — Implement controlled completion-confirmation template mapping
  - **Work:** Add the `TRANSFER_COMPLETED` template mapping and restrict template data to the approved transfer outcome fields.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC5`
  - **Verification:** Confirmation identifies the request and exposes only approved department/business unit, location, role/job position, effective date, completion status/timestamp as applicable.

- [x] `transfer-completion-notification.T05` — Implement notification adapter over the approved delivery mechanism
  - **Work:** Add a `NotificationAdapter` abstraction and connect it to the project's approved notification channel/mechanism without introducing a new vendor or broker.
  - **Acceptance:** `transfer-completion-notification.AC4`
  - **Verification:** Transfer-domain logic contains no provider-specific implementation details and successful transfer completion does not depend on optional external delivery success.

- [x] `transfer-completion-notification.T06` — Implement completion-state eligibility guard
  - **Work:** Ensure completion notification is allowed only when the transfer is already validly `COMPLETED`, with all required activities complete and non-applicable activities marked `NOT_REQUIRED`.
  - **Acceptance:** `transfer-completion-notification.AC1`, `transfer-completion-notification.AC2`, `transfer-completion-notification.AC6`, `transfer-completion-notification.AC7`, `transfer-completion-notification.AC8`
  - **API:** `transfer-completion-notification.API02`
  - **Verification:** Pending, in-progress, failed, not-started, or rejected journeys cannot generate a successful completion notification.

- [x] `transfer-completion-notification.T07` — Implement completion confirmation retrieval
  - **Work:** Implement the confirmation read path for an authorised employee after completion.
  - **Acceptance:** `transfer-completion-notification.AC3`, `transfer-completion-notification.AC5`, `transfer-completion-notification.AC9`
  - **API:** `transfer-completion-notification.API01`
  - **Verification:** Returns `200` with the approved transfer outcome only for an authorised completed transfer; applies the specified `401`, `403`, `404`, and `409` behaviours.

- [x] `transfer-completion-notification.T08` — Implement completion notification initiation
  - **Work:** Implement the completion-notification initiation behaviour after the completed state has been persisted.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC6`, `transfer-completion-notification.AC7`
  - **API:** `transfer-completion-notification.API02`
  - **Verification:** Returns `202 Accepted` with `transferStatus = COMPLETED` and `notificationStatus = PENDING` only for an eligible completed transfer.

- [x] `transfer-completion-notification.T09` — Implement duplicate/idempotent completion handling
  - **Work:** Add duplicate-trigger protection using a stable event/workflow identifier supported by the existing notification platform.
  - **Acceptance:** `transfer-completion-notification.AC10`
  - **Verification:** Reprocessing completion does not create contradictory state, corrupt confirmation state, or unintentionally send duplicate completion notifications.

- [x] `transfer-completion-notification.T10` — Implement notification failure classification and bounded retry handling
  - **Work:** Distinguish transient delivery failures from permanent failures, use bounded retries where the approved notification mechanism supports them, and preserve the completed transfer state.
  - **Acceptance:** `transfer-completion-notification.AC4`, `transfer-completion-notification.AC10`
  - **Verification:** Provider failure never changes a successfully completed transfer back to incomplete; permanent failures are not endlessly retried.

- [x] `transfer-completion-notification.T11` — Implement safe notification audit and operational logging
  - **Work:** Record sufficient completion-notification evidence and safe operational events without logging full message bodies, credentials, tokens, or unnecessary employee PII.
  - **Acceptance:** `transfer-completion-notification.AC11`
  - **Verification:** Completion can be traced by request ID, state, timestamp, event/channel/result where applicable, while privacy constraints remain satisfied.

- [x] `transfer-completion-notification.T12` — Generate and confirm RED backend tests from the specification
  - **Work:** Create backend tests for the completion eligibility rules, API contracts, authorization, idempotency, failure handling, and audit behaviour before production implementation.
  - **Acceptance:** `transfer-completion-notification.AC1`–`transfer-completion-notification.AC11`
  - **API:** `transfer-completion-notification.API01`, `transfer-completion-notification.API02`
  - **Verification:** Relevant tests fail for the expected reason before the implementation task that makes them GREEN.

- [x] `transfer-completion-notification.T13` — Generate and confirm RED frontend tests for portal completion confirmation
  - **Work:** Create frontend tests for the completed status/confirmation view, approved outcome fields, loading/error handling, and employee authorization boundaries where represented in the UI.
  - **Acceptance:** `transfer-completion-notification.AC3`, `transfer-completion-notification.AC4`, `transfer-completion-notification.AC5`, `transfer-completion-notification.AC9`
  - **Verification:** Frontend tests are present and confirmed RED before implementation.

- [x] `transfer-completion-notification.T14` — Implement frontend completion-confirmation experience
  - **Work:** Display the completed transfer state and confirmation details in the One-Point Employee Portal using the confirmation contract.
  - **Acceptance:** `transfer-completion-notification.AC3`, `transfer-completion-notification.AC4`, `transfer-completion-notification.AC5`
  - **API:** `transfer-completion-notification.API01`
  - **Verification:** The employee sees `COMPLETED` and the approved new department/business unit, location, role/job position, and effective date for the correct transfer.

- [x] `transfer-completion-notification.T15` — Run GREEN validation and cross-feature regression
  - **Work:** Execute the spec-derived tests after implementation and validate the notification flow against transfer status tracking and downstream orchestration.
  - **Acceptance:** `transfer-completion-notification.AC1`–`transfer-completion-notification.AC11`
  - **Verification:** All relevant tests pass; no completed state is possible while required downstream activity is pending/in-progress/failed/not-started.

- [x] `transfer-completion-notification.T16` — Validate security, privacy, and authenticated-link handling
  - **Work:** Verify authorization, least data exposure, portal authentication, safe logging, and absence of secrets/PII in artefacts and logs.
  - **Acceptance:** `transfer-completion-notification.AC9`, `transfer-completion-notification.AC11`
  - **Verification:** Another employee cannot access the confirmation; links do not bypass authentication; sensitive data is not exposed in logs or notification payloads.

- [x] `transfer-completion-notification.T17` — Update architecture documentation after implementation decisions are final
  - **Work:** Update `.ai-context/architecture.md` with the final notification trigger flow, service boundary, recipient-resolution model, channel, retry/idempotency approach, persistence decision, and security/privacy boundaries.
  - **Acceptance:** Supports Gate 2 documentation requirements.
  - **Verification:** Architecture documentation matches the implemented design and references any ADR created for significant infrastructure changes.

- [x] `transfer-completion-notification.T18` — Create ADR only if notification architecture introduces a significant new decision
  - **Work:** Create an ADR if implementation introduces a new notification provider, new queue/broker/outbox infrastructure, or a dedicated notification microservice.
  - **Acceptance:** Architecture/constitution compliance.
  - **Verification:** No significant architecture decision exists only implicitly in code or the plan.

---

## Test-First Execution Rule

For each implementation task:

1. Identify the mapped `AC` / `API` IDs.
2. Generate the corresponding test(s).
3. Run the test(s) and confirm **RED** for the expected missing behaviour.
4. Implement only the scoped task.
5. Re-run the same test(s) until **GREEN**.
6. Run relevant regression tests.
7. Review the task independently before moving to the next task.

Implementation must proceed one task at a time; do not ask an AI coding agent to implement the entire tasks file in one prompt.

---

## Traceability Summary

| Task | Primary Traceability           |
| ---- | ------------------------------ |
| T01  | AC4, AC5                       |
| T02  | AC4, AC10                      |
| T03  | AC4, AC9                       |
| T04  | AC4, AC5                       |
| T05  | AC4                            |
| T06  | AC1, AC2, AC6, AC7, AC8, API02 |
| T07  | AC3, AC5, AC9, API01           |
| T08  | AC4, AC6, AC7, API02           |
| T09  | AC10                           |
| T10  | AC4, AC10                      |
| T11  | AC11                           |
| T12  | AC1–AC11, API01, API02         |
| T13  | AC3, AC4, AC5, AC9             |
| T14  | AC3, AC4, AC5, API01           |
| T15  | AC1–AC11                       |
| T16  | AC9, AC11                      |
| T17  | Architecture / Gate 2          |
| T18  | ADR / Constitution             |

---

## Completion Condition

This task set is complete when:

- all mapped acceptance criteria are implemented and verified;
- required tests were generated and confirmed RED before their implementation;
- the same tests are GREEN after implementation;
- notification failure cannot corrupt transfer completion state;
- duplicate completion handling is safe;
- employee authorization and PII/privacy controls are verified;
- `.ai-context/architecture.md` reflects final design decisions;
- any required ADR has been created;
- Gate 2 evidence can trace implementation back to task IDs and acceptance-criteria IDs.

---

# Revision R2 — Stakeholder Access to the Confirmation (2026-09-18)

Derived from transfer-completion-notification.spec.md v1.2 and
transfer-completion-notification.plan.md "Revision R2".

## transfer-completion-notification.T13 — Relationship-based access to the confirmation

**Objective**

Apply the shared access decision to the completion confirmation.

**Scope**

- `findByRequestIdWithRelations(requestId)` returns the transfer **and** the subject employee's
  relation facts in one query.
- `findViewerByPortalUserId` resolves the viewer's employee id and roles.
- `findOwnedByRequestId` and `requestExists` are removed: they existed only to distinguish "not
  yours" from "does not exist" after an ownership lookup missed, which the shared decision answers
  directly.
- `accessBasis` is added to the confirmation.
- API02 is unchanged and stays behind transfer.orchestrate; the organisation-level authority does
  not hold that permission.

- **Acceptance Mapping** — AC9, AC12
- **Spec Test Mapping** — UT15, and employee-data-access-control.UT12

## transfer-completion-notification.T14 — Authorisation precedes the completion check

**Objective**

Ensure an unauthorised caller cannot infer completion state from the response.

**Scope**

Take the access decision **before** evaluating the transfer's completion state, so an unauthorised
caller receives 403 and never a 409.

- **Acceptance Mapping** — AC9
- **Spec Test Mapping** — UT16
- **Done when** an unrelated viewer asking about an incomplete transfer receives 403, and an
  authorised viewer asking about an incomplete transfer still receives 409.

## Unchanged by R2

A notification remains a consequence of a committed COMPLETED state and can never produce one; the
recorded status and the outstanding-activity count must both agree; the unique
(transfer_request_id, event_type) constraint keeps reprocessing idempotent; and a notification
failure never reverts a completed transfer. Their tests remain green.