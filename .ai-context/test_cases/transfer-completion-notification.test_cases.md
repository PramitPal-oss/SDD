# Test Cases: Transfer Completion Notification

## Test Case Set ID

`transfer-completion-notification`

## Derived From

- `.ai-context/specs/transfer-completion-notification.spec.md`
- `.ai-context/plans/transfer-completion-notification.plan.md`
- `.ai-context/tasks/transfer-completion-notification.tasks.md`

## Traceability Note

The naming mismatch previously present in these artefacts (Spec ID `transfer-completion-notification` vs. Plan/Task ID `transfer-notification`) has been reconciled. Specification, plan, tasks, and this test-case file now consistently use the `transfer-completion-notification` slug throughout.

## Source Status Warning

> **Superseded 2026-12-06.** The source specification is now **Approved v1.2**; its Gate 1 questions were answered on 2026-09-16. The warning below is retained as history — the decision-dependent scenarios in this file are no longer conditional.

The source specification is **Draft v1.0** and explicitly contains unresolved Gate 1 business decisions.

Therefore this file:

- preserves `transfer-completion-notification.UT01`–`UT14`;
- expands only behaviour supported by the current Spec, Plan, and Tasks;
- does not invent notification channels, retry counts, SLAs, acknowledgement rules, extra recipients, rejection notifications, or intermediate notifications;
- marks decision-dependent cases as `BLOCKED / DECISION REQUIRED`.

## Core Invariants

1. Notification is a consequence of a valid persisted transfer completion state.
2. Notification does not determine transfer completion.
3. Transfer cannot be `COMPLETED` while any required activity is `NOT_STARTED`, `PENDING`, `IN_PROGRESS`, or `FAILED`.
4. `NOT_REQUIRED` activities do not block completion.
5. Rejected transfers cannot receive successful completion confirmation.
6. Notification failure must not revert a successfully completed transfer.
7. Duplicate completion processing must not corrupt state or unintentionally duplicate delivery.
8. Only the employee owning the transfer may access their completion confirmation.
9. Confirmation contains only approved transfer-outcome information.
10. Completion remains auditable.

---

# 1. Spec-Derived Test Cases

| Test ID                                 | Level               | Maps to AC | API         | Tasks                             | Scenario                                                 | Expected                                                                          |
| --------------------------------------- | ------------------- | ---------- | ----------- | --------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `transfer-completion-notification.UT01` | Backend/Domain      | AC1        | API02       | T06, T08, T12, T15                | All required activities complete                         | Transfer becomes eligible for `COMPLETED`                                         |
| `transfer-completion-notification.UT02` | Backend/Domain      | AC2        | API02       | T06, T12, T15                     | Organisational update is `PENDING`                       | Completion/confirmation is not generated                                          |
| `transfer-completion-notification.UT03` | Backend/Domain      | AC2        | API02       | T06, T12, T15                     | IT activity is `IN_PROGRESS`                             | Completion/confirmation is not generated                                          |
| `transfer-completion-notification.UT04` | Frontend/API        | AC3        | API01       | T07, T13, T14, T15                | Employee opens completed transfer                        | Portal displays `COMPLETED`                                                       |
| `transfer-completion-notification.UT05` | Backend/API         | AC4        | API02       | T01, T02, T03, T04, T05, T08, T12 | Transfer reaches valid completed state                   | Completion confirmation becomes available to employee                             |
| `transfer-completion-notification.UT06` | Frontend/API        | AC5        | API01       | T04, T07, T13, T14                | Employee views completed confirmation                    | Approved department, location, role, effective date returned/displayed            |
| `transfer-completion-notification.UT07` | Backend/API         | AC6        | API01/API02 | T06, T08, T12                     | Request is `REJECTED`                                    | No successful completion confirmation generated                                   |
| `transfer-completion-notification.UT08` | Backend/Domain      | AC7        | API02       | T06, T08, T12                     | Required Payroll activity is `FAILED`                    | Transfer remains incomplete and no confirmation generated                         |
| `transfer-completion-notification.UT09` | Backend/Domain      | AC8        | API02       | T06, T12                          | Facilities is `NOT_REQUIRED`; all required work complete | Transfer can reach `COMPLETED`                                                    |
| `transfer-completion-notification.UT10` | Security/API        | AC9        | API01       | T03, T07, T12, T16                | Employee accesses another employee's confirmation        | `403`; no confirmation data exposed                                               |
| `transfer-completion-notification.UT11` | Backend/Idempotency | AC10       | API02       | T02, T09, T10, T12, T15           | Completion operation processed twice                     | Existing completion remains valid; no contradictory state or unintended duplicate |
| `transfer-completion-notification.UT12` | Persistence/Audit   | AC11       | API01/API02 | T11, T12, T15                     | Completion recorded                                      | Request ID, completion state/timestamp and traceable completion evidence retained |
| `transfer-completion-notification.UT13` | Backend/Domain      | AC2        | API02       | T06, T12, T15                     | Required activity is `NOT_STARTED`                       | Transfer remains incomplete                                                       |
| `transfer-completion-notification.UT14` | Backend/Domain      | AC7        | API02       | T06, T12, T15                     | One required activity fails after others complete        | Transfer remains incomplete; already completed activity states remain unchanged   |

---

# 2. Completion Eligibility Coverage

## transfer-completion-notification.TC-ELIG-01 — All required activities completed

- **Maps to:** AC1
- **Tasks:** `transfer-completion-notification.T06`, `T12`, `T15`
- **Given:** approvals are complete
- **And:** required organisational update is complete
- **And:** every applicable downstream activity is complete
- **And:** every non-applicable activity is `NOT_REQUIRED`
- **When:** completion eligibility is evaluated
- **Then:** transfer is eligible for `COMPLETED`.

## transfer-completion-notification.TC-ELIG-02 — Required activity NOT_STARTED

- **Maps to:** AC2
- **Expected:** transfer is not completed; no completion confirmation.

## transfer-completion-notification.TC-ELIG-03 — Required activity PENDING

- **Maps to:** AC2
- **Expected:** transfer is not completed; no completion confirmation.

## transfer-completion-notification.TC-ELIG-04 — Required activity IN_PROGRESS

- **Maps to:** AC2
- **Expected:** transfer is not completed; no completion confirmation.

## transfer-completion-notification.TC-ELIG-05 — Required activity FAILED

- **Maps to:** AC2, AC7
- **Expected:** transfer remains incomplete; confirmation is blocked.

## transfer-completion-notification.TC-ELIG-06 — Multiple incomplete states

- **Maps to:** AC2, AC7
- **Given:** different required activities are `PENDING`, `IN_PROGRESS`, and `FAILED`
- **Expected:** completion remains blocked.

## transfer-completion-notification.TC-ELIG-07 — NOT_REQUIRED does not block completion

- **Maps to:** AC8
- **Given:** non-applicable Facilities activity = `NOT_REQUIRED`
- **And:** all required activities are complete
- **Expected:** transfer can become `COMPLETED`.

## transfer-completion-notification.TC-ELIG-08 — Rejected request cannot complete

- **Maps to:** AC6
- **Given:** request status is `REJECTED`
- **When:** completion is evaluated
- **Expected:** request remains rejected; confirmation is not generated.

## transfer-completion-notification.TC-ELIG-09 — Approval alone is insufficient

- **Maps to:** AC1, AC2
- **Given:** approval workflow is complete
- **And:** at least one required downstream activity has not completed
- **Expected:** transfer does not become `COMPLETED`.

## transfer-completion-notification.TC-ELIG-10 — Completion state consistency invariant

- **Maps to:** AC1, AC2, AC7
- **Expected:** system must never expose `COMPLETED` while a required activity is `NOT_STARTED`, `PENDING`, `IN_PROGRESS`, or `FAILED`.

---

# 3. API01 — GET Completion Confirmation

**API:** `transfer-completion-notification.API01`

`GET /api/v1/internal-transfers/{requestId}/confirmation`

## transfer-completion-notification.TC-API01-01 — Success

- **Maps to:** AC3, AC5
- **Tasks:** `T07`, `T14`
- **Given:** authenticated employee owns the transfer
- **And:** transfer is `COMPLETED`
- **When:** API01 is called
- **Then:** `200 OK`
- **And:** response contains:
  - `requestId`
  - `status = COMPLETED`
  - approved department/business unit
  - approved location
  - approved role/job position
  - effective date
  - `completedAt`.

## transfer-completion-notification.TC-API01-02 — Unauthenticated

- **Maps to:** AC9
- **Tasks:** `T07`, `T16`
- **Expected:** `401`
- **Body:** `{ "message": "Authentication required" }`

## transfer-completion-notification.TC-API01-03 — Wrong employee

- **Maps to:** AC9
- **Tasks:** `T03`, `T07`, `T16`
- **Expected:** `403`
- **Body:** `{ "message": "You are not authorised to view this transfer confirmation" }`
- **And:** no transfer confirmation details exposed.

## transfer-completion-notification.TC-API01-04 — Request not found

- **Maps to:** AC3, AC5
- **Tasks:** `T07`
- **Expected:** `404`
- **Body:** `{ "message": "Transfer request not found" }`

## transfer-completion-notification.TC-API01-05 — Transfer not completed

- **Maps to:** AC2
- **Tasks:** `T06`, `T07`
- **Expected:** `409`
- **Body:** `{ "message": "Transfer is not yet completed" }`

## transfer-completion-notification.TC-API01-06 — Rejected transfer

- **Maps to:** AC6
- **Tasks:** `T06`, `T07`
- **Expected:** no successful completion confirmation is returned.

## transfer-completion-notification.TC-API01-07 — Request-ID enumeration

- **Maps to:** AC9
- **Tasks:** `T03`, `T07`, `T16`
- **Given:** employee changes `{requestId}` to another employee's request
- **Expected:** access denied; request identifier alone is never authorization.

---

# 4. API02 — POST Completion Notification

**API:** `transfer-completion-notification.API02`

`POST /api/v1/internal-transfers/{requestId}/notifications/completion`

## transfer-completion-notification.TC-API02-01 — Eligible completed transfer

- **Maps to:** AC1, AC4
- **Tasks:** `T06`, `T08`
- **Given:** transfer has valid persisted `COMPLETED` state
- **When:** API02 is called by an authorised caller
- **Then:** `202 Accepted`
- **And:** response contains:
  - `requestId`
  - `transferStatus = COMPLETED`
  - `notificationStatus = PENDING`.

## transfer-completion-notification.TC-API02-02 — Unauthenticated caller

- **Maps to:** AC4
- **Tasks:** `T08`, `T16`
- **Expected:** `401`
- **Body:** `{ "message": "Authentication required" }`

## transfer-completion-notification.TC-API02-03 — Unauthorised caller

- **Maps to:** AC4, AC9
- **Tasks:** `T08`, `T16`
- **Expected:** `403`
- **Body:** `{ "message": "Not authorised to initiate notification" }`

## transfer-completion-notification.TC-API02-04 — Request not found

- **Tasks:** `T08`
- **Expected:** `404`
- **Body:** `{ "message": "Transfer request not found" }`

## transfer-completion-notification.TC-API02-05 — Transfer not completed

- **Maps to:** AC2, AC6, AC7
- **Tasks:** `T06`, `T08`
- **Expected:** `409`
- **Body:** `{ "message": "Transfer is not eligible for completion notification" }`

## transfer-completion-notification.TC-API02-06 — Required activity is FAILED

- **Maps to:** AC7
- **Expected:** `409`; no notification work created.

## transfer-completion-notification.TC-API02-07 — Required activity is PENDING

- **Maps to:** AC2
- **Expected:** `409`; no notification work created.

## transfer-completion-notification.TC-API02-08 — Rejected transfer

- **Maps to:** AC6
- **Expected:** `409` or other spec-consistent non-success path; request remains `REJECTED`.

---

# 5. Notification Trigger and Service Boundary

## transfer-completion-notification.TC-TRIG-01 — TRANSFER_COMPLETED is the completion trigger

- **Maps to:** AC4
- **Tasks:** `T01`
- **Expected:** completion-confirmation logic is mapped to stable `TRANSFER_COMPLETED` event semantics.

## transfer-completion-notification.TC-TRIG-02 — Notification occurs after persisted completion

- **Maps to:** AC4
- **Tasks:** `T02`, `T08`
- **Given:** completion state has not committed successfully
- **Expected:** notification is not treated as validly triggered.

## transfer-completion-notification.TC-TRIG-03 — Notification cannot mutate transfer to completed

- **Maps to:** AC1, AC4, AC10
- **Tasks:** `T02`
- **Expected:** `TransferNotificationService` does not independently change incomplete transfer into `COMPLETED`.

## transfer-completion-notification.TC-TRIG-04 — External notification failure cannot reverse completion

- **Maps to:** AC4, AC10
- **Tasks:** `T02`, `T05`, `T10`
- **Given:** transfer was already validly completed
- **And:** external delivery fails
- **Expected:** transfer remains `COMPLETED`.

## transfer-completion-notification.TC-TRIG-05 — Notification adapter is infrastructure-only

- **Maps to:** AC4
- **Tasks:** `T05`
- **Expected:** provider-specific delivery does not own business completion state.

---

# 6. Employee Recipient Resolution

## transfer-completion-notification.TC-REC-01 — Correct employee resolved

- **Maps to:** AC4, AC9
- **Tasks:** `T03`
- **Given:** transfer request belongs to employee A
- **Expected:** completion confirmation resolves employee A's authoritative portal/contact identity.

## transfer-completion-notification.TC-REC-02 — Another employee is never selected

- **Maps to:** AC9
- **Tasks:** `T03`, `T16`
- **Expected:** transfer/request ownership controls recipient resolution.

## transfer-completion-notification.TC-REC-03 — Client cannot choose recipient

- **Maps to:** AC9
- **Tasks:** `T03`, `T16`
- **Given:** manipulated recipient/contact information is supplied by client input
- **Expected:** authoritative server-side recipient data is used.

## transfer-completion-notification.TC-REC-04 — Missing recipient mapping

- **Maps to:** AC4
- **Tasks:** `T03`, `T10`
- **Given:** required recipient cannot be resolved
- **Expected:** delivery is not falsely marked successful
- **And:** failure is recorded operationally
- **And:** completed transfer state remains unchanged.

---

# 7. Confirmation Template and Data Minimisation

## transfer-completion-notification.TC-TPL-01 — Approved fields only

- **Maps to:** AC4, AC5
- **Tasks:** `T04`
- **Expected confirmation data includes only approved transfer outcome information required by the spec, including:**
  - transfer request identifier;
  - completion status;
  - new department/business unit;
  - new location;
  - new role/job position;
  - effective date;
  - completion timestamp where applicable.

## transfer-completion-notification.TC-TPL-02 — Full employee entity not passed to template

- **Maps to:** AC4, AC5
- **Tasks:** `T04`, `T16`
- **Expected:** unnecessary employee PII is not included merely because it exists in the database.

## transfer-completion-notification.TC-TPL-03 — Template identifies correct transfer

- **Maps to:** AC4
- **Tasks:** `T04`
- **Expected:** employee can identify which Internal Transfer Request completed.

## transfer-completion-notification.TC-TPL-04 — Exact wording is not invented

- **Maps to:** AC4, AC5
- **Tasks:** `T04`
- **Expected:** implementation does not introduce unapproved business claims or additional confirmation fields as if mandated by the specification.

---

# 8. Idempotency and Duplicate Completion Processing

## transfer-completion-notification.TC-IDEM-01 — Duplicate completion trigger

- **Maps to:** AC10
- **Tasks:** `T02`, `T09`
- **Given:** same completion trigger is processed twice
- **Expected:** transfer remains `COMPLETED`
- **And:** confirmation state remains valid
- **And:** duplicate processing creates no contradictory state.

## transfer-completion-notification.TC-IDEM-02 — Duplicate notification initiation

- **Maps to:** AC10
- **Tasks:** `T09`
- **Given:** API02/event is reprocessed using same stable workflow/event identity
- **Expected:** duplicate delivery is not unintentionally created where idempotency is required.

## transfer-completion-notification.TC-IDEM-03 — Concurrent duplicate triggers

- **Maps to:** AC10
- **Tasks:** `T09`, `T15`
- **Given:** two concurrent completion-trigger attempts
- **Expected:** resulting notification/completion state is consistent and non-contradictory.

## transfer-completion-notification.TC-IDEM-04 — Retry uses same logical completion identity

- **Maps to:** AC10
- **Tasks:** `T09`, `T10`
- **Expected:** retry does not appear as a new business completion event.

---

# 9. Failure Classification and Retry Handling

## transfer-completion-notification.TC-FAIL-01 — Temporary provider failure

- **Maps to:** AC4, AC10
- **Tasks:** `T10`
- **Expected:** transfer remains `COMPLETED`
- **And:** delivery failure is classified safely.

## transfer-completion-notification.TC-FAIL-02 — Bounded retry

- **Maps to:** AC10
- **Tasks:** `T10`
- **Given:** approved notification mechanism supports retries
- **Expected:** retries stop according to existing approved platform configuration
- **And:** no infinite retry loop.

## transfer-completion-notification.TC-FAIL-03 — Permanent failure not endlessly retried

- **Maps to:** AC10
- **Tasks:** `T10`
- **Examples:** invalid recipient, unsupported channel, invalid template configuration
- **Expected:** failure is recorded and not retried indefinitely.

## transfer-completion-notification.TC-FAIL-04 — Provider timeout does not block transfer completion

- **Maps to:** AC4, AC10
- **Tasks:** `T05`, `T10`
- **Expected:** already committed transfer state remains `COMPLETED`.

## transfer-completion-notification.TC-FAIL-05 — Delivery failure is not workflow failure

- **Maps to:** AC4, AC10
- **Tasks:** `T02`, `T10`
- **Expected:** delivery `FAILED` is distinguishable from transfer business failure.

## transfer-completion-notification.TC-FAIL-06 — No external call inside business-state authority

- **Maps to:** AC4, AC10
- **Tasks:** `T02`, `T05`, `T10`
- **Expected:** transfer completion correctness is not dependent on external provider availability.

---

# 10. Audit and Operational Logging

## transfer-completion-notification.TC-AUDIT-01 — Completion request ID retained

- **Maps to:** AC11
- **Tasks:** `T11`
- **Expected:** transfer request identifier is traceable.

## transfer-completion-notification.TC-AUDIT-02 — Completion timestamp retained

- **Maps to:** AC11
- **Tasks:** `T11`
- **Expected:** date/time of completion is retained.

## transfer-completion-notification.TC-AUDIT-03 — Approved outcome traceable

- **Maps to:** AC11
- **Tasks:** `T11`
- **Expected:** system can determine which approved transfer outcome was confirmed.

## transfer-completion-notification.TC-AUDIT-04 — Notification processing traceable

- **Maps to:** AC11
- **Tasks:** `T11`
- **Expected:** system can determine whether completion-confirmation processing occurred.

## transfer-completion-notification.TC-AUDIT-05 — Safe operational logging

- **Maps to:** AC11
- **Tasks:** `T11`, `T16`
- **Expected:** logs may contain safe operational identifiers/status/result
- **But:** no full message body, credential, token, secret, or unnecessary employee PII.

## transfer-completion-notification.TC-AUDIT-06 — Metrics avoid sensitive high-cardinality labels

- **Maps to:** AC11
- **Tasks:** `T11`
- **Expected:** operational metrics do not use raw employee data as labels.

---

# 11. Frontend Completion Confirmation Coverage

## transfer-completion-notification.TC-FE-01 — Completed status displayed

- **Maps to:** AC3
- **Tasks:** `T13`, `T14`
- **Given:** API01 returns completed transfer
- **Expected:** portal displays `COMPLETED`.

## transfer-completion-notification.TC-FE-02 — Approved department displayed

- **Maps to:** AC5
- **Tasks:** `T13`, `T14`
- **Expected:** approved new department/business unit visible.

## transfer-completion-notification.TC-FE-03 — Approved location displayed

- **Maps to:** AC5
- **Expected:** approved new location visible.

## transfer-completion-notification.TC-FE-04 — Approved role displayed

- **Maps to:** AC5
- **Expected:** approved new role/job position visible.

## transfer-completion-notification.TC-FE-05 — Effective date displayed

- **Maps to:** AC5
- **Expected:** approved effective date visible.

## transfer-completion-notification.TC-FE-06 — Loading state

- **Maps to:** AC3, AC5
- **Tasks:** `T13`, `T14`
- **Expected:** controlled loading state while API01 is pending.

## transfer-completion-notification.TC-FE-07 — Unauthenticated error

- **Maps to:** AC9
- **Tasks:** `T13`, `T14`, `T16`
- **Given:** API01 returns `401`
- **Expected:** no confirmation data displayed; authentication-required state shown.

## transfer-completion-notification.TC-FE-08 — Unauthorised employee

- **Maps to:** AC9
- **Given:** API01 returns `403`
- **Expected:** no other employee's confirmation data exposed.

## transfer-completion-notification.TC-FE-09 — Not found

- **Given:** API01 returns `404`
- **Expected:** controlled not-found state.

## transfer-completion-notification.TC-FE-10 — Not completed

- **Maps to:** AC2
- **Given:** API01 returns `409`
- **Expected:** UI does not display a completed confirmation.

## transfer-completion-notification.TC-FE-11 — Portal does not claim external delivery success without evidence

- **Maps to:** AC4
- **Tasks:** `T14`
- **Expected:** frontend may confirm transfer completion, but does not claim email/SMS/push delivery unless that delivery status is actually part of the approved contract.

---

# 12. Security and Privacy Coverage

## transfer-completion-notification.TC-SEC-01 — Confirmation requires authentication

- **Maps to:** AC9
- **Tasks:** `T16`
- **Expected:** unauthenticated access denied.

## transfer-completion-notification.TC-SEC-02 — Ownership authorization

- **Maps to:** AC9
- **Tasks:** `T03`, `T07`, `T16`
- **Expected:** only employee owning the transfer can view their confirmation.

## transfer-completion-notification.TC-SEC-03 — Portal link does not bypass authentication

- **Maps to:** AC9
- **Tasks:** `T16`
- **Given:** user follows a notification link
- **Expected:** portal still authenticates and authorizes the user.

## transfer-completion-notification.TC-SEC-04 — Request ID is not authorization

- **Maps to:** AC9
- **Expected:** knowing/enumerating request IDs grants no access.

## transfer-completion-notification.TC-SEC-05 — No unnecessary PII in notification payload

- **Maps to:** AC5, AC11
- **Tasks:** `T04`, `T16`
- **Expected:** payload is data-minimised.

## transfer-completion-notification.TC-SEC-06 — No secrets or provider tokens in logs

- **Maps to:** AC11
- **Tasks:** `T11`, `T16`
- **Expected:** credentials/tokens are never logged.

## transfer-completion-notification.TC-SEC-07 — Safe provider error handling

- **Maps to:** AC10, AC11
- **Tasks:** `T10`, `T11`, `T16`
- **Expected:** external error payloads do not leak secret/internal details to portal users.

## transfer-completion-notification.TC-SEC-08 — Transfer information not exposed in insecure URL parameters

- **Maps to:** AC9
- **Tasks:** `T16`
- **Expected:** links use safe identifiers and still rely on authenticated portal access.

---

# 13. Cross-Feature Consistency Coverage

## transfer-completion-notification.TC-XF-01 — Status tracking agrees with completion

- **Maps to:** AC3
- **Tasks:** `T15`
- **Expected:** completed transfer status displayed by this feature aligns with transfer-status-tracking state.

## transfer-completion-notification.TC-XF-02 — Downstream orchestration agrees with completion eligibility

- **Maps to:** AC1, AC2, AC7, AC8
- **Tasks:** `T15`
- **Expected:** completion cannot occur while orchestration reports any required incomplete/failed activity.

## transfer-completion-notification.TC-XF-03 — Rejected approval workflow never becomes completed

- **Maps to:** AC6
- **Tasks:** `T15`
- **Expected:** rejected journey cannot produce completion confirmation.

## transfer-completion-notification.TC-XF-04 — Completed transfer remains completed despite notification failure

- **Maps to:** AC4, AC10
- **Tasks:** `T10`, `T15`
- **Expected:** transfer state and notification delivery state remain logically separate.

---

# 14. API Exception Contract Matrix

| API   | Case                          | HTTP | Expected Behaviour                       | Maps to     |
| ----- | ----------------------------- | ---: | ---------------------------------------- | ----------- |
| API01 | Unauthenticated               |  401 | Authentication required                  | AC9         |
| API01 | Wrong employee / unauthorised |  403 | No confirmation data exposed             | AC9         |
| API01 | Request not found             |  404 | Transfer request not found               | AC3/AC5     |
| API01 | Transfer not completed        |  409 | Transfer is not yet completed            | AC2         |
| API02 | Unauthenticated               |  401 | Authentication required                  | AC4         |
| API02 | Unauthorised                  |  403 | Notification initiation denied           | AC4/AC9     |
| API02 | Request not found             |  404 | Transfer request not found               | —           |
| API02 | Transfer not completed        |  409 | Not eligible for completion notification | AC2/AC6/AC7 |

---

# 15. Decision-Dependent / Gate 1 Blocked Tests

| Test ID                                      | Open Decision                                                  | Status                                                 | Tests to add after decision                                                 |
| -------------------------------------------- | -------------------------------------------------------------- | ------------------------------------------------------ | --------------------------------------------------------------------------- |
| `transfer-completion-notification.TC-DEC-01` | Required notification channel: portal/email/SMS/push/multiple  | BLOCKED                                                | Per-channel delivery and UI tests                                           |
| `TC-DEC-02`                                  | Notify immediately after processing or on effective date       | BLOCKED                                                | Timing/boundary tests                                                       |
| `TC-DEC-03`                                  | Exact confirmation wording/additional fields                   | BLOCKED                                                | Content/template assertions                                                 |
| `TC-DEC-04`                                  | Show new Manager?                                              | BLOCKED                                                | Confirmation-content test                                                   |
| `TC-DEC-05`                                  | Include help/contact information?                              | BLOCKED                                                | Content test                                                                |
| `TC-DEC-06`                                  | Employee acknowledgement required?                             | BLOCKED                                                | Acknowledgement lifecycle tests                                             |
| `TC-DEC-07`                                  | Manager/HR/destination Manager/downstream teams also notified? | BLOCKED                                                | Recipient mapping tests                                                     |
| `TC-DEC-08`                                  | Exact external delivery failure behaviour                      | BLOCKED beyond invariant that transfer stays completed | Provider-failure UX/ops tests                                               |
| `TC-DEC-09`                                  | Are retries required?                                          | BLOCKED                                                | Retry execution tests; plan supports bounded retry if mechanism supports it |
| `TC-DEC-10`                                  | Exact retry count/delay/backoff                                | BLOCKED / TECHNICAL CONFIG                             | Boundary tests against approved platform config                             |
| `TC-DEC-11`                                  | Employee notification SLA                                      | BLOCKED                                                | Timing/SLA tests                                                            |
| `TC-DEC-12`                                  | How long confirmation remains visible                          | BLOCKED                                                | Retention/visibility tests                                                  |
| `TC-DEC-13`                                  | Rejection notification included?                               | OUT OF CURRENT SCOPE                                   | Rejection-notification tests                                                |
| `TC-DEC-14`                                  | Intermediate status notifications included?                    | OUT OF CURRENT SCOPE                                   | Status-event notification tests                                             |

---

# 16. Acceptance-Criteria Coverage Matrix

| AC   | Covered By                                                                                               |
| ---- | -------------------------------------------------------------------------------------------------------- |
| AC1  | UT01, TC-ELIG-01, TC-ELIG-09, TC-ELIG-10, TC-API02-01, TC-TRIG-03, TC-XF-02                              |
| AC2  | UT02, UT03, UT13, TC-ELIG-02–06, TC-ELIG-09–10, TC-API01-05, TC-API02-05/07, TC-FE-10, TC-XF-02          |
| AC3  | UT04, TC-API01-01/04, TC-FE-01/06, TC-XF-01                                                              |
| AC4  | UT05, TC-API02-01–03, TC-TRIG-01–05, TC-REC-01/04, TC-TPL-01–04, TC-FAIL-01/04/05/06, TC-FE-11, TC-XF-04 |
| AC5  | UT06, TC-API01-01, TC-TPL-01/02/04, TC-FE-02–06, TC-SEC-05                                               |
| AC6  | UT07, TC-ELIG-08, TC-API01-06, TC-API02-05/08, TC-XF-03                                                  |
| AC7  | UT08, UT14, TC-ELIG-05/06/10, TC-API02-05/06, TC-XF-02                                                   |
| AC8  | UT09, TC-ELIG-01/07, TC-XF-02                                                                            |
| AC9  | UT10, TC-API01-02/03/07, TC-API02-03, TC-REC-01–03, TC-FE-07/08, TC-SEC-01–04/08                         |
| AC10 | UT11, TC-TRIG-03/04, TC-IDEM-01–04, TC-FAIL-01–07, TC-XF-04                                              |
| AC11 | UT12, TC-AUDIT-01–06, TC-SEC-05–07                                                                       |

---

# 17. Task Coverage Matrix

| Task                        | Main Test Coverage                                                                 |
| --------------------------- | ---------------------------------------------------------------------------------- |
| `transfer-completion-notification.T01` | TC-TRIG-01, UT05                                                                   |
| `T02`                       | TC-TRIG-02–04, TC-IDEM-01, TC-FAIL-05/06                                           |
| `T03`                       | TC-REC-01–04, TC-API01-03/07, TC-SEC-02                                            |
| `T04`                       | TC-TPL-01–04, UT05/UT06                                                            |
| `T05`                       | TC-TRIG-04/05, TC-FAIL-04/06                                                       |
| `T06`                       | UT01–03, UT07–09, UT13–14; TC-ELIG-01–10; API02 eligibility cases                  |
| `T07`                       | API01 test suite, UT04/UT06/UT10                                                   |
| `T08`                       | API02 test suite, UT05/UT07/UT08                                                   |
| `T09`                       | TC-IDEM-01–04, UT11                                                                |
| `T10`                       | TC-FAIL-01–06, TC-REC-04, TC-IDEM-04                                               |
| `T11`                       | TC-AUDIT-01–06, TC-SEC-06/07, UT12                                                 |
| `T12`                       | All backend RED tests                                                              |
| `T13`                       | All frontend RED tests                                                             |
| `T14`                       | TC-FE-01–11                                                                        |
| `T15`                       | All GREEN tests + TC-XF-01–04                                                      |
| `T16`                       | TC-SEC-01–08, authorization/privacy cases                                          |
| `T17`                       | Documentation verification only                                                    |
| `T18`                       | ADR verification only when significant new notification architecture is introduced |

---

# 18. Gate 2 Evidence Checklist

- [ ] Spec Gate 1 decisions affecting implementation have been resolved.
- [ ] `UT01`–`UT14` are preserved and implemented.
- [ ] Every `AC1`–`AC11` has explicit passing evidence.
- [ ] API01 `200/401/403/404/409` behaviour matches the specification.
- [ ] API02 `202/401/403/404/409` behaviour matches the specification.
- [ ] Relevant tests were observed RED before production implementation.
- [ ] Same tests are GREEN after implementation.
- [ ] A transfer cannot be completed while any required activity is incomplete or failed.
- [ ] `NOT_REQUIRED` activity does not block completion.
- [ ] Rejected transfer cannot generate successful completion confirmation.
- [ ] Notification processing cannot independently set transfer completion.
- [ ] Notification trigger occurs only after valid persisted completion.
- [ ] Notification provider failure cannot revert `COMPLETED`.
- [ ] Duplicate completion processing is idempotent/safe.
- [ ] Concurrent duplicate triggers cannot create contradictory state.
- [ ] Permanent failure is not endlessly retried.
- [ ] Retry count/backoff is not invented; approved platform configuration is used.
- [ ] Correct employee is resolved from authoritative data.
- [ ] Another employee cannot view/receive the confirmation.
- [ ] Portal links still require authentication/authorization.
- [ ] Confirmation exposes only approved/data-minimised transfer information.
- [ ] No secret, token, credential, full message body, or unnecessary PII is logged.
- [ ] Completion request ID and timestamp are auditable.
- [ ] Status tracking and downstream orchestration agree with completion state.
- [ ] Architecture documentation updated per `T17`.
- [ ] ADR created per `T18` only if implementation introduces a significant new provider/queue/broker/outbox/service decision.
- [x] Naming mismatch between `transfer-completion-notification` and `transfer-notification` has been reconciled — all artefacts now use the `transfer-completion-notification` slug.

---

# 19. Explicitly Out of Scope

- employee master-data import;
- creating a transfer request;
- Manager approval/rejection;
- HR eligibility validation;
- performing organisational updates;
- Payroll processing implementation;
- IT provisioning implementation;
- Facilities processing implementation;
- downstream orchestration implementation;
- employee withdrawal/cancellation;
- rejection notification unless separately approved;
- intermediate status notifications unless separately approved;
- choosing a new email/SMS/push vendor;
- adding a new queue/broker/outbox solely for this feature without architecture review;
- employee acknowledgement unless approved;
- final notification SLA/retention behaviour until business decides it.

---

# 20. Completion Condition

This test-case file is complete when:

1. `UT01`–`UT14` remain directly traceable to the specification;
2. API01 and API02 success and exception behaviour is fully covered;
3. completion eligibility, confirmation retrieval, employee authorization, recipient resolution, template data, idempotency, retry/failure handling, auditability, frontend rendering, privacy, and cross-feature consistency are represented;
4. each `AC1`–`AC11` maps to one or more tests;
5. `transfer-completion-notification.T01`–`T18` map to test or documentation/ADR verification evidence;
6. unresolved Gate 1 decisions remain clearly blocked rather than invented;
7. the artefact can be used as Gate 2 traceability evidence.

---

# Revision R2 — Stakeholder Access to the Confirmation (2026-09-18)

Derived from transfer-completion-notification.spec.md v1.2.

## Spec-derived cases

| Test ID | Level | Maps to AC | Scenario | Expected |
|---|---|---|---|---|
| transfer-completion-notification.UT15 | API | AC12 | Reporting manager, assigned HR and organisation-level authority each request the confirmation | 200 each, with the correct `accessBasis` |
| transfer-completion-notification.UT16 | Security/API | AC9 | An unrelated viewer requests the confirmation of a transfer that has **not** completed | 403, not 409 |

## Access coverage

## TC-ACC-01 — The subject still reads their own confirmation

- **Maps to:** AC4, AC12
- 200 with `accessBasis`: SELF, and the approved department, location, role and effective date
  unchanged from v1.1.

## TC-ACC-02 — Each stakeholder reads it, with the right reason

- **Maps to:** AC12
- Parameterised over the reporting manager, the assigned HR and the organisation-level authority:
  200, and `accessBasis` matches the relationship.

## TC-ACC-03 — An unrelated viewer is refused, and nothing leaks

- **Maps to:** AC9
- 403, and the body contains no department, location, role, effective date or completion timestamp.

## TC-ACC-04 — Authorisation precedes the completion check

- **Maps to:** AC9
- **Given** an incomplete transfer
- **When** an unrelated viewer asks for its confirmation
- **Then** 403 — never 409
- **And** an **authorised** viewer of the same incomplete transfer still receives 409
- **Rationale:** a 409 would confirm to an unauthorised caller that the request exists and has not
  completed. The ordering is the control, so it is asserted directly rather than assumed.

## TC-ACC-05 — A non-existent request

- **Maps to:** AC9
- 404, for every viewer.

## TC-ACC-06 — The operational endpoint keeps its own guard

- **Maps to:** AC10 of employee-data-access-control
- The completion-notification endpoint remains behind transfer.orchestrate
- **And** the organisation-level authority, holding organisation-wide read, receives 403 from it.

## Revised expectations

| Was (v1.1) | Now (v1.2) | Why |
|---|---|---|
| UT10: an employee accessing another employee's confirmation is denied, enforced by an ownership lookup followed by an existence probe | The same denial, now decided by the shared access rule; the manager, assigned HR, HRVP and authority are allowed | BRD §17.2 CR-008 |
| The refusal order between 403 and 409 was implicit, because only the owner ever got past the ownership lookup | The order is explicit and tested: authorisation first | AC9, with a wider stakeholder set |

## Regression coverage that must stay green

- A notification is a consequence of a committed COMPLETED state and can never produce one
  (AC1, AC2).
- Both the recorded status and the outstanding-activity count must agree before any confirmation is
  produced (UT02, UT03, UT08, UT13, UT14).
- A rejected transfer never produces a confirmation (AC6, UT07).
- Reprocessing is idempotent and produces no contradictory state (AC10, UT11).
- A notification failure never reverts a completed transfer.
- Completion remains auditable (AC11, UT12).