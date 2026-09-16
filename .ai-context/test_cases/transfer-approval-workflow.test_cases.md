# Test Cases: Transfer Approval Workflow

## Test Case Set ID

`transfer-approval-workflow`

## Derived From

- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/plans/transfer-approval-workflow.plan.md`
- `.ai-context/tasks/transfer-approval-workflow.tasks.md`

## Source Status Warning

The source specification is currently **Draft v1.0** and explicitly identifies Gate 1 business questions that must be confirmed before the feature can be treated as Approved.

This test-case file therefore:

- preserves the behaviour explicitly defined by the current specification;
- preserves `transfer-approval-workflow.UT01` through `UT14`;
- expands coverage for frontend, backend/API, persistence, security, concurrency, atomicity, and failure paths;
- does **not** invent answers for unresolved approval-assignment, eligibility, SLA, delegation, reminder, escalation, withdrawal, resubmission, or additional-approval-stage decisions;
- marks decision-dependent scenarios separately.

## Canonical Workflow State

Use `PENDING_HR_APPROVAL` as the canonical HR-pending state for this test set because that is the state defined by the specification and explicitly required by the task file.

The plan contains examples using `PENDING_HR_VALIDATION`; those examples must not override the approved/spec-defined contract.

## Test-First Rules

- Behaviour-bearing implementation tests must be written before implementation.
- Confirm RED before implementation and GREEN afterward.
- Backend authorization is authoritative; hiding buttons is not authorization.
- State transition and approval-history persistence must be atomic.
- Current server-side state must be reloaded/validated before every action.
- Client payload must not control approver identity or arbitrary workflow state.
- Rejected/stale/unauthorised actions must not modify request state or approval history.
- Do not log PII, complete transfer payloads, credentials, or secrets.
- Approval history is business audit data and must not depend only on application logs.

---

# 1. Spec-Derived Test Cases

| Test ID                           | Level                  | Maps to AC | API               | Primary Tasks                     | Scenario                                          | Expected                                                                     |
| --------------------------------- | ---------------------- | ---------- | ----------------- | --------------------------------- | ------------------------------------------------- | ---------------------------------------------------------------------------- |
| `transfer-approval-workflow.UT01` | Backend/Workflow       | AC1        | —                 | T01, T04, T07                     | Submitted transfer enters approval workflow       | Status becomes `PENDING_MANAGER_APPROVAL` and appropriate Manager is pending |
| `transfer-approval-workflow.UT02` | API + Frontend         | AC2        | API01             | T04, T06, T14, T17                | Manager opens assigned request                    | Current and proposed transfer information is returned/displayed              |
| `transfer-approval-workflow.UT03` | Backend/API            | AC3        | API02             | T01, T02, T08, T12, T15           | Manager approves request                          | Decision recorded; status becomes `PENDING_HR_APPROVAL`; HR becomes pending  |
| `transfer-approval-workflow.UT04` | Backend/API + Frontend | AC4        | API03             | T01, T02, T09, T12, T16, T19      | Manager rejects with comment                      | Request becomes `REJECTED`; approval flow stops                              |
| `transfer-approval-workflow.UT05` | Backend/API + Frontend | AC4        | API03             | T09, T16, T19                     | Manager rejects without required comment          | `400`; workflow state/history remain unchanged                               |
| `transfer-approval-workflow.UT06` | API + Frontend         | AC5        | API01             | T05, T06, T10, T14, T17           | HR opens Manager-approved request                 | Transfer information and completed Manager approval are visible              |
| `transfer-approval-workflow.UT07` | Backend/API            | AC6        | API02             | T01, T02, T05, T10, T12, T15      | HR approves eligible request                      | Request becomes `APPROVED`; no approval stakeholder remains pending          |
| `transfer-approval-workflow.UT08` | Backend/API + Frontend | AC7        | API03             | T01, T02, T05, T11, T12, T16, T19 | HR rejects request                                | Request becomes `REJECTED`; downstream processing does not begin             |
| `transfer-approval-workflow.UT09` | Security/API           | AC8        | API01/API02/API03 | T04, T06, T14, T15, T16, T20      | Unauthorised user attempts approval               | `403`; request and approval history remain unchanged                         |
| `transfer-approval-workflow.UT10` | Backend/API            | AC9        | API02             | T01, T03, T06, T13, T15, T20, T21 | Manager submits duplicate approval                | `409`; original decision remains unchanged; no duplicate action              |
| `transfer-approval-workflow.UT11` | Backend/API            | AC9        | API02/API03       | T01, T06, T13, T15, T16, T20, T21 | HR attempts action after request already rejected | `409`; request remains `REJECTED`; no new history                            |
| `transfer-approval-workflow.UT12` | Persistence/Audit      | AC10       | API02             | T02, T08, T10, T12, T15           | Approval is completed                             | Approver, decision, stage, status transition and timestamp are retained      |
| `transfer-approval-workflow.UT13` | Persistence/Audit      | AC10       | API03             | T02, T09, T11, T12, T16           | Rejection is completed                            | Rejector, decision, timestamp and rejection comment are retained             |
| `transfer-approval-workflow.UT14` | Security/API           | AC8        | API02             | T05, T06, T15, T20                | Manager attempts HR approval                      | `403`; HR approval remains pending and workflow is unchanged                 |

---

# 2. Workflow State Transition Coverage

## transfer-approval-workflow.TC-STATE-01 — Submitted request routes to Manager

- **Maps to:** AC1
- **Tasks:** T01, T04, T07
- **Given:** a valid transfer request in `SUBMITTED`
- **When:** approval workflow begins
- **Then:** state becomes `PENDING_MANAGER_APPROVAL`
- **And:** pending stakeholder resolves to the appropriate Manager
- **And:** no downstream transfer processing begins.

## transfer-approval-workflow.TC-STATE-02 — Manager approval transition is valid

- **Maps to:** AC3
- **Tasks:** T01, T08, T12
- **Given:** `PENDING_MANAGER_APPROVAL`
- **When:** authorised Manager approves
- **Then:** state becomes `PENDING_HR_APPROVAL`
- **And:** HR becomes pending.

## transfer-approval-workflow.TC-STATE-03 — Manager rejection transition is valid

- **Maps to:** AC4
- **Tasks:** T01, T09, T12
- **Given:** `PENDING_MANAGER_APPROVAL`
- **When:** authorised Manager rejects with the required comment
- **Then:** state becomes `REJECTED`
- **And:** no stakeholder remains pending.

## transfer-approval-workflow.TC-STATE-04 — HR approval transition is valid

- **Maps to:** AC6
- **Tasks:** T01, T10, T12
- **Given:** `PENDING_HR_APPROVAL`
- **When:** authorised HR approves
- **Then:** state becomes `APPROVED`
- **And:** no approval stakeholder remains pending
- **And:** the request is eligible for downstream processing.

## transfer-approval-workflow.TC-STATE-05 — HR rejection transition is valid

- **Maps to:** AC7
- **Tasks:** T01, T11, T12
- **Given:** `PENDING_HR_APPROVAL`
- **When:** authorised HR rejects with the required rejection comment
- **Then:** state becomes `REJECTED`
- **And:** downstream processing remains blocked.

## transfer-approval-workflow.TC-STATE-06 — Manager cannot skip HR

- **Maps to:** AC3, AC6, AC8
- **Tasks:** T01, T06, T13
- **Given:** request is `PENDING_MANAGER_APPROVAL`
- **When:** a request attempts to move directly to `APPROVED`
- **Then:** transition is rejected
- **And:** no history entry is created.

## transfer-approval-workflow.TC-STATE-07 — Rejected request is terminal for this feature

- **Maps to:** AC4, AC7, AC9
- **Tasks:** T01, T13, T21
- **Given:** request is `REJECTED`
- **When:** Manager or HR tries to approve/reject it again
- **Then:** action is rejected with conflict behaviour
- **And:** request remains `REJECTED`
- **And:** history remains unchanged.

## transfer-approval-workflow.TC-STATE-08 — Approved request cannot be approval-actioned again

- **Maps to:** AC9
- **Tasks:** T01, T13, T21
- **Given:** request is `APPROVED`
- **When:** another approval/rejection action is attempted
- **Then:** action is rejected
- **And:** no duplicate/contradictory approval history is recorded.

---

# 3. API01 — Approval Review API

**Contract:** `GET /api/internal-transfer/requests/{requestId}/approval`

## transfer-approval-workflow.TC-API01-01 — Authorised Manager review success

- **Maps to:** AC2
- **Tasks:** T04, T06, T14, T17
- **Given:** request is `PENDING_MANAGER_APPROVAL`
- **And:** caller is the authorised Manager
- **When:** API01 is called
- **Then:** response is `200 OK`
- **And:** response contains:
  - request ID;
  - employee relevant current organisational information;
  - proposed department/business unit;
  - proposed location;
  - proposed role/job position;
  - effective date;
  - employee-provided reason when present;
  - current request status;
  - pending stakeholder.

## transfer-approval-workflow.TC-API01-02 — Authorised HR review success

- **Maps to:** AC5
- **Tasks:** T05, T06, T14, T17
- **Given:** Manager has approved
- **And:** request is `PENDING_HR_APPROVAL`
- **And:** caller is authorised HR
- **When:** API01 is called
- **Then:** response is `200 OK`
- **And:** required transfer information is returned
- **And:** completed Manager approval information is visible where required by AC5.

## transfer-approval-workflow.TC-API01-03 — Optional reason absent

- **Maps to:** AC2, AC5
- **Tasks:** T14, T17
- **Given:** original transfer request contained no reason
- **When:** authorised approver reviews
- **Then:** API/UI handles the absent reason without failure
- **And:** no fabricated reason is displayed.

## transfer-approval-workflow.TC-API01-04 — Unauthenticated review

- **Maps to:** AC8
- **Tasks:** T06, T14, T20
- **Expected:** `401` with `{ "message": "Authentication required" }`.

## transfer-approval-workflow.TC-API01-05 — Unauthorised review

- **Maps to:** AC8
- **Tasks:** T04, T05, T06, T14, T20
- **Expected:** `403` with the specification-defined review-authorisation response
- **And:** no sensitive transfer data is returned.

## transfer-approval-workflow.TC-API01-06 — Request not found

- **Maps to:** AC2, AC5
- **Tasks:** T14, T21
- **Expected:** `404` with `{ "message": "Transfer request not found" }`.

## transfer-approval-workflow.TC-API01-07 — Request ID enumeration does not grant access

- **Maps to:** AC8
- **Tasks:** T06, T14, T20
- **Given:** authenticated user knows another transfer request ID
- **When:** they call API01
- **Then:** they still receive authorisation denial
- **And:** ownership/approval rights are not inferred from possession of the ID.

---

# 4. API02 — Approval Decision API

**Contract:** `POST /api/internal-transfer/requests/{requestId}/approval`

Payload:

```json
{
  "decision": "APPROVE",
  "comment": "string|null"
}
```

## transfer-approval-workflow.TC-API02-01 — Manager approval success

- **Maps to:** AC3, AC10
- **Tasks:** T08, T12, T15
- **Expected:** `200 OK`
- **And:** `completedBy = MANAGER`
- **And:** `requestStatus = PENDING_HR_APPROVAL`
- **And:** `pendingWith = HR`.

## transfer-approval-workflow.TC-API02-02 — HR approval success

- **Maps to:** AC6, AC10
- **Tasks:** T10, T12, T15
- **Expected:** `200 OK`
- **And:** `completedBy = HR`
- **And:** `requestStatus = APPROVED`
- **And:** `pendingWith = null`.

## transfer-approval-workflow.TC-API02-03 — Optional approval comment

- **Maps to:** AC3, AC6, AC10
- **Tasks:** T08, T10, T15
- **Input:** `comment = null`
- **Expected:** valid approval remains acceptable because API02 defines approval comment as nullable.

## transfer-approval-workflow.TC-API02-04 — Invalid decision payload

- **Maps to:** AC8, AC9
- **Tasks:** T15, T20, T21
- **Input:** unsupported/malformed decision
- **Expected:** `400` with `{ "message": "Invalid approval decision" }`
- **And:** no state/history change.

## transfer-approval-workflow.TC-API02-05 — Client attempts arbitrary state injection

- **Maps to:** AC8, AC9
- **Tasks:** T06, T15, T20
- **Input:** payload includes `requestStatus`, `pendingWith`, stage, or approver identity
- **Expected:** client cannot control workflow state/approver
- **And:** server derives state and actor from authoritative data.

## transfer-approval-workflow.TC-API02-06 — Unauthenticated approval

- **Maps to:** AC8
- **Tasks:** T06, T15, T20
- **Expected:** `401`; no mutation.

## transfer-approval-workflow.TC-API02-07 — Unauthorised approval

- **Maps to:** AC8
- **Tasks:** T06, T15, T20
- **Expected:** `403` with `{ "message": "You are not authorised to approve this request" }`
- **And:** no mutation.

## transfer-approval-workflow.TC-API02-08 — Request not found

- **Maps to:** AC9
- **Tasks:** T15, T21
- **Expected:** `404`; no history created.

## transfer-approval-workflow.TC-API02-09 — Already-actioned/stale approval

- **Maps to:** AC9
- **Tasks:** T13, T15, T18, T21
- **Expected:** `409` with `{ "message": "Request is not available for approval" }`
- **And:** original decision is preserved.

---

# 5. API03 — Rejection API

**Contract:** `POST /api/internal-transfer/requests/{requestId}/rejection`

Payload:

```json
{
  "decision": "REJECT",
  "comment": "string"
}
```

## transfer-approval-workflow.TC-API03-01 — Manager rejection success

- **Maps to:** AC4, AC10
- **Tasks:** T09, T12, T16
- **Given:** Manager is current authorised approver
- **And:** valid non-empty comment supplied
- **Expected:** `200 OK`
- **And:** state becomes `REJECTED`
- **And:** `pendingWith = null`
- **And:** decision/comment/audit metadata are persisted.

## transfer-approval-workflow.TC-API03-02 — HR rejection success

- **Maps to:** AC7, AC10
- **Tasks:** T11, T12, T16
- **Given:** authorised HR is current approver
- **Expected:** `200 OK`; request becomes `REJECTED`; downstream processing does not begin.

## transfer-approval-workflow.TC-API03-03 — Missing rejection comment

- **Maps to:** AC4, AC7
- **Tasks:** T09, T11, T16, T19, T21
- **Expected:** `400` with `{ "message": "Rejection comment is required" }`
- **And:** no state/history change.

## transfer-approval-workflow.TC-API03-04 — Empty/invalid rejection comment

- **Maps to:** AC4, AC7
- **Tasks:** T09, T11, T16, T19
- **Expected:** controlled `400`
- **And:** no state/history change.

## transfer-approval-workflow.TC-API03-05 — Unauthenticated rejection

- **Maps to:** AC8
- **Tasks:** T06, T16, T20
- **Expected:** `401`; no mutation.

## transfer-approval-workflow.TC-API03-06 — Unauthorised rejection

- **Maps to:** AC8
- **Tasks:** T06, T16, T20
- **Expected:** `403`; no mutation.

## transfer-approval-workflow.TC-API03-07 — Request not found

- **Maps to:** AC9
- **Tasks:** T16, T21
- **Expected:** `404`; no history created.

## transfer-approval-workflow.TC-API03-08 — Already-actioned/stale rejection

- **Maps to:** AC9
- **Tasks:** T13, T16, T19, T21
- **Expected:** `409` with `{ "message": "Request is not available for rejection" }`
- **And:** original decision remains unchanged.

---

# 6. Manager Actor Resolution and Authorization

## transfer-approval-workflow.TC-MGR-01 — Correct Manager resolves from authoritative data

- **Maps to:** AC1, AC2, AC8
- **Tasks:** T04
- **Expected:** current approver is resolved through authoritative employee/organisation relationship; client does not select approver.

## transfer-approval-workflow.TC-MGR-02 — Unrelated Manager cannot review/action

- **Maps to:** AC8
- **Tasks:** T04, T06, T20
- **Expected:** review/action denied; state/history unchanged.

## transfer-approval-workflow.TC-MGR-03 — Employee cannot self-approve

- **Maps to:** AC8
- **Tasks:** T06, T20
- **Expected:** direct API attempt is denied even if employee knows request ID.

## transfer-approval-workflow.TC-MGR-04 — Manager cannot perform HR stage

- **Maps to:** AC8
- **Tasks:** T05, T06, T15, T16, T20
- **Given:** Manager previously approved and state is `PENDING_HR_APPROVAL`
- **When:** same Manager attempts approve/reject
- **Then:** action is denied
- **And:** HR stage remains pending.

## transfer-approval-workflow.TC-MGR-05 — Payload cannot override Manager

- **Maps to:** AC8
- **Tasks:** T04, T06, T20
- **Input:** manipulated manager/approver identifier in request body
- **Expected:** ignored/rejected; authoritative Manager relationship controls authorization.

---

# 7. HR Actor Resolution and Authorization

## transfer-approval-workflow.TC-HR-01 — Authorised HR can review HR-pending request

- **Maps to:** AC5
- **Tasks:** T05, T06, T14
- **Expected:** access granted and required review information returned.

## transfer-approval-workflow.TC-HR-02 — Authorised HR can approve

- **Maps to:** AC6
- **Tasks:** T05, T10, T15
- **Expected:** request becomes `APPROVED`.

## transfer-approval-workflow.TC-HR-03 — Authorised HR can reject

- **Maps to:** AC7
- **Tasks:** T05, T11, T16
- **Expected:** request becomes `REJECTED`.

## transfer-approval-workflow.TC-HR-04 — Normal employee cannot perform HR action

- **Maps to:** AC8
- **Tasks:** T05, T06, T20
- **Expected:** `403`; no mutation.

## transfer-approval-workflow.TC-HR-05 — Non-HR privileged user cannot gain HR approval by direct API call

- **Maps to:** AC8
- **Tasks:** T05, T06, T20
- **Expected:** server-side permission check denies action.

---

# 8. Approval History and Auditability

## transfer-approval-workflow.TC-AUDIT-01 — Manager approval creates one history entry

- **Maps to:** AC3, AC10
- **Tasks:** T02, T08, T12
- **Expected persisted data:** transfer request reference, Manager stage, `APPROVE`, actor, previous status, new status, timestamp, optional comment.

## transfer-approval-workflow.TC-AUDIT-02 — Manager rejection creates one history entry

- **Maps to:** AC4, AC10
- **Tasks:** T02, T09, T12
- **Expected:** `REJECT` action, actor, rejection comment, previous/new status and timestamp retained.

## transfer-approval-workflow.TC-AUDIT-03 — HR approval creates a second append-only history entry

- **Maps to:** AC6, AC10
- **Tasks:** T02, T10, T12
- **Given:** Manager approval history already exists
- **Expected:** HR approval is appended; Manager history is not overwritten.

## transfer-approval-workflow.TC-AUDIT-04 — HR rejection preserves Manager approval history

- **Maps to:** AC7, AC10
- **Tasks:** T02, T11, T12
- **Expected:** HR rejection is appended while the earlier Manager approval remains intact.

## transfer-approval-workflow.TC-AUDIT-05 — Duplicate/stale action creates no new history entry

- **Maps to:** AC9, AC10
- **Tasks:** T02, T03, T13, T21
- **Expected:** existing audit history remains unchanged.

## transfer-approval-workflow.TC-AUDIT-06 — Audit history is independent of application logs

- **Maps to:** AC10
- **Tasks:** T02, T23
- **Expected:** persisted workflow action data is sufficient to reconstruct actor, action, stage, timestamp and comment where applicable.

---

# 9. Atomicity and Transaction Failure Coverage

## transfer-approval-workflow.TC-TXN-01 — History insert fails

- **Maps to:** AC9, AC10
- **Tasks:** T12, T21
- **Given:** approval/rejection is otherwise valid
- **And:** history insert fails
- **Expected:** entire operation rolls back
- **And:** transfer status is unchanged
- **And:** no partial history exists.

## transfer-approval-workflow.TC-TXN-02 — Request state update fails

- **Maps to:** AC9, AC10
- **Tasks:** T12, T21
- **Given:** history insertion has begun/succeeded within transaction
- **And:** request status update fails
- **Expected:** entire transaction rolls back
- **And:** history entry is not committed.

## transfer-approval-workflow.TC-TXN-03 — Authorization failure never starts committed workflow mutation

- **Maps to:** AC8
- **Tasks:** T06, T12, T21
- **Expected:** state/history unchanged.

## transfer-approval-workflow.TC-TXN-04 — Validation failure leaves workflow unchanged

- **Maps to:** AC4, AC7, AC9
- **Tasks:** T09, T11, T12, T21
- **Example:** missing rejection comment
- **Expected:** no history insert and no state change.

---

# 10. Concurrency and Stale-Action Coverage

## transfer-approval-workflow.TC-CON-01 — Concurrent duplicate Manager approvals

- **Maps to:** AC9
- **Tasks:** T13, T15, T21
- **Given:** two simultaneous Manager approval requests against the same `PENDING_MANAGER_APPROVAL` request
- **Expected:** only one transition succeeds
- **And:** one Manager approval history entry exists
- **And:** losing/stale action receives controlled conflict behaviour.

## transfer-approval-workflow.TC-CON-02 — Concurrent Manager approve vs reject

- **Maps to:** AC9
- **Tasks:** T13, T15, T16, T21
- **Given:** concurrent valid approve and reject attempts for same pending Manager stage
- **Expected:** only one business decision is committed
- **And:** final state/history are internally consistent
- **And:** second action is rejected as stale/conflicting.

## transfer-approval-workflow.TC-CON-03 — Concurrent duplicate HR approvals

- **Maps to:** AC9
- **Tasks:** T13, T15, T21
- **Expected:** exactly one HR decision can win; no duplicate audit activity.

## transfer-approval-workflow.TC-CON-04 — Stale Manager UI after another action

- **Maps to:** AC9
- **Tasks:** T13, T18, T19, T21
- **Given:** UI loaded a pending request
- **And:** server state changes before action
- **Expected:** API returns `409`
- **And:** UI refreshes latest server state
- **And:** stale action does not mutate state/history.

## transfer-approval-workflow.TC-CON-05 — Stale HR UI after another HR action

- **Maps to:** AC9
- **Tasks:** T13, T18, T19, T21
- **Expected:** same controlled conflict/refresh behaviour.

---

# 11. Frontend Review Screen Coverage

## transfer-approval-workflow.TC-FE-01 — Manager review screen renders required data

- **Maps to:** AC2
- **Tasks:** T17
- **Expected UI:** relevant current organisation data, proposed department, location, role/job position, effective date, optional reason, request status and pending stakeholder.

## transfer-approval-workflow.TC-FE-02 — HR review screen renders required data

- **Maps to:** AC5
- **Tasks:** T17
- **Expected:** transfer data plus visibility of completed Manager approval.

## transfer-approval-workflow.TC-FE-03 — Optional reason absent

- **Maps to:** AC2, AC5
- **Tasks:** T17
- **Expected:** UI remains valid and does not display misleading placeholder data as a real reason.

## transfer-approval-workflow.TC-FE-04 — Review loading state

- **Maps to:** AC2, AC5
- **Tasks:** T17
- **Expected:** controlled loading state while API01 is pending.

## transfer-approval-workflow.TC-FE-05 — Review authorization error

- **Maps to:** AC8
- **Tasks:** T17, T20
- **Given:** API01 returns `403`
- **Expected:** approval data/actions are not exposed; controlled error shown.

## transfer-approval-workflow.TC-FE-06 — Review not-found error

- **Maps to:** AC2, AC5
- **Tasks:** T17
- **Given:** API01 returns `404`
- **Expected:** controlled not-found state.

---

# 12. Frontend Approve Action Coverage

## transfer-approval-workflow.TC-FE-APP-01 — Manager approve

- **Maps to:** AC3
- **Tasks:** T18
- **Expected:** API02 called; success state reflects `PENDING_HR_APPROVAL`; request refreshes/removes from Manager pending view.

## transfer-approval-workflow.TC-FE-APP-02 — HR approve

- **Maps to:** AC6
- **Tasks:** T18
- **Expected:** API02 called; success state reflects `APPROVED`; request refreshes/removes from HR pending view.

## transfer-approval-workflow.TC-FE-APP-03 — Approval button disabled while request is processing

- **Maps to:** AC9
- **Tasks:** T18
- **Expected:** repeated UI clicks are prevented while request is in flight; backend remains authoritative against duplicates.

## transfer-approval-workflow.TC-FE-APP-04 — Approval authorization error

- **Maps to:** AC8
- **Tasks:** T18
- **Given:** API02 returns `403`
- **Expected:** controlled error; UI does not show successful approval.

## transfer-approval-workflow.TC-FE-APP-05 — Approval stale conflict

- **Maps to:** AC9
- **Tasks:** T18
- **Given:** API02 returns `409`
- **Expected:** controlled conflict message/state
- **And:** latest workflow state is refreshed.

## transfer-approval-workflow.TC-FE-APP-06 — Approval not-found response

- **Maps to:** AC9
- **Tasks:** T18
- **Given:** API02 returns `404`
- **Expected:** controlled not-found state; no false success.

---

# 13. Frontend Reject Action Coverage

## transfer-approval-workflow.TC-FE-REJ-01 — Manager reject with valid comment

- **Maps to:** AC4
- **Tasks:** T19
- **Expected:** API03 called; success state reflects `REJECTED`.

## transfer-approval-workflow.TC-FE-REJ-02 — HR reject with valid comment

- **Maps to:** AC7
- **Tasks:** T19
- **Expected:** API03 called; success state reflects `REJECTED`.

## transfer-approval-workflow.TC-FE-REJ-03 — Missing rejection comment blocked in UI

- **Maps to:** AC4, AC7
- **Tasks:** T19
- **Expected:** validation shown and API03 is not submitted with missing required comment.
- **Note:** backend API03 independently enforces the same rule.

## transfer-approval-workflow.TC-FE-REJ-04 — Reject button disabled while processing

- **Maps to:** AC9
- **Tasks:** T19
- **Expected:** repeated UI submissions are prevented while request is in flight.

## transfer-approval-workflow.TC-FE-REJ-05 — Rejection authorization error

- **Maps to:** AC8
- **Tasks:** T19
- **Given:** API03 returns `403`
- **Expected:** controlled error; no false rejection success state.

## transfer-approval-workflow.TC-FE-REJ-06 — Rejection stale conflict

- **Maps to:** AC9
- **Tasks:** T19
- **Given:** API03 returns `409`
- **Expected:** latest workflow state is refreshed and stale UI is reconciled.

---

# 14. Security and Privilege-Escalation Coverage

## transfer-approval-workflow.TC-SEC-01 — Unauthenticated direct API action

- **Maps to:** AC8
- **Tasks:** T20
- **Expected:** `401`; no workflow mutation.

## transfer-approval-workflow.TC-SEC-02 — Horizontal privilege escalation by unrelated Manager

- **Maps to:** AC8
- **Tasks:** T04, T06, T20
- **Expected:** `403`; possession of request ID grants no approval capability.

## transfer-approval-workflow.TC-SEC-03 — Vertical privilege escalation: employee → Manager/HR action

- **Maps to:** AC8
- **Tasks:** T06, T20
- **Expected:** denied; state/history unchanged.

## transfer-approval-workflow.TC-SEC-04 — Vertical privilege escalation: Manager → HR action

- **Maps to:** AC8
- **Tasks:** T05, T06, T20
- **Expected:** denied while HR stage remains pending.

## transfer-approval-workflow.TC-SEC-05 — Non-HR user attempts HR action

- **Maps to:** AC8
- **Tasks:** T05, T06, T20
- **Expected:** denied.

## transfer-approval-workflow.TC-SEC-06 — Request ID enumeration

- **Maps to:** AC8
- **Tasks:** T20
- **Expected:** changing/enumerating IDs never bypasses request-specific actor authorization.

## transfer-approval-workflow.TC-SEC-07 — Rejection comment treated as untrusted text

- **Maps to:** AC4, AC7, AC10
- **Tasks:** T09, T11, T16, T19, T20
- **Input:** markup/script-like or SQL-like text as comment
- **Expected:** input is treated as data and never executed
- **And:** persistence uses safe parameterised operations.

## transfer-approval-workflow.TC-SEC-08 — No full transfer payload in logs

- **Maps to:** AC10
- **Tasks:** T20, T21
- **Expected:** operational logs do not dump complete transfer/employee payloads.

## transfer-approval-workflow.TC-SEC-09 — No secrets/credentials in workflow history

- **Maps to:** AC10
- **Tasks:** T02, T20
- **Expected:** history contains only business audit data required by the design, not secrets or credentials.

## transfer-approval-workflow.TC-SEC-10 — Safe error responses

- **Maps to:** AC8, AC9
- **Tasks:** T20, T21
- **Expected:** errors do not expose stack traces, raw SQL, credentials, connection information, or unnecessary PII.

---

# 15. Persistence and Data Integrity Coverage

## transfer-approval-workflow.TC-DB-01 — Valid approval action references existing transfer request

- **Maps to:** AC10
- **Tasks:** T02, T03
- **Expected:** valid history insertion succeeds.

## transfer-approval-workflow.TC-DB-02 — Invalid transfer request reference rejected

- **Maps to:** AC9, AC10
- **Tasks:** T03
- **Expected:** persistence constraint/repository rejects invalid reference without orphan history.

## transfer-approval-workflow.TC-DB-03 — Historical actions are append-only

- **Maps to:** AC10
- **Tasks:** T02
- **Expected:** later HR action does not overwrite Manager action.

## transfer-approval-workflow.TC-DB-04 — Workflow query returns currently actionable state only

- **Maps to:** AC2, AC5, AC9
- **Tasks:** T03, T14
- **Expected:** query/data access honours current request state and actor authorization.

## transfer-approval-workflow.TC-DB-05 — Duplicate/stale persistence safeguard

- **Maps to:** AC9
- **Tasks:** T03, T13
- **Expected:** persistence/concurrency strategy prevents two valid decisions for one completed stage.

---

# 16. Downstream Boundary Coverage

## transfer-approval-workflow.TC-DOWN-01 — Manager approval does not start downstream processing

- **Maps to:** AC3
- **Tasks:** T08
- **Expected:** request is only `PENDING_HR_APPROVAL`; no downstream execution starts.

## transfer-approval-workflow.TC-DOWN-02 — Manager rejection blocks downstream processing

- **Maps to:** AC4
- **Tasks:** T09
- **Expected:** `REJECTED`; no HR/downstream continuation.

## transfer-approval-workflow.TC-DOWN-03 — HR rejection blocks downstream processing

- **Maps to:** AC7
- **Tasks:** T11
- **Expected:** `REJECTED`; downstream processing does not begin.

## transfer-approval-workflow.TC-DOWN-04 — HR approval means approval complete, not transfer complete

- **Maps to:** AC6
- **Tasks:** T10, T22, T23
- **Expected:** state is `APPROVED`
- **And:** this is not interpreted as final organisational transfer completion.

---

# 17. API Exception Contract Matrix

| API   | Case                                  | HTTP | Expected Response/Behaviour                  | Maps to |
| ----- | ------------------------------------- | ---: | -------------------------------------------- | ------- |
| API01 | Unauthenticated review                |  401 | `Authentication required`                    | AC8     |
| API01 | Unauthorised review                   |  403 | Review denied; no sensitive payload          | AC8     |
| API01 | Request not found                     |  404 | `Transfer request not found`                 | AC2/AC5 |
| API02 | Invalid approval decision             |  400 | `Invalid approval decision`; no mutation     | AC8/AC9 |
| API02 | Unauthenticated                       |  401 | `Authentication required`                    | AC8     |
| API02 | Wrong/currently unauthorised approver |  403 | Approval denied                              | AC8     |
| API02 | Request not found                     |  404 | `Transfer request not found`                 | AC9     |
| API02 | Stale/already actioned                |  409 | `Request is not available for approval`      | AC9     |
| API03 | Missing/invalid rejection comment     |  400 | `Rejection comment is required`; no mutation | AC4/AC7 |
| API03 | Unauthenticated                       |  401 | `Authentication required`                    | AC8     |
| API03 | Wrong/currently unauthorised rejector |  403 | Rejection denied                             | AC8     |
| API03 | Request not found                     |  404 | `Transfer request not found`                 | AC9     |
| API03 | Stale/already actioned                |  409 | `Request is not available for rejection`     | AC9     |

---

# 18. Decision-Dependent / Gate 1 Blocked Scenarios

The source spec explicitly identifies the following as unresolved business decisions. Do not encode invented behaviour until Gate 1 resolves them.

| Test ID                                | Open Business Decision                                                             | Status                                                  | Test Coverage After Decision                         |
| -------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------- | ---------------------------------------------------- |
| `transfer-approval-workflow.TC-DEC-01` | Is approving Manager the current Manager, destination Manager, or another Manager? | BLOCKED                                                 | Actor-resolution positive/negative matrix            |
| `transfer-approval-workflow.TC-DEC-02` | Is destination-manager approval required?                                          | BLOCKED                                                 | Additional approval-stage sequence tests             |
| `transfer-approval-workflow.TC-DEC-03` | Exact HR eligibility rules                                                         | BLOCKED                                                 | HR eligible/ineligible data-rule matrix              |
| `transfer-approval-workflow.TC-DEC-04` | Is rejection final?                                                                | BLOCKED beyond current feature state                    | Reopen/resubmit behaviour if approved                |
| `transfer-approval-workflow.TC-DEC-05` | Are rejection comments always mandatory?                                           | BLOCKED at Gate 1 despite current AC/API requiring them | Update API03/AC4/AC7 test matrix if decision changes |
| `transfer-approval-workflow.TC-DEC-06` | Approval delegation/substitution                                                   | BLOCKED                                                 | Delegate authorization tests                         |
| `transfer-approval-workflow.TC-DEC-07` | Approval SLA                                                                       | BLOCKED                                                 | SLA timing tests                                     |
| `transfer-approval-workflow.TC-DEC-08` | Reminders/escalations                                                              | BLOCKED / OUT OF CURRENT SCOPE                          | Reminder/escalation workflow tests                   |
| `transfer-approval-workflow.TC-DEC-09` | Employee withdrawal while pending                                                  | BLOCKED / OUT OF CURRENT SCOPE                          | Withdrawal and race-condition tests                  |
| `transfer-approval-workflow.TC-DEC-10` | Edit/resubmit after rejection                                                      | BLOCKED / OUT OF CURRENT SCOPE                          | Resubmission lifecycle tests                         |
| `transfer-approval-workflow.TC-DEC-11` | Who may view approval/rejection comments?                                          | BLOCKED                                                 | Read-authorisation tests for comments                |
| `transfer-approval-workflow.TC-DEC-12` | Additional approval levels for some transfer types                                 | BLOCKED                                                 | Conditional workflow-stage tests                     |

---

# 19. Acceptance-Criteria Coverage Matrix

| Acceptance Criterion | Main Coverage                                                                                                                                                                                                                                    |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| AC1                  | UT01, TC-STATE-01, TC-MGR-01                                                                                                                                                                                                                     |
| AC2                  | UT02, TC-API01-01, TC-API01-03, TC-API01-06, TC-FE-01, TC-FE-03, TC-FE-04, TC-FE-06                                                                                                                                                              |
| AC3                  | UT03, TC-STATE-02, TC-STATE-06, TC-API02-01, TC-API02-03, TC-AUDIT-01, TC-FE-APP-01, TC-DOWN-01                                                                                                                                                  |
| AC4                  | UT04, UT05, TC-STATE-03, TC-STATE-07, TC-API03-01, TC-API03-03, TC-API03-04, TC-AUDIT-02, TC-TXN-04, TC-FE-REJ-01, TC-FE-REJ-03, TC-SEC-07, TC-DOWN-02                                                                                           |
| AC5                  | UT06, TC-API01-02, TC-API01-03, TC-HR-01, TC-FE-02–TC-FE-04                                                                                                                                                                                      |
| AC6                  | UT07, TC-STATE-04, TC-STATE-06, TC-API02-02, TC-API02-03, TC-HR-02, TC-AUDIT-03, TC-FE-APP-02, TC-DOWN-04                                                                                                                                        |
| AC7                  | UT08, TC-STATE-05, TC-STATE-07, TC-API03-02–TC-API03-04, TC-HR-03, TC-AUDIT-04, TC-TXN-04, TC-FE-REJ-02–TC-FE-REJ-03, TC-SEC-07, TC-DOWN-03                                                                                                      |
| AC8                  | UT09, UT14, TC-API01-04–TC-API01-07, TC-API02-04–TC-API02-07, TC-API03-05–TC-API03-06, TC-MGR-02–TC-MGR-05, TC-HR-04–TC-HR-05, TC-TXN-03, TC-FE-05, TC-FE-APP-04, TC-FE-REJ-05, TC-SEC-01–TC-SEC-06, TC-SEC-10                                   |
| AC9                  | UT10, UT11, TC-STATE-07–TC-STATE-08, TC-API02-04–TC-API02-05, TC-API02-08–TC-API02-09, TC-API03-07–TC-API03-08, TC-AUDIT-05, TC-TXN-01–TC-TXN-02, TC-TXN-04, TC-CON-01–TC-CON-05, TC-FE-APP-03/05/06, TC-FE-REJ-04/06, TC-DB-02/04/05, TC-SEC-10 |
| AC10                 | UT12, UT13, TC-API02-01–TC-API02-03, TC-API03-01–TC-API03-02, TC-AUDIT-01–TC-AUDIT-06, TC-TXN-01–TC-TXN-02, TC-SEC-07–TC-SEC-09, TC-DB-01–TC-DB-03                                                                                               |

---

# 20. Task Coverage Matrix

| Task | Test Coverage                                                                                                               |
| ---- | --------------------------------------------------------------------------------------------------------------------------- |
| T01  | UT01, UT03, UT04, UT07, UT08, UT10, UT11; TC-STATE-01–08                                                                    |
| T02  | UT03, UT04, UT07, UT08, UT12, UT13; TC-AUDIT-01–06, TC-DB-01/03                                                             |
| T03  | TC-AUDIT-05, TC-DB-01–05, TC-CON-\* where persistence safeguards apply                                                      |
| T04  | UT01, UT02, UT09; TC-MGR-01/02/05, TC-API01-01/05/07                                                                        |
| T05  | UT06, UT07, UT08, UT14; TC-HR-01–05, TC-MGR-04                                                                              |
| T06  | UT02, UT06, UT09–UT11, UT14; authorization/security/API negative cases                                                      |
| T07  | UT01, TC-STATE-01                                                                                                           |
| T08  | UT03, UT12; TC-API02-01/03, TC-AUDIT-01, TC-DOWN-01                                                                         |
| T09  | UT04, UT05, UT13; TC-API03-01/03/04, TC-AUDIT-02, TC-DOWN-02                                                                |
| T10  | UT06, UT07, UT12; TC-API02-02/03, TC-HR-01/02, TC-AUDIT-03, TC-DOWN-04                                                      |
| T11  | UT08, UT13; TC-API03-02/03/04, TC-HR-03, TC-AUDIT-04, TC-DOWN-03                                                            |
| T12  | All successful state/history operations plus TC-TXN-01–04                                                                   |
| T13  | UT10, UT11; TC-STATE-07/08, TC-CON-01–05, TC-DB-05                                                                          |
| T14  | UT02, UT06, UT09; TC-API01-01–07                                                                                            |
| T15  | UT03, UT07, UT09–UT12, UT14; TC-API02-01–09                                                                                 |
| T16  | UT04, UT05, UT08, UT09, UT11, UT13; TC-API03-01–08                                                                          |
| T17  | UT02, UT06; TC-FE-01–06                                                                                                     |
| T18  | TC-FE-APP-01–06; stale/concurrency UI cases                                                                                 |
| T19  | UT04, UT05, UT08; TC-FE-REJ-01–06                                                                                           |
| T20  | UT09–UT11, UT14; TC-SEC-01–10 plus authorization manipulation cases                                                         |
| T21  | TC-TXN-01–04, TC-CON-01–05, request-not-found, invalid-state and stale-action cases                                         |
| T22  | Documentation verification: workflow states, history, auth boundary, transaction/concurrency design, `APPROVED ≠ COMPLETED` |
| T23  | Entire test file and AC/API/task traceability evidence                                                                      |

---

# 21. Gate 2 Evidence Checklist

Before the feature is marked Gate-2-ready:

- [ ] Source specification has passed Gate 1 or all unresolved decisions affecting implementation are formally resolved.
- [ ] `UT01`–`UT14` are preserved and implemented at the appropriate level.
- [ ] Every `AC1`–`AC10` has explicit passing test evidence.
- [ ] API01 `200/401/403/404` behaviour matches the spec.
- [ ] API02 `200/400/401/403/404/409` behaviour matches the spec.
- [ ] API03 `200/400/401/403/404/409` behaviour matches the spec.
- [ ] Tests were written and observed RED before implementation where applicable.
- [ ] Manager approver resolution uses authoritative data.
- [ ] HR authorization is server-side and reuses approved portal permission mechanisms.
- [ ] Employee cannot self-approve.
- [ ] Unrelated Manager cannot approve/reject.
- [ ] Manager cannot perform HR approval/rejection.
- [ ] Request-ID enumeration grants no approval rights.
- [ ] Client cannot inject approver identity or arbitrary workflow state.
- [ ] Manager approval transitions only to `PENDING_HR_APPROVAL`.
- [ ] HR approval transitions to `APPROVED`.
- [ ] Manager/HR rejection transitions to `REJECTED`.
- [ ] Rejection comment rule matches the final approved specification.
- [ ] Completed/stale approval stages return controlled conflict and do not mutate state/history.
- [ ] Concurrent actions cannot produce contradictory or duplicate valid decisions.
- [ ] State update and action-history persistence are atomic.
- [ ] Database failure rolls back both current state and history.
- [ ] Audit history is append-oriented and reconstructable independently of logs.
- [ ] Sensitive employee information/full transfer payloads are not unnecessarily logged.
- [ ] Error responses do not leak internal implementation details.
- [ ] `APPROVED` is not represented as operational transfer `COMPLETED`.
- [ ] Downstream processing is not started after Manager approval or any rejection.
- [ ] Architecture documentation is updated per T22.
- [ ] Traceability is demonstrable: `BRD → Spec → AC → Test → Plan → Task → RED → Implementation → GREEN → Gate 2`.

---

# 22. Explicitly Out of Scope for This Test File

The following are not owned by `transfer-approval-workflow`:

- employee master-data import;
- creation of an internal transfer request;
- editing a submitted transfer request;
- employee withdrawal/cancellation unless separately approved;
- Payroll update execution;
- IT access provisioning/de-provisioning;
- Facilities arrangements;
- final organisational assignment update;
- detailed downstream orchestration;
- final transfer completion notification;
- reminder/escalation workflow unless separately approved;
- a new workflow engine;
- final transfer completion semantics beyond the explicit `APPROVED ≠ COMPLETED` boundary.

Cross-feature end-to-end scenarios should be placed in `.ai-context/test_cases/_integration.md` or the owning feature's test-case file.

---

# 23. Completion Condition

This test-case artefact is complete when:

1. `UT01`–`UT14` remain traceable to the source specification;
2. all three API contracts are covered for success and every specified exception;
3. workflow-state, actor, authorization, audit, transaction, concurrency, stale-action, frontend, and security paths are represented;
4. every `AC1`–`AC10` maps to implementation tasks and test evidence;
5. unresolved Gate 1 business decisions are not silently invented;
6. `PENDING_HR_APPROVAL` remains the canonical HR-pending state unless the specification is formally revised;
7. the resulting evidence can be used directly during Gate 2 review.
