# Test Cases: Transfer Status Tracking

## Test Case Set ID

`transfer-status-tracking`

## Derived From

- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/plans/transfer-status-tracking.plan.md`
- `.ai-context/tasks/transfer-status-tracking.tasks.md`

## Source Status Warning

> **Superseded 2026-12-06.** The source specification is now **Approved v1.2**; its Gate 1 questions were answered on 2026-09-16. The warning below is retained as history — the decision-dependent scenarios in this file are no longer conditional.

The source specification is **Draft v1.0** and contains unresolved Gate 1 decisions around presentation detail, downstream visibility, rejection/failure wording, timestamps, history retention, SLA information, and applicability rules.

This test file therefore:

- preserves `transfer-status-tracking.UT01` through `UT15`;
- follows the exact API paths and exceptions defined by the specification;
- treats status tracking as strictly **read-only**;
- uses the existing transfer request, approval history, and downstream activity data as authoritative sources;
- does not create or assume a separate status datastore;
- does not invent employee-facing statuses, stage labels, technical failure wording, retry details, or SLA behaviour;
- marks unresolved presentation/business decisions as `BLOCKED / DECISION REQUIRED`.

## Core Invariants

1. Status tracking never changes transfer workflow state.
2. An employee can view only their own transfer requests.
3. The backend composes the employee-safe status view; the frontend does not reconstruct workflow rules from raw database states.
4. `employee_transfer_requests.status` is the authoritative overall status.
5. Approval progress comes from approval history.
6. Downstream progress comes from downstream activities where available.
7. Missing downstream rows before orchestration begins are normal.
8. `NOT_REQUIRED` is not outstanding work.
9. `REJECTED` must not look like normal processing is continuing.
10. `COMPLETED` must have no required pending action.
11. Unknown/internal-only states must not leak directly to employees.
12. Reads must be bounded and avoid N+1 query behaviour.

---

# 1. Spec-Derived Test Cases

| Test ID                         | Maps to AC | Primary Tasks                     | Scenario                                     | Expected                                                    |
| ------------------------------- | ---------- | --------------------------------- | -------------------------------------------- | ----------------------------------------------------------- |
| `transfer-status-tracking.UT01` | AC1        | T03, T04, T15, T17                | Employee has submitted requests              | Employee's requests and statuses are returned               |
| `transfer-status-tracking.UT02` | AC2        | T01, T05, T13, T14, T16, T18      | Employee opens a request                     | Latest overall status is returned                           |
| `transfer-status-tracking.UT03` | AC3        | T01, T07, T13, T14, T16, T18      | Request contains multiple journey stages     | Correct state returned for each applicable stage            |
| `transfer-status-tracking.UT04` | AC4        | T01, T06, T07, T08, T14, T16      | Manager approval pending                     | Manager shown as pending stakeholder                        |
| `transfer-status-tracking.UT05` | AC5        | T01, T06, T07, T08, T14, T16      | Manager approved; HR pending                 | Manager completed; HR pending                               |
| `transfer-status-tracking.UT06` | AC6        | T01, T06, T07, T14, T16           | HR completes final required approval         | Approval stages shown completed                             |
| `transfer-status-tracking.UT07` | AC7        | T08, T09, T10, T13, T14, T16, T18 | Downstream activities processing             | Applicable pending stakeholder activities returned          |
| `transfer-status-tracking.UT08` | AC8        | T01, T06, T07, T11, T14, T16      | Manager rejects transfer                     | Overall status `REJECTED`                                   |
| `transfer-status-tracking.UT09` | AC8        | T01, T06, T07, T11, T14, T16      | HR rejects transfer                          | Overall status `REJECTED`                                   |
| `transfer-status-tracking.UT10` | AC9        | T01, T08, T10, T12, T14, T16      | All required activities complete             | Overall status `COMPLETED`; no pending action               |
| `transfer-status-tracking.UT11` | AC10       | T01, T09, T10, T12, T14, T16      | Payroll not applicable                       | Payroll not represented as pending                          |
| `transfer-status-tracking.UT12` | AC11       | T02, T13, T14, T17, T19           | Employee requests another employee's request | Access denied; data not returned                            |
| `transfer-status-tracking.UT13` | AC12       | T05, T15, T16, T17, T18, T19      | Employee attempts status modification        | Status cannot be modified through tracking                  |
| `transfer-status-tracking.UT14` | AC3        | T01, T07, T14, T16, T18           | Stage has not started                        | Stage represented as `NOT_STARTED`                          |
| `transfer-status-tracking.UT15` | AC7        | T09, T10, T12, T13, T14, T16, T18 | Applicable downstream stage fails            | Failed stage represented without journey becoming completed |

---

# 2. Overall Status Mapping Coverage

## transfer-status-tracking.TC-MAP-01 — SUBMITTED

- **Maps to:** AC2, AC3
- **Tasks:** T01, T07
- **Expected:** employee-facing overall status is `SUBMITTED`; future stages are not falsely pending.

## transfer-status-tracking.TC-MAP-02 — PENDING_MANAGER_APPROVAL

- **Maps to:** AC2, AC4
- **Tasks:** T01, T07, T08
- **Expected:** Manager Review = `PENDING`; pending stakeholder = Manager.

## transfer-status-tracking.TC-MAP-03 — PENDING_HR_APPROVAL

- **Maps to:** AC2, AC5
- **Expected:** Manager Review = `COMPLETED`; HR Validation = `PENDING`; pending stakeholder = HR.

## transfer-status-tracking.TC-MAP-04 — APPROVED

- **Maps to:** AC2, AC6
- **Expected:** required approval stages completed and no longer shown as pending Manager/HR approval.

## transfer-status-tracking.TC-MAP-05 — IN_PROGRESS

- **Maps to:** AC2, AC7
- **Expected:** applicable downstream stages reflect their actual business-safe states.

## transfer-status-tracking.TC-MAP-06 — COMPLETED

- **Maps to:** AC2, AC9
- **Expected:** all required stages completed; no pending stakeholder action.

## transfer-status-tracking.TC-MAP-07 — REJECTED

- **Maps to:** AC2, AC8
- **Expected:** overall status `REJECTED`; later unstarted stages are not shown as actively pending.

## transfer-status-tracking.TC-MAP-08 — Unknown internal status

- **Maps to:** AC2, AC3
- **Tasks:** T01, T16, T18
- **Expected:** raw unknown database/internal value is not exposed.
- **And:** controlled fallback/error behaviour follows project conventions.
- **And:** integrity issue is logged using non-sensitive identifiers.

## transfer-status-tracking.TC-MAP-09 — Central mapping consistency

- **Maps to:** AC2–AC10
- **Tasks:** T01
- **Expected:** backend uses one central approved mapping rather than conflicting mappings across controllers/UI components.

---

# 3. Stage-State Mapping Coverage

Approved stage states:

`NOT_STARTED`, `PENDING`, `COMPLETED`, `FAILED`, `NOT_REQUIRED`.

## transfer-status-tracking.TC-STAGE-01 — NOT_STARTED

- **Maps to:** AC3
- **Expected:** stage shown as not started, not pending.

## transfer-status-tracking.TC-STAGE-02 — PENDING

- **Maps to:** AC3, AC7
- **Expected:** stage shown as outstanding where applicable.

## transfer-status-tracking.TC-STAGE-03 — COMPLETED

- **Maps to:** AC3
- **Expected:** completed stage distinguishable from pending/not-started.

## transfer-status-tracking.TC-STAGE-04 — FAILED

- **Maps to:** AC3, AC7
- **Expected:** failed applicable stage represented safely; journey not falsely completed.

## transfer-status-tracking.TC-STAGE-05 — NOT_REQUIRED

- **Maps to:** AC3, AC10
- **Expected:** stage is not treated as outstanding work.

## transfer-status-tracking.TC-STAGE-06 — Unknown internal stage state

- **Maps to:** AC3
- **Tasks:** T01, T16
- **Expected:** internal-only/raw value does not leak to employee response.

---

# 4. Employee Ownership and Authorization

## transfer-status-tracking.TC-AUTH-01 — Employee views own request

- **Maps to:** AC11
- **Tasks:** T02
- **Expected:** ownership validation passes.

## transfer-status-tracking.TC-AUTH-02 — Employee views another employee's request

- **Maps to:** AC11
- **Tasks:** T02, T19
- **Expected:** access denied; no transfer/journey data returned.

## transfer-status-tracking.TC-AUTH-03 — Unauthenticated detail request

- **Maps to:** AC11
- **Expected:** `401 Authentication required`.

## transfer-status-tracking.TC-AUTH-04 — Request-ID enumeration

- **Maps to:** AC11
- **Tasks:** T02, T19
- **Expected:** changing request ID cannot disclose another employee's request.

## transfer-status-tracking.TC-AUTH-05 — Ownership enforced server-side

- **Maps to:** AC11
- **Expected:** frontend route/button restrictions are not relied upon for authorization.

## transfer-status-tracking.TC-AUTH-06 — Internal approver identity not exposed unnecessarily

- **Maps to:** AC11
- **Tasks:** T06, T19
- **Expected:** employee response does not expose internal user IDs/emails/security metadata unless explicitly approved.

---

# 5. API02 — Employee Transfer History

**Contract:** `GET /api/v1/internal-transfers`

## transfer-status-tracking.TC-API02-01 — One request

- **Maps to:** AC1
- **Tasks:** T03, T04
- **Expected:** `200 OK` with exactly the authenticated employee's request.

## transfer-status-tracking.TC-API02-02 — Multiple requests

- **Maps to:** AC1
- **Expected:** all available requests for authenticated employee returned.

## transfer-status-tracking.TC-API02-03 — Empty history

- **Maps to:** AC1
- **Tasks:** T03, T04, T17
- **Expected:** `200 OK` with `requests: []`; not treated as server error.

## transfer-status-tracking.TC-API02-04 — Another employee's requests excluded

- **Maps to:** AC1, AC11
- **Tasks:** T03, T19
- **Expected:** response contains no request belonging to another employee.

## transfer-status-tracking.TC-API02-05 — Required response fields

- **Maps to:** AC1
- **Expected each request contains only contract fields:** requestId, proposedDepartment, proposedLocation, proposedRole, effectiveDate, overallStatus.

## transfer-status-tracking.TC-API02-06 — Current status included

- **Maps to:** AC1, AC2
- **Expected:** summary uses latest authoritative overall status.

## transfer-status-tracking.TC-API02-07 — Unauthenticated

- **Maps to:** AC1
- **Expected:** `401` with `{ "message": "Authentication required" }`.

## transfer-status-tracking.TC-API02-08 — Read-only history request

- **Maps to:** AC12
- **Tasks:** T15
- **Expected:** no transfer, approval, or downstream state is mutated.

---

# 6. API01 — Transfer Status Detail

**Contract:** `GET /api/v1/internal-transfers/{requestId}/status`

## transfer-status-tracking.TC-API01-01 — Success

- **Maps to:** AC2, AC3
- **Tasks:** T05–T14
- **Expected:** `200 OK` containing requestId, overallStatus, pendingActions, and stages according to the spec contract.

## transfer-status-tracking.TC-API01-02 — Unauthenticated

- **Maps to:** AC11
- **Expected:** `401`
- **Body:** `{ "message": "Authentication required" }`

## transfer-status-tracking.TC-API01-03 — Unauthorised

- **Maps to:** AC11
- **Expected:** `403`
- **Body:** `{ "message": "You are not authorised to view this transfer request" }`
- **And:** no other employee data returned.

## transfer-status-tracking.TC-API01-04 — Request not found

- **Expected:** `404`
- **Body:** `{ "message": "Transfer request not found" }`

## transfer-status-tracking.TC-API01-05 — Read-only endpoint

- **Maps to:** AC12
- **Tasks:** T05, T15
- **Expected:** request/approval/downstream tables remain unchanged after read.

## transfer-status-tracking.TC-API01-06 — No raw workflow objects

- **Maps to:** AC11, AC12
- **Tasks:** T13, T19
- **Expected:** response contains employee-safe view model rather than raw DB entities.

---

# 7. Approval History Composition

## transfer-status-tracking.TC-APR-01 — Manager pending

- **Maps to:** AC4
- **Tasks:** T06, T07, T08
- **Expected:** Manager stage pending and Manager is pending stakeholder.

## transfer-status-tracking.TC-APR-02 — Manager complete, HR pending

- **Maps to:** AC5
- **Expected:** Manager completed; HR pending; HR is pending stakeholder.

## transfer-status-tracking.TC-APR-03 — Both approvals complete

- **Maps to:** AC6
- **Expected:** both approval stages completed; no Manager/HR pending action.

## transfer-status-tracking.TC-APR-04 — Manager rejected

- **Maps to:** AC8
- **Tasks:** T06, T07, T11
- **Expected:** overall `REJECTED`; subsequent stages not actively pending.

## transfer-status-tracking.TC-APR-05 — HR rejected

- **Maps to:** AC8
- **Expected:** Manager may remain completed; HR journey ends in rejection; later stages not actively pending.

## transfer-status-tracking.TC-APR-06 — Missing approval history while overall state implies completed stage

- **Tasks:** T06, T16
- **Expected:** do not fabricate approval event.
- **And:** safest valid current representation returned or controlled error/fallback per project convention.
- **And:** integrity issue logged safely.

## transfer-status-tracking.TC-APR-07 — Invalid/corrupt approval history

- **Tasks:** T06, T16
- **Expected:** raw/corrupt data not exposed; no false completed event fabricated.

## transfer-status-tracking.TC-APR-08 — Approval timestamps not invented

- **Tasks:** T06
- **Expected:** timestamp shown only when source data and approved presentation rules support it.

---

# 8. Pending Stakeholder Derivation

## transfer-status-tracking.TC-PEND-01 — Manager pending

- **Maps to:** AC4
- **Tasks:** T08
- **Expected:** pendingActions identifies Manager.

## transfer-status-tracking.TC-PEND-02 — HR pending

- **Maps to:** AC5
- **Expected:** pendingActions identifies HR.

## transfer-status-tracking.TC-PEND-03 — Multiple downstream teams pending

- **Maps to:** AC7
- **Tasks:** T08, T10
- **Expected:** all applicable currently outstanding teams can be represented without duplicate/contradictory entries.

## transfer-status-tracking.TC-PEND-04 — NOT_REQUIRED team

- **Maps to:** AC10
- **Expected:** not included as pending.

## transfer-status-tracking.TC-PEND-05 — Completed transfer

- **Maps to:** AC9
- **Expected:** `pendingActions` empty.

## transfer-status-tracking.TC-PEND-06 — Rejected transfer

- **Maps to:** AC8
- **Expected:** no later unstarted stakeholder represented as actively pending.

---

# 9. Downstream Activity Retrieval

## transfer-status-tracking.TC-DOWN-01 — No downstream rows before orchestration

- **Maps to:** AC3, AC7
- **Tasks:** T09
- **Expected:** absence treated as normal; applicable future stages represented according to approved mapping, not as database error.

## transfer-status-tracking.TC-DOWN-02 — Pending activity

- **Maps to:** AC7
- **Expected:** pending stage and stakeholder visible.

## transfer-status-tracking.TC-DOWN-03 — Completed activity

- **Maps to:** AC7
- **Expected:** stage shown completed.

## transfer-status-tracking.TC-DOWN-04 — Failed activity

- **Maps to:** AC7
- **Expected:** stage represented as failed/business-safe state; overall not `COMPLETED`.

## transfer-status-tracking.TC-DOWN-05 — NOT_REQUIRED activity

- **Maps to:** AC10
- **Expected:** not outstanding.

## transfer-status-tracking.TC-DOWN-06 — Multiple concurrent pending activities

- **Maps to:** AC7
- **Tasks:** T10
- **Expected:** multiple pending teams represented accurately.

## transfer-status-tracking.TC-DOWN-07 — Mixed states

- **Maps to:** AC7, AC9, AC10
- **Given:** one completed, one pending, one failed, one not-required
- **Expected:** each stage represented independently; overall not falsely completed.

## transfer-status-tracking.TC-DOWN-08 — Internal technical fields hidden

- **Tasks:** T09, T19
- **Expected:** retry_count, last_error_code, raw payload, credentials/tokens not returned.

---

# 10. Rejected Journey Presentation

## transfer-status-tracking.TC-REJ-01 — Manager rejection

- **Maps to:** AC8
- **Tasks:** T11
- **Expected:** `overallStatus = REJECTED`.

## transfer-status-tracking.TC-REJ-02 — HR rejection

- **Maps to:** AC8
- **Expected:** `overallStatus = REJECTED`.

## transfer-status-tracking.TC-REJ-03 — Prior completed stages remain logically consistent

- **Maps to:** AC8
- **Expected:** previously completed stage may remain completed where supported by history.

## transfer-status-tracking.TC-REJ-04 — Future stages not pending

- **Maps to:** AC8
- **Expected:** Organisational/Payroll/IT/Facilities future stages do not appear actively pending solely because they are in the journey model.

## transfer-status-tracking.TC-REJ-05 — Rejection reason visibility not invented

- **Tasks:** T11
- **Expected:** rejection comment/reason is not exposed unless Gate 1 explicitly approves it.

---

# 11. Completed Journey Presentation

## transfer-status-tracking.TC-COMP-01 — All required activities complete

- **Maps to:** AC9
- **Tasks:** T12
- **Expected:** overall `COMPLETED`.

## transfer-status-tracking.TC-COMP-02 — No pending stakeholder

- **Maps to:** AC9
- **Expected:** pendingActions empty.

## transfer-status-tracking.TC-COMP-03 — Required stage still PENDING

- **Maps to:** AC9
- **Expected:** must not present journey as completed.

## transfer-status-tracking.TC-COMP-04 — Required stage FAILED

- **Maps to:** AC7, AC9
- **Expected:** must not present journey as completed.

## transfer-status-tracking.TC-COMP-05 — NOT_REQUIRED does not block completion

- **Maps to:** AC9, AC10
- **Expected:** non-required stage does not create pending action.

## transfer-status-tracking.TC-COMP-06 — Completion invariant

- **Maps to:** AC9
- **Expected:** employee-facing `COMPLETED` never coexists with required pending/failed/not-started activity.

---

# 12. Status Composition Service

## transfer-status-tracking.TC-SVC-01 — Reads authoritative overall status

- **Maps to:** AC2
- **Tasks:** T13
- **Expected:** current status sourced from transfer request.

## transfer-status-tracking.TC-SVC-02 — Composes approval history

- **Maps to:** AC3–AC8
- **Expected:** approval history contributes to stage model without exposing raw records.

## transfer-status-tracking.TC-SVC-03 — Composes downstream state

- **Maps to:** AC7, AC9, AC10
- **Expected:** downstream activity records contribute business-safe states.

## transfer-status-tracking.TC-SVC-04 — No duplicate source of truth

- **Maps to:** AC2
- **Expected:** status service does not persist a separate lifecycle status.

## transfer-status-tracking.TC-SVC-05 — Missing downstream data handled

- **Expected:** valid pre-orchestration request still returns controlled status.

## transfer-status-tracking.TC-SVC-06 — Inconsistent history handled safely

- **Tasks:** T13, T16
- **Expected:** no fabricated event; controlled response/fallback and safe integrity log.

## transfer-status-tracking.TC-SVC-07 — Database failure

- **Tasks:** T13, T16
- **Expected:** controlled server error according to project conventions.
- **And:** no partial/unreliable status response is returned unless explicitly approved.

## transfer-status-tracking.TC-SVC-08 — Unknown internal status

- **Expected:** raw internal status hidden; controlled fallback/error.

## transfer-status-tracking.TC-SVC-09 — Composition is read-only

- **Maps to:** AC12
- **Expected:** service performs no workflow mutation.

---

# 13. Frontend Transfer History

## transfer-status-tracking.TC-FE-HIST-01 — Loading

- **Maps to:** AC1
- **Tasks:** T17
- **Expected:** controlled loading state.

## transfer-status-tracking.TC-FE-HIST-02 — Requests rendered

- **Maps to:** AC1
- **Expected:** API02 request summaries displayed.

## transfer-status-tracking.TC-FE-HIST-03 — Empty history

- **Maps to:** AC1
- **Expected:** controlled empty state; no false error.

## transfer-status-tracking.TC-FE-HIST-04 — API error

- **Expected:** controlled error state; no stale/foreign data shown.

## transfer-status-tracking.TC-FE-HIST-05 — Unauthenticated

- **Expected:** authentication-required behaviour; no history shown.

## transfer-status-tracking.TC-FE-HIST-06 — Selecting request opens status detail

- **Maps to:** AC1, AC2
- **Expected:** selected own request navigates/loads its detail without mutation.

---

# 14. Frontend Status Detail / Timeline

## transfer-status-tracking.TC-FE-DETAIL-01 — Loading

- **Maps to:** AC2, AC3
- **Tasks:** T18
- **Expected:** controlled loading state.

## transfer-status-tracking.TC-FE-DETAIL-02 — Overall status rendered

- **Maps to:** AC2
- **Expected:** approved employee-facing status displayed.

## transfer-status-tracking.TC-FE-DETAIL-03 — Journey stages rendered

- **Maps to:** AC3
- **Expected:** stage list/timeline reflects backend-composed model.

## transfer-status-tracking.TC-FE-DETAIL-04 — Pending actions rendered

- **Maps to:** AC4, AC5, AC7
- **Expected:** pending stakeholder/team information rendered from API response.

## transfer-status-tracking.TC-FE-DETAIL-05 — Rejected state

- **Maps to:** AC8
- **Expected:** clearly rejected; future stages not presented as actively processing.

## transfer-status-tracking.TC-FE-DETAIL-06 — Completed state

- **Maps to:** AC9
- **Expected:** completed with no pending action.

## transfer-status-tracking.TC-FE-DETAIL-07 — NOT_REQUIRED stage

- **Maps to:** AC10
- **Expected:** not displayed as pending.

## transfer-status-tracking.TC-FE-DETAIL-08 — Failed stage

- **Maps to:** AC7
- **Expected:** business-safe failed representation; no raw technical error.

## transfer-status-tracking.TC-FE-DETAIL-09 — 403

- **Maps to:** AC11
- **Expected:** no transfer data rendered.

## transfer-status-tracking.TC-FE-DETAIL-10 — 404

- **Expected:** controlled not-found state.

## transfer-status-tracking.TC-FE-DETAIL-11 — Database/server error

- **Expected:** controlled generic error; no internal details.

## transfer-status-tracking.TC-FE-DETAIL-12 — No mutation controls

- **Maps to:** AC12
- **Expected:** status UI does not provide Manager/HR/Payroll/IT/Facilities mutation actions.

---

# 15. Read-Only Behaviour

## transfer-status-tracking.TC-RO-01 — API01 GET changes nothing

- **Maps to:** AC12
- **Tasks:** T15
- **Expected:** transfer request state unchanged.

## transfer-status-tracking.TC-RO-02 — API02 GET changes nothing

- **Maps to:** AC12
- **Expected:** request history read causes no mutation.

## transfer-status-tracking.TC-RO-03 — Approval history unchanged

- **Maps to:** AC12
- **Expected:** reads do not create/update approval actions.

## transfer-status-tracking.TC-RO-04 — Downstream activities unchanged

- **Maps to:** AC12
- **Expected:** reads do not start/update downstream activities.

## transfer-status-tracking.TC-RO-05 — No approve/reject endpoint in feature

- **Maps to:** AC12
- **Expected:** tracking feature exposes only the approved GET contracts.

## transfer-status-tracking.TC-RO-06 — UI cannot manually change status

- **Maps to:** AC12
- **Expected:** no status-edit controls/actions exist in tracking UI.

---

# 16. Security and Privacy

## transfer-status-tracking.TC-SEC-01 — Authentication required

- **Maps to:** AC11
- **Tasks:** T19
- **Expected:** both APIs require authenticated employee.

## transfer-status-tracking.TC-SEC-02 — IDOR blocked

- **Maps to:** AC11
- **Expected:** manipulated request ID does not disclose another employee's transfer.

## transfer-status-tracking.TC-SEC-03 — Parameterised request-ID query

- **Tasks:** T19
- **Expected:** requestId treated as untrusted input; no SQL injection.

## transfer-status-tracking.TC-SEC-04 — No unnecessary approver PII

- **Expected:** no approver employee ID/email/internal user ID unless approved.

## transfer-status-tracking.TC-SEC-05 — No downstream technical details

- **Expected:** no last_error_code, retry_count, technical payload, credentials or tokens.

## transfer-status-tracking.TC-SEC-06 — No sensitive payload in logs

- **Tasks:** T19
- **Expected:** full request reason/employee data not dumped to logs.

## transfer-status-tracking.TC-SEC-07 — Safe unauthorized-access logging

- **Expected:** operational log uses safe identifiers/result/timestamp only.

## transfer-status-tracking.TC-SEC-08 — Safe database failure

- **Expected:** response contains no SQL, connection string, stack trace, hostname, credential, or internal schema details.

## transfer-status-tracking.TC-SEC-09 — Unknown internal enum hidden

- **Expected:** raw unsupported state never exposed.

---

# 17. Performance and Query Behaviour

## transfer-status-tracking.TC-PERF-01 — History query scoped by employee

- **Tasks:** T20
- **Expected:** query uses authenticated employee boundary.

## transfer-status-tracking.TC-PERF-02 — History ordering

- **Tasks:** T03, T20
- **Expected:** request history follows planned `created_at DESC` ordering.

## transfer-status-tracking.TC-PERF-03 — Detail uses bounded queries

- **Tasks:** T20
- **Expected:** transfer request, approval history, and downstream activities retrieved with bounded query count.

## transfer-status-tracking.TC-PERF-04 — No one-query-per-stage pattern

- **Tasks:** T20
- **Expected:** displaying eight conceptual stages does not trigger eight independent stage queries.

## transfer-status-tracking.TC-PERF-05 — Relevant indexes available/validated

- **Tasks:** T20
- **Validate where applicable:**
  - `employee_transfer_requests(employee_id)`
  - `employee_transfer_requests(employee_id, created_at)`
  - `transfer_approval_actions(transfer_request_id)`
  - `transfer_approval_actions(transfer_request_id, acted_at)`
  - `transfer_downstream_activities(transfer_request_id)`.

## transfer-status-tracking.TC-PERF-06 — No cache introduced without approval

- **Tasks:** T20, T23
- **Expected:** baseline uses PostgreSQL authoritative data without unnecessary Redis/read-model cache.

---

# 18. API Exception Matrix

| API   | Case                            | HTTP | Expected                                               |
| ----- | ------------------------------- | ---: | ------------------------------------------------------ |
| API01 | Success                         |  200 | Employee-safe status/progress                          |
| API01 | Unauthenticated                 |  401 | `Authentication required`                              |
| API01 | Unauthorised                    |  403 | `You are not authorised to view this transfer request` |
| API01 | Request not found               |  404 | `Transfer request not found`                           |
| API02 | Success including empty history |  200 | Employee's requests only                               |
| API02 | Unauthenticated                 |  401 | `Authentication required`                              |

No additional API status codes are asserted as contractual unless the specification is revised. Controlled internal failures should follow existing project conventions.

---

# 19. Decision-Dependent / Gate 1 Blocked Tests

| Test ID                              | Unresolved Decision                                                        | Status                        |
| ------------------------------------ | -------------------------------------------------------------------------- | ----------------------------- |
| `transfer-status-tracking.TC-DEC-01` | Exact employee-facing stage labels                                         | BLOCKED                       |
| `TC-DEC-02`                          | Whether all downstream teams or only pending teams are shown               | BLOCKED                       |
| `TC-DEC-03`                          | Individual stakeholder names vs roles only                                 | BLOCKED                       |
| `TC-DEC-04`                          | Rejection reason/comment visibility                                        | BLOCKED                       |
| `TC-DEC-05`                          | Exact failed-stage wording                                                 | BLOCKED                       |
| `TC-DEC-06`                          | Whether completed-stage timestamps are displayed                           | BLOCKED                       |
| `TC-DEC-07`                          | Estimated completion date/SLA display                                      | BLOCKED                       |
| `TC-DEC-08`                          | Historical/completed request accessibility                                 | BLOCKED                       |
| `TC-DEC-09`                          | Request-history retention period                                           | BLOCKED                       |
| `TC-DEC-10`                          | Whether `FAILED` is shown literally or mapped to business-friendly wording | BLOCKED                       |
| `TC-DEC-11`                          | Exact mandatory/conditional downstream activities                          | BLOCKED                       |
| `TC-DEC-12`                          | Payroll/IT/Facilities applicability rules                                  | BLOCKED                       |
| `TC-DEC-13`                          | Whether downstream actions are concurrent from business perspective        | BLOCKED                       |
| `TC-DEC-14`                          | Whether status changes trigger notifications                               | BLOCKED / OUT OF THIS FEATURE |

---

# 20. Acceptance-Criteria Coverage Matrix

| AC   | Main Coverage                                                                                              |
| ---- | ---------------------------------------------------------------------------------------------------------- |
| AC1  | UT01, TC-API02-01–08, TC-FE-HIST-01–06                                                                     |
| AC2  | UT02, TC-MAP-01–09, TC-API02-06, TC-API01-01, TC-SVC-01/04, TC-FE-DETAIL-01/02                             |
| AC3  | UT03/UT14, TC-MAP-01/08, TC-STAGE-01–06, TC-API01-01, TC-DOWN-01, TC-FE-DETAIL-01/03                       |
| AC4  | UT04, TC-MAP-02, TC-APR-01, TC-PEND-01, TC-FE-DETAIL-04                                                    |
| AC5  | UT05, TC-MAP-03, TC-APR-02, TC-PEND-02, TC-FE-DETAIL-04                                                    |
| AC6  | UT06, TC-MAP-04, TC-APR-03, TC-SVC-02                                                                      |
| AC7  | UT07/UT15, TC-MAP-05, TC-STAGE-02/04, TC-PEND-03, TC-DOWN-01–07, TC-COMP-04, TC-SVC-03, TC-FE-DETAIL-04/08 |
| AC8  | UT08/UT09, TC-MAP-07, TC-APR-04/05, TC-PEND-06, TC-REJ-01–05, TC-FE-DETAIL-05                              |
| AC9  | UT10, TC-MAP-06, TC-PEND-05, TC-DOWN-07, TC-COMP-01–06, TC-SVC-03, TC-FE-DETAIL-06                         |
| AC10 | UT11, TC-STAGE-05, TC-PEND-04, TC-DOWN-05/07, TC-COMP-05, TC-SVC-03, TC-FE-DETAIL-07                       |
| AC11 | UT12, TC-AUTH-01–06, TC-API02-04, TC-API01-02/03/06, TC-FE-DETAIL-09, TC-SEC-01/02                         |
| AC12 | UT13, TC-API02-08, TC-API01-05/06, TC-SVC-09, TC-FE-DETAIL-12, TC-RO-01–06                                 |

---

# 21. Task Coverage Matrix

| Task | Main Coverage                                                            |
| ---- | ------------------------------------------------------------------------ |
| T01  | TC-MAP-01–09, TC-STAGE-01–06, UT02–UT06/UT08–UT11/UT14                   |
| T02  | TC-AUTH-01–05, UT12                                                      |
| T03  | TC-API02-01–06, TC-PERF-02, UT01                                         |
| T04  | API02 contract tests, UT01                                               |
| T05  | TC-API01-01/05, TC-SVC-01/09, TC-RO-01, UT02/UT13                        |
| T06  | TC-APR-01–08, privacy tests, UT04–UT06/UT08/UT09                         |
| T07  | mapping/stage/approval composition tests, UT03–UT06/UT08/UT09/UT14       |
| T08  | TC-PEND-01–06, UT04/UT05/UT07/UT10                                       |
| T09  | TC-DOWN-01–05/08, UT07/UT11/UT15                                         |
| T10  | TC-PEND-03, TC-DOWN-06/07, completion combinations, UT07/UT10/UT11/UT15  |
| T11  | TC-REJ-01–05, UT08/UT09                                                  |
| T12  | TC-COMP-01–06, UT10/UT11/UT15                                            |
| T13  | TC-SVC-01–09, UT02/UT03/UT07/UT12/UT15                                   |
| T14  | API01 contract and composition integration tests, UT02–UT12/UT14/UT15    |
| T15  | TC-RO-01–06, API02 read-only test, UT01/UT13                             |
| T16  | unknown/missing/corrupt state, controlled DB failure, safe mapping tests |
| T17  | TC-FE-HIST-01–06, security/empty-state integration                       |
| T18  | TC-FE-DETAIL-01–12, unknown/failed state rendering                       |
| T19  | TC-AUTH-02/04/06, TC-SEC-01–09, UT12/UT13                                |
| T20  | TC-PERF-01–06                                                            |
| T21  | Entire expanded feature test-case artefact                               |
| T22  | Architecture-document verification                                       |
| T23  | ADR verification only if significant read-model architecture introduced  |
| T24  | Entire AC/API/spec-test/task/RED/GREEN/Gate-2 traceability evidence      |

---

# 22. Gate 2 Evidence Checklist

- [ ] Draft Gate 1 decisions affecting implementation/presentation have been resolved.
- [ ] `UT01`–`UT15` remain preserved and traceable.
- [ ] Every `AC1`–`AC12` has passing test evidence.
- [ ] API01 matches exact `200/401/403/404` specification contract.
- [ ] API02 matches exact `200/401` specification contract.
- [ ] Relevant behaviour tests were RED before implementation and GREEN afterward.
- [ ] Employee can retrieve only their own request history.
- [ ] Employee can retrieve only their own request detail.
- [ ] Request-ID manipulation cannot expose another employee's transfer.
- [ ] Latest authoritative overall status is returned.
- [ ] Manager pending and HR pending states are represented correctly.
- [ ] Approval-complete state no longer appears pending with Manager/HR.
- [ ] Multiple downstream pending activities are represented consistently.
- [ ] Missing downstream rows before orchestration are handled normally.
- [ ] `NOT_REQUIRED` never appears as outstanding work.
- [ ] Failed required stage never produces `COMPLETED`.
- [ ] Rejected journey does not appear to continue normal processing.
- [ ] Completed journey has no pending required stakeholder.
- [ ] Missing/corrupt approval history is not fabricated.
- [ ] Unknown internal statuses do not leak.
- [ ] API responses contain no raw workflow/database objects.
- [ ] No retry counts, raw provider errors, credentials, tokens, or technical payloads are exposed.
- [ ] Logs contain no unnecessary employee PII/full request reasons.
- [ ] API01 and API02 are verified read-only.
- [ ] UI exposes no approval/rejection/manual status mutation controls.
- [ ] Database failure returns a controlled error without partial unreliable status.
- [ ] Query strategy is bounded and avoids N+1 behaviour.
- [ ] Relevant indexes are validated.
- [ ] No unnecessary cache/dedicated status datastore introduced.
- [ ] Architecture documentation updated per T22.
- [ ] ADR exists only if T23 criteria are triggered.
- [ ] T24 can demonstrate `BRD → Spec → AC → API → Test → Plan → Task → RED → Implementation → GREEN → Architecture/ADR → Gate 2`.

---

# 23. Explicitly Out of Scope

This feature test file does not test implementation ownership for:

- creating/editing a transfer request;
- Manager approval/rejection mutation;
- HR approval/rejection mutation;
- Payroll processing;
- IT provisioning/de-provisioning;
- Facilities arrangements;
- employee organisational master-data updates;
- downstream orchestration mutation;
- downstream retries;
- notification delivery;
- employee withdrawal/cancellation;
- escalation/SLA calculation;
- manager/HR administrative reporting;
- analytics dashboards;
- WebSocket/SSE real-time status;
- a dedicated status database/read store.

Cross-feature full-journey tests belong in `.ai-context/test_cases/_integration.md`.

---

# 24. Completion Condition

`transfer-status-tracking.T21` is complete when:

1. `UT01`–`UT15` are preserved exactly and remain traceable to the specification;
2. API01 and API02 success/exception contracts are covered;
3. horizontal authorization, empty history, invalid/missing history, missing downstream data, multiple pending downstream activities, failed stages, unknown internal states, controlled database failure, response/log privacy, frontend loading/empty/error states, read-only behaviour, and N+1/performance checks are represented;
4. every `AC1`–`AC12` maps to explicit test evidence;
5. `T01`–`T24` have test/documentation/traceability coverage;
6. unresolved Gate 1 decisions remain blocked instead of being silently invented;
7. the artefact is suitable for Gate 2 evidence.

---

# Revision R2 — Stakeholder Access and Route-Aware Stages (2026-09-18)

Derived from transfer-status-tracking.spec.md v1.2.

## Spec-derived cases

| Test ID | Level | Maps to AC | Scenario | Expected |
|---|---|---|---|---|
| transfer-status-tracking.UT16 | API | AC13 | Reporting manager, assigned HR, department HRVP and organisation-level authority each request the journey | 200 each, with the correct `accessBasis` |
| transfer-status-tracking.UT17 | Security/API | AC11 | Manager of another team, HR user of another department, unrelated employee, employee-data administrator, or an identity with no employee record | 403; no journey content in the body |
| transfer-status-tracking.UT18 | Composition | AC14 | Manager transfer route viewed | Manager Review NOT_REQUIRED; HR Validation pending |
| transfer-status-tracking.UT19 | Composition | AC14 | HR transfer route viewed | HR Validation NOT_REQUIRED; Manager Review pending |
| transfer-status-tracking.UT20 | Composition | AC14 | Escalated stage pending | Organisation-Level Authority is the pending stakeholder |
| transfer-status-tracking.UT21 | Composition | AC9, AC14 | Escalated route approved and completed | Both applicable approval stages completed; nothing pending |

## Access coverage

## TC-ACC-01 — The subject still reads their own journey

- **Maps to:** AC13
- 200 with `accessBasis`: SELF
- **Rationale:** the access rule was widened, and the first thing to prove is that the original
  reader did not lose access.

## TC-ACC-02 — Each stakeholder reads it, with the right reason

- **Maps to:** AC13
- Parameterised over the reporting manager, the assigned HR, the department HRVP and the authority:
  200, and `accessBasis` matches the relationship
- **Rationale:** asserting the basis means a decision that grants access for the *wrong* reason
  fails, not just one that refuses wrongly.

## TC-ACC-03 — Every unauthorised caller is refused, and nothing leaks

- **Maps to:** AC11
- Parameterised over the manager of another team, the HR user of another department, an unrelated
  employee, the employee-data administrator and an identity with no employee record
- **Then** 403
- **And** the body is asserted to contain no stages, no overallStatus and no organisational
  value — a status-only assertion would pass on a body that leaked the journey.

## TC-ACC-04 — A non-existent request is distinguishable from an unauthorised one

- **Maps to:** AC11
- A non-existent reference returns 404; an unauthorised one returns 403
- **Rationale:** a transfer reference is not enumerable the way an employee code is, and a
  legitimate stakeholder benefits from knowing they were refused. Recorded as
  employee-data-access-control Gate 1 decision 2.

## TC-ACC-05 — "My transfer requests" stays personal

- **Maps to:** AC1
- The list endpoint returns only the signed-in employee's own requests, for every viewer — including
  the organisation-level authority, who can read any specific journey but has no personal list of
  somebody else's requests.

## TC-ACC-06 — The decision precedes composition

- **Maps to:** AC11
- On a refusal, the journey is never composed, so no stage, status or pending action can reach the
  response even accidentally.

## Route-aware composition coverage

## TC-STAGE-01 — The standard route

- **Maps to:** AC14
- Manager Review and HR Validation applicable; Organisation-Level Approval NOT_REQUIRED
- **And** the pending stakeholder is Manager, then HR, in turn.

## TC-STAGE-02 — The manager transfer route

- **Maps to:** AC14
- Manager Review NOT_REQUIRED; HR Validation then Organisation-Level Approval applicable
- **And** the pending stakeholder list never names a Manager.

## TC-STAGE-03 — The HR transfer route

- **Maps to:** AC14
- HR Validation NOT_REQUIRED; Manager Review then Organisation-Level Approval applicable
- **And** the pending stakeholder list never names HR.

## TC-STAGE-04 — A not-required stage is never outstanding

- **Maps to:** AC10, AC14
- A NOT_REQUIRED approval stage never appears in pendingActions
- **And** never prevents a journey from being complete — the same guarantee R1 already gave
  non-applicable downstream activities.

## TC-STAGE-05 — Stage order is stable across routes

- **Maps to:** AC14
- The stage list is always Request Submitted, Manager Review, HR Validation, Organisation-Level
  Approval, then the downstream stages, then Transfer Complete
- **Rationale:** one journey shape whichever route was followed, so the employee is not shown a
  different skeleton depending on who they are.

## TC-STAGE-06 — Rejection attribution on an escalated route

- **Maps to:** AC8, AC14
- A rejection marks the stage that was awaiting a decision as concluded, earlier stages as
  completed, later stages as not started
- **And** a NOT_REQUIRED stage stays NOT_REQUIRED
- **And** nothing is represented as a technical failure.

## TC-STAGE-07 — The route is reported

- **Maps to:** AC14
- The response carries `approvalRoute`, so the journey is explainable to the employee rather than
  appearing to skip a stage.

## TC-STAGE-08 — Self-consistency on every route

- **Maps to:** AC9, AC14
- For a COMPLETED request on any route, no stage remains PENDING, NOT_STARTED or FAILED, and
  pendingActions is empty.

## Revised expectations

| Was (v1.1) | Now (v1.2) | Why |
|---|---|---|
| UT12: an employee requesting another employee's request is denied, enforced by an ownership predicate in SQL | The same denial, now decided by the shared access rule after loading the subject's relationships; the manager, assigned HR, HRVP and authority are allowed | BRD §17.2 CR-008. No employee gained access to another employee's request |
| The journey had three approval-related stages fixed for every request | The journey presents the stages of the request's own route, marking unused ones NOT_REQUIRED | AC14 |

## Regression coverage that must stay green

- The view owns no state and cannot change workflow state (AC12, UT13).
- Business functions are named, not individual approvers (AC3–AC7).
- No error code, retry count or internal identifier is exposed (UT15 and the serialisation assertion).
- Downstream stage representation, including FAILED and NOT_REQUIRED (UT07, UT11, UT15).
- A safe 500 hides internal failure detail.