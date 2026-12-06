# Test Cases: Transfer Downstream Orchestration

## Test Case Set ID

`transfer-downstream-orchestration`

## Derived From

- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/plans/transfer-downstream-orchestration.plan.md`
- `.ai-context/tasks/transfer-downstream-orchestration.tasks.md`

## Source Status Warning

> **Superseded 2026-12-06.** The source specification is now **Approved v1.1**; its Gate 1 questions were answered on 2026-09-16. The warning below is retained as history — the decision-dependent scenarios in this file are no longer conditional.

The source specification is **Draft v1.0** and contains unresolved Gate 1 business decisions.

This file therefore:

- preserves the spec-derived IDs `transfer-downstream-orchestration.UT01` through `UT16`;
- expands coverage for API exceptions, authorization, invalid transitions, duplicate orchestration, duplicate completion, timeout, retry, partial failure, database failure, concurrency, safe error exposure, status-tracking integration, and security/privacy;
- does **not** invent Payroll, IT, Facilities applicability rules;
- does **not** invent effective-date timing;
- does **not** invent retry counts/backoff, SLA/escalation behaviour, cancellation, compensation, or real external integration contracts;
- marks decision-dependent scenarios as `BLOCKED / DECISION REQUIRED`.

## Core Invariants

1. Downstream orchestration starts only after all required approvals are complete.
2. Rejected or pending requests never create downstream activity rows.
3. `ORGANISATIONAL_UPDATE` is required only because the current Draft v1.0 spec assumes it; Gate 1 may change this.
4. Payroll, IT, and Facilities applicability must come from approved business rules.
5. Duplicate orchestration must not create duplicate activities.
6. A required activity in `NOT_STARTED`, `PENDING`, `IN_PROGRESS`, or `FAILED` prevents overall completion.
7. `NOT_REQUIRED` does not block completion.
8. Failure of one activity must not erase completed outcomes of other activities.
9. Unknown/timeout responses must never be treated as success.
10. Downstream updates must be authenticated, authorised, state-valid, auditable, and scoped to the correct transfer/activity.
11. Employee-facing progress must expose business-safe state only, not raw provider/technical errors.
12. External side effects cannot be rolled back merely by rolling back the local PostgreSQL transaction.

---

# 1. Spec-Derived Test Cases

| Test ID                                  | Level                   | Maps to AC | API   | Primary Tasks           | Scenario                                    | Expected                                                            |
| ---------------------------------------- | ----------------------- | ---------- | ----- | ----------------------- | ------------------------------------------- | ------------------------------------------------------------------- |
| `transfer-downstream-orchestration.UT01` | Backend/API             | AC1        | API01 | T03, T05, T06           | Fully approved request enters orchestration | Required activities identified; processing starts                   |
| `transfer-downstream-orchestration.UT02` | Backend/API             | AC2        | API01 | T03, T06                | Manager approval pending                    | Orchestration rejected; no activity created                         |
| `transfer-downstream-orchestration.UT03` | Backend/API             | AC2        | API01 | T03, T06                | HR approval pending                         | Orchestration rejected                                              |
| `transfer-downstream-orchestration.UT04` | Backend/API             | AC2        | API01 | T03, T06                | Request rejected                            | Downstream processing does not start                                |
| `transfer-downstream-orchestration.UT05` | Persistence/Handler     | AC3        | —     | T01, T04, T05, T07      | Approved transfer begins                    | Organisational update activity created                              |
| `transfer-downstream-orchestration.UT06` | Backend/Adapter         | AC4        | —     | T01, T04, T05, T08      | Payroll applicable                          | Payroll activity becomes outstanding                                |
| `transfer-downstream-orchestration.UT07` | Backend/Adapter         | AC5        | —     | T01, T04, T05, T08      | Payroll not applicable                      | Payroll is `NOT_REQUIRED` or excluded and does not block completion |
| `transfer-downstream-orchestration.UT08` | Backend/Adapter         | AC6        | —     | T01, T04, T05, T09      | IT changes applicable                       | IT activity initiated                                               |
| `transfer-downstream-orchestration.UT09` | Backend/Adapter         | AC7        | —     | T01, T04, T05, T10      | Facilities applicable                       | Facilities activity initiated                                       |
| `transfer-downstream-orchestration.UT10` | Backend/API             | AC8        | API02 | T09, T11, T12, T14      | IT reports success                          | IT becomes `COMPLETED`; progress updates                            |
| `transfer-downstream-orchestration.UT11` | Backend/API             | AC9        | API02 | T10, T11, T12, T14      | Facilities fails                            | Facilities becomes `FAILED`; transfer remains incomplete            |
| `transfer-downstream-orchestration.UT12` | Backend/Transaction     | AC10       | API02 | T12, T14, T15           | Final required activity completes           | Orchestration becomes `COMPLETED`                                   |
| `transfer-downstream-orchestration.UT13` | Backend/Transaction     | AC10       | API02 | T12, T14, T15           | One required activity pending               | Orchestration does not become `COMPLETED`                           |
| `transfer-downstream-orchestration.UT14` | Persistence/API         | AC11       | API01 | T02, T05, T06, T11      | Orchestration start requested twice         | Duplicate activities not created                                    |
| `transfer-downstream-orchestration.UT15` | Persistence/Audit       | AC12       | API02 | T01, T02, T11, T12, T13 | Activity state changes                      | State change and timestamp retained                                 |
| `transfer-downstream-orchestration.UT16` | Backend/Partial failure | AC9        | API02 | T11, T12, T14, T17      | One activity fails after another completed  | Completed activity remains completed; overall remains incomplete    |

---

# 2. Persistence Model Coverage

## transfer-downstream-orchestration.TC-DB-01 — Valid activity creation

- **Maps to:** AC3, AC4, AC6, AC7, AC12
- **Tasks:** T01
- **Expected:** valid child activity can be persisted against an existing transfer request.

## transfer-downstream-orchestration.TC-DB-02 — Supported activity types only

- **Tasks:** T01
- **Allowed values:** `ORGANISATIONAL_UPDATE`, `PAYROLL_UPDATE`, `IT_ACCESS_UPDATE`, `FACILITIES_UPDATE`
- **Expected:** unsupported activity type is rejected.

## transfer-downstream-orchestration.TC-DB-03 — Supported activity statuses only

- **Tasks:** T01
- **Allowed states:** `NOT_STARTED`, `PENDING`, `IN_PROGRESS`, `COMPLETED`, `FAILED`, `NOT_REQUIRED`
- **Expected:** unsupported status is rejected.

## transfer-downstream-orchestration.TC-DB-04 — Transfer relationship required

- **Maps to:** AC12
- **Tasks:** T01
- **Expected:** orphan downstream activity cannot be persisted.

## transfer-downstream-orchestration.TC-DB-05 — Attempt count cannot be negative

- **Tasks:** T01
- **Expected:** invalid negative attempt count is rejected.

## transfer-downstream-orchestration.TC-DB-06 — Audit timestamps retained

- **Maps to:** AC12
- **Tasks:** T01, T13
- **Expected:** created/updated/state-change timing information is persisted according to the model.

## transfer-downstream-orchestration.TC-DB-07 — Duplicate transfer/activity pair rejected

- **Maps to:** AC11
- **Tasks:** T02
- **Given:** same `transfer_request_id` + `activity_type`
- **Expected:** duplicate row cannot be created.

## transfer-downstream-orchestration.TC-DB-08 — Migration rollback safe

- **Tasks:** T01
- **Expected:** schema migration can roll back without leaving invalid partial database objects.

---

# 3. Orchestration Eligibility

## transfer-downstream-orchestration.TC-ELIG-01 — Approved request eligible

- **Maps to:** AC1
- **Tasks:** T03
- **Expected:** approved transfer passes eligibility guard.

## transfer-downstream-orchestration.TC-ELIG-02 — Manager pending rejected

- **Maps to:** AC2
- **Tasks:** T03
- **Given:** status `PENDING_MANAGER_APPROVAL`
- **Expected:** orchestration rejected; no child activities.

## transfer-downstream-orchestration.TC-ELIG-03 — HR pending rejected

- **Maps to:** AC2
- **Tasks:** T03
- **Given:** status `PENDING_HR_APPROVAL`
- **Expected:** orchestration rejected; no child activities.

## transfer-downstream-orchestration.TC-ELIG-04 — Rejected transfer rejected

- **Maps to:** AC2
- **Tasks:** T03
- **Expected:** no downstream activity is initiated.

## transfer-downstream-orchestration.TC-ELIG-05 — Other non-final-approved state rejected

- **Maps to:** AC2
- **Tasks:** T03
- **Expected:** only the approved final state accepted by the approved workflow may start orchestration.

## transfer-downstream-orchestration.TC-ELIG-06 — Failed eligibility creates no rows

- **Maps to:** AC2
- **Tasks:** T03, T05
- **Expected:** activity-table row count remains unchanged.

---

# 4. Applicability Resolver Coverage

## transfer-downstream-orchestration.TC-APP-01 — Organisational update included under current Draft assumption

- **Maps to:** AC3
- **Tasks:** T04, T05
- **Expected:** organisational update is required under current Draft v1.0 assumption.
- **Guard:** update this test if Gate 1 changes the assumption.

## transfer-downstream-orchestration.TC-APP-02 — Payroll required when approved rule says required

- **Maps to:** AC4
- **Tasks:** T04, T05, T08
- **Expected:** Payroll becomes required/outstanding.

## transfer-downstream-orchestration.TC-APP-03 — Payroll not required

- **Maps to:** AC5
- **Tasks:** T04, T05, T08
- **Expected:** `NOT_REQUIRED` or excluded from required set; does not block completion.

## transfer-downstream-orchestration.TC-APP-04 — IT required when approved rule says required

- **Maps to:** AC6
- **Tasks:** T04, T05, T09
- **Expected:** IT activity created.

## transfer-downstream-orchestration.TC-APP-05 — Facilities required when approved rule says required

- **Maps to:** AC7
- **Tasks:** T04, T05, T10
- **Expected:** Facilities activity created.

## transfer-downstream-orchestration.TC-APP-06 — No undocumented applicability heuristic

- **Maps to:** AC4, AC5, AC6, AC7
- **Tasks:** T04
- **Expected:** implementation does not assume rules such as “location change always means Facilities” unless Gate 1 explicitly approved them.

---

# 5. Orchestration Initialisation and Idempotency

## transfer-downstream-orchestration.TC-INIT-01 — Correct activity set created

- **Maps to:** AC1, AC3–AC7
- **Tasks:** T05
- **Expected:** exactly one approved activity set generated from the applicability resolver.

## transfer-downstream-orchestration.TC-INIT-02 — Required activity initial state

- **Maps to:** AC1, AC3–AC7
- **Tasks:** T05
- **Expected:** required activities use `PENDING` or the final approved initial state.

## transfer-downstream-orchestration.TC-INIT-03 — Non-applicable activity state

- **Maps to:** AC5
- **Tasks:** T05
- **Expected:** non-applicable activity uses `NOT_REQUIRED` or is excluded as permitted by the spec.

## transfer-downstream-orchestration.TC-INIT-04 — Overall state becomes IN_PROGRESS

- **Maps to:** AC1
- **Tasks:** T05
- **Expected:** successful orchestration initiation returns/represents `IN_PROGRESS`.

## transfer-downstream-orchestration.TC-INIT-05 — Local initialisation is atomic

- **Maps to:** AC1, AC11
- **Tasks:** T05
- **Given:** database failure occurs while creating activity set
- **Expected:** incomplete set is rolled back.

## transfer-downstream-orchestration.TC-INIT-06 — Duplicate service invocation

- **Maps to:** AC11
- **Tasks:** T02, T05
- **Expected:** existing state preserved; no duplicate child activities.

## transfer-downstream-orchestration.TC-INIT-07 — Concurrent orchestration starts

- **Maps to:** AC11
- **Tasks:** T02, T05, T06
- **Given:** two near-simultaneous starts for same transfer
- **Expected:** one valid activity set only.

---

# 6. API01 — Start Orchestration

**Contract:** `POST /api/v1/internal-transfers/{requestId}/orchestration`

## transfer-downstream-orchestration.TC-API01-01 — Success

- **Maps to:** AC1
- **Tasks:** T03, T05, T06
- **Expected:** `202 Accepted`
- **Response includes:** `requestId`, `orchestrationStatus = IN_PROGRESS`, activity names and statuses.

## transfer-downstream-orchestration.TC-API01-02 — Unauthenticated

- **Maps to:** AC2
- **Tasks:** T06, T20
- **Expected:** `401`
- **Body:** `{ "message": "Authentication required" }`

## transfer-downstream-orchestration.TC-API01-03 — Unauthorised

- **Maps to:** AC2
- **Tasks:** T06, T20
- **Expected:** `403`
- **Body:** `{ "message": "Not authorised to initiate transfer processing" }`

## transfer-downstream-orchestration.TC-API01-04 — Transfer not found

- **Tasks:** T03, T06
- **Expected:** `404`
- **Body:** `{ "message": "Transfer request not found" }`

## transfer-downstream-orchestration.TC-API01-05 — Transfer not approved

- **Maps to:** AC2
- **Tasks:** T03, T06
- **Expected:** `409`
- **Body:** `{ "message": "Transfer request is not approved for processing" }`

## transfer-downstream-orchestration.TC-API01-06 — Already initiated

- **Maps to:** AC11
- **Tasks:** T05, T06
- **Expected:** `409`
- **Body:** `{ "message": "Transfer processing has already been initiated" }`
- **And:** existing activity set unchanged.

## transfer-downstream-orchestration.TC-API01-07 — Caller cannot manipulate applicability in request

- **Maps to:** AC4–AC7
- **Tasks:** T04, T06, T20
- **Expected:** required/not-required activity decisions are server-derived.

---

# 7. Organisational Update Handler

## transfer-downstream-orchestration.TC-ORG-01 — Uses approved transfer data

- **Maps to:** AC3
- **Tasks:** T07
- **Expected:** handler receives approved proposed organisational values defined by the feature.

## transfer-downstream-orchestration.TC-ORG-02 — Cannot execute before approval

- **Maps to:** AC2, AC3
- **Tasks:** T03, T07
- **Expected:** pre-approval organisational mutation is impossible through orchestration path.

## transfer-downstream-orchestration.TC-ORG-03 — Handler outcome reportable

- **Maps to:** AC8, AC9
- **Tasks:** T07, T11
- **Expected:** success/failure can be translated into controlled activity-state updates.

## transfer-downstream-orchestration.TC-ORG-04 — Effective-date behaviour not invented

- **Tasks:** T07
- **Expected:** implementation does not assume immediate vs effective-date execution until approved.

---

# 8. Payroll Adapter Coverage

## transfer-downstream-orchestration.TC-PAY-01 — Required Payroll adapter invoked

- **Maps to:** AC4
- **Tasks:** T08
- **Expected:** required Payroll activity passes through adapter boundary.

## transfer-downstream-orchestration.TC-PAY-02 — NOT_REQUIRED Payroll not invoked

- **Maps to:** AC5
- **Tasks:** T08
- **Expected:** no Payroll external operation occurs.

## transfer-downstream-orchestration.TC-PAY-03 — Payroll success is controlled result

- **Maps to:** AC8
- **Tasks:** T08, T11
- **Expected:** adapter reports success to orchestration; activity can become `COMPLETED`.

## transfer-downstream-orchestration.TC-PAY-04 — Payroll failure is controlled result

- **Maps to:** AC9
- **Tasks:** T08, T11
- **Expected:** activity becomes/remains failed according to controlled state logic; transfer incomplete.

## transfer-downstream-orchestration.TC-PAY-05 — No fabricated production contract

- **Tasks:** T08
- **Expected:** if no real Payroll contract exists, assessment uses controlled mock/stub rather than invented endpoint/auth/SLA.

---

# 9. IT Adapter Coverage

## transfer-downstream-orchestration.TC-IT-01 — Required IT activity initiated

- **Maps to:** AC6
- **Tasks:** T09
- **Expected:** IT adapter/handler invoked only when approved applicability says required.

## transfer-downstream-orchestration.TC-IT-02 — IT success

- **Maps to:** AC8
- **Tasks:** T09, T11, T12
- **Expected:** IT activity becomes `COMPLETED`.

## transfer-downstream-orchestration.TC-IT-03 — IT failure

- **Maps to:** AC9
- **Tasks:** T09, T11, T12
- **Expected:** IT becomes `FAILED`; overall remains incomplete.

## transfer-downstream-orchestration.TC-IT-04 — IT provisioning/removal details not invented

- **Maps to:** AC6
- **Tasks:** T09
- **Expected:** adapter boundary represents required provisioning/removal only to extent supported by approved contract.

---

# 10. Facilities Adapter Coverage

## transfer-downstream-orchestration.TC-FAC-01 — Required Facilities activity initiated

- **Maps to:** AC7
- **Tasks:** T10
- **Expected:** Facilities action tracked when approved applicability says required.

## transfer-downstream-orchestration.TC-FAC-02 — Facilities success

- **Maps to:** AC8
- **Tasks:** T10, T11, T12
- **Expected:** activity becomes `COMPLETED`.

## transfer-downstream-orchestration.TC-FAC-03 — Facilities failure

- **Maps to:** AC9
- **Tasks:** T10, T11, T12
- **Expected:** activity becomes `FAILED`; overall remains incomplete.

## transfer-downstream-orchestration.TC-FAC-04 — Facilities applicability not inferred without Gate 1 rule

- **Maps to:** AC7
- **Tasks:** T04, T10
- **Expected:** no hard-coded rule such as “every location change requires Facilities” unless approved.

---

# 11. API02 — Downstream Activity Update

**Contract:** `PATCH /api/v1/internal-transfers/{requestId}/activities/{activity}`

Payload:

```json
{
  "status": "COMPLETED",
  "referenceId": "string|null"
}
```

## transfer-downstream-orchestration.TC-API02-01 — Valid completion update

- **Maps to:** AC8, AC12
- **Tasks:** T11, T12, T13
- **Expected:** `200 OK`
- **And:** returned `requestId`, `activity`, `status`, and `orchestrationStatus` match persisted state.

## transfer-downstream-orchestration.TC-API02-02 — Final required activity completes

- **Maps to:** AC10
- **Tasks:** T12, T14, T15
- **Expected:** `200 OK`
- **And:** `orchestrationStatus = COMPLETED`.

## transfer-downstream-orchestration.TC-API02-03 — Invalid activity

- **Maps to:** AC8
- **Tasks:** T11, T12, T20
- **Expected:** `400`
- **Body:** `{ "message": "Invalid downstream activity update" }`

## transfer-downstream-orchestration.TC-API02-04 — Invalid status

- **Maps to:** AC8, AC9
- **Tasks:** T11, T12
- **Expected:** `400`; no mutation.

## transfer-downstream-orchestration.TC-API02-05 — Unauthenticated update

- **Maps to:** AC8
- **Tasks:** T12, T20
- **Expected:** `401`
- **Body:** `{ "message": "Authentication required" }`

## transfer-downstream-orchestration.TC-API02-06 — Unauthorised update

- **Maps to:** AC8
- **Tasks:** T12, T20
- **Expected:** `403`
- **Body:** `{ "message": "Not authorised to update this activity" }`

## transfer-downstream-orchestration.TC-API02-07 — Request/activity not found

- **Maps to:** AC8
- **Tasks:** T11, T12
- **Expected:** `404`
- **Body:** `{ "message": "Transfer activity not found" }`

## transfer-downstream-orchestration.TC-API02-08 — Invalid state transition

- **Maps to:** AC8, AC9
- **Tasks:** T11, T12
- **Expected:** `409`
- **Body:** `{ "message": "Invalid activity state transition" }`

## transfer-downstream-orchestration.TC-API02-09 — Cross-transfer activity manipulation

- **Maps to:** AC8, AC12
- **Tasks:** T12, T20
- **Given:** request ID belongs to transfer A and activity ID/name resolves to transfer B
- **Expected:** denied/not found; no cross-transfer mutation.

## transfer-downstream-orchestration.TC-API02-10 — Reference ID retained when supplied

- **Maps to:** AC12
- **Tasks:** T13
- **Expected:** available downstream reference identifier is persisted.

---

# 12. Activity State Transition Coverage

## transfer-downstream-orchestration.TC-STATE-01 — Outstanding to COMPLETED

- **Maps to:** AC8
- **Tasks:** T11, T12
- **Expected:** valid transition marks activity `COMPLETED`.

## transfer-downstream-orchestration.TC-STATE-02 — Outstanding to FAILED

- **Maps to:** AC9
- **Tasks:** T11, T12
- **Expected:** valid failure recorded; overall remains incomplete.

## transfer-downstream-orchestration.TC-STATE-03 — COMPLETED cannot be blindly rewritten to FAILED by stale duplicate

- **Maps to:** AC8, AC9, AC11
- **Tasks:** T11, T12, T17
- **Expected:** invalid/stale transition rejected.

## transfer-downstream-orchestration.TC-STATE-04 — NOT_REQUIRED cannot be completed as required work

- **Maps to:** AC5, AC10
- **Tasks:** T11, T14
- **Expected:** invalid conflicting update rejected according to state rules.

## transfer-downstream-orchestration.TC-STATE-05 — Duplicate completion safe

- **Maps to:** AC8, AC11
- **Tasks:** T11, T12, T17
- **Expected:** repeated completion message creates no contradictory state or duplicate business effect.

## transfer-downstream-orchestration.TC-STATE-06 — Unknown external result treated as failure/not-success

- **Maps to:** AC9
- **Tasks:** T11, T16
- **Expected:** never mark `COMPLETED` merely because response is unrecognised.

---

# 13. Aggregate Completion Coverage

## transfer-downstream-orchestration.TC-AGG-01 — All required complete

- **Maps to:** AC10
- **Tasks:** T14
- **Expected:** aggregate orchestration = `COMPLETED`.

## transfer-downstream-orchestration.TC-AGG-02 — One NOT_STARTED

- **Maps to:** AC10
- **Expected:** not completed.

## transfer-downstream-orchestration.TC-AGG-03 — One PENDING

- **Maps to:** AC10
- **Expected:** not completed.

## transfer-downstream-orchestration.TC-AGG-04 — One IN_PROGRESS

- **Maps to:** AC10
- **Expected:** not completed.

## transfer-downstream-orchestration.TC-AGG-05 — One FAILED

- **Maps to:** AC9, AC10
- **Expected:** not completed.

## transfer-downstream-orchestration.TC-AGG-06 — Optional activity NOT_REQUIRED

- **Maps to:** AC5, AC10
- **Expected:** does not block completion.

## transfer-downstream-orchestration.TC-AGG-07 — Completed sibling remains completed after another fails

- **Maps to:** AC9
- **Expected:** completed activity unchanged; overall incomplete.

## transfer-downstream-orchestration.TC-AGG-08 — Impossible state invariant

- **Maps to:** AC9, AC10
- **Expected:** `Transfer = COMPLETED` must never coexist with required activity `PENDING`, `IN_PROGRESS`, `FAILED`, or `NOT_STARTED`.

---

# 14. Atomic Final Transfer Completion

## transfer-downstream-orchestration.TC-TXN-01 — Final completion transaction succeeds

- **Maps to:** AC10
- **Tasks:** T15
- **Expected:** verify required states and update parent transfer atomically.

## transfer-downstream-orchestration.TC-TXN-02 — Database failure during parent completion

- **Maps to:** AC10
- **Tasks:** T15
- **Expected:** local transaction rolls back; parent not falsely marked `COMPLETED`.

## transfer-downstream-orchestration.TC-TXN-03 — Activity update failure

- **Maps to:** AC8, AC9, AC12
- **Tasks:** T12
- **Expected:** no partially persisted contradictory local state.

## transfer-downstream-orchestration.TC-TXN-04 — External success not “rolled back” by DB rollback claim

- **Maps to:** AC9, AC12
- **Tasks:** T12, T15
- **Expected:** local failure does not falsely mark previously successful external work as undone.

---

# 15. Partial Failure Coverage

## transfer-downstream-orchestration.TC-PART-01 — One failed, others completed

- **Maps to:** AC9
- **Tasks:** T11, T14
- **Expected:** failed activity = `FAILED`; completed siblings stay `COMPLETED`; transfer incomplete.

## transfer-downstream-orchestration.TC-PART-02 — One failed, one pending, one completed

- **Maps to:** AC9, AC10
- **Expected:** accurate individual states retained; no overall completion.

## transfer-downstream-orchestration.TC-PART-03 — Failure does not auto-compensate successful systems

- **Maps to:** AC9
- **Tasks:** T14, T17
- **Expected:** no automatic cross-system rollback unless separately approved.

## transfer-downstream-orchestration.TC-PART-04 — Resolved failed activity may later complete only through valid approved retry/update path

- **Maps to:** AC8, AC9
- **Tasks:** T11, T17
- **Expected:** state change must follow valid transition rules.

---

# 16. Timeout Coverage

## transfer-downstream-orchestration.TC-TIME-01 — External timeout

- **Maps to:** AC9, AC12
- **Tasks:** T16
- **Expected:** activity is not marked success
- **And:** attempt metadata retained safely.

## transfer-downstream-orchestration.TC-TIME-02 — Timeout does not block indefinitely

- **Maps to:** AC9
- **Tasks:** T16
- **Expected:** adapter returns controlled timeout/failure outcome.

## transfer-downstream-orchestration.TC-TIME-03 — Timeout preserves completed sibling activities

- **Maps to:** AC9
- **Tasks:** T16
- **Expected:** unrelated completed states unchanged.

## transfer-downstream-orchestration.TC-TIME-04 — Timeout technical details hidden from employee status

- **Maps to:** AC8, AC12
- **Tasks:** T16, T18, T20
- **Expected:** no hostname, stack trace, connection text or raw provider error exposed.

---

# 17. Retry and Retry Idempotency Coverage

> Execute these cases only after Gate 1/architecture approves retries.

## transfer-downstream-orchestration.TC-RETRY-01 — Transient failure eligible for retry

- **Maps to:** AC9, AC12
- **Tasks:** T17
- **Expected:** retry follows approved classification/configuration.

## transfer-downstream-orchestration.TC-RETRY-02 — Retry bounded

- **Maps to:** AC9, AC12
- **Tasks:** T17
- **Expected:** attempts stop at approved bounded limit.
- **Guard:** exact count is not invented in this file.

## transfer-downstream-orchestration.TC-RETRY-03 — Exhausted retry remains FAILED

- **Maps to:** AC9
- **Tasks:** T17
- **Expected:** permanent/exhausted activity remains `FAILED`; overall incomplete.

## transfer-downstream-orchestration.TC-RETRY-04 — Stable idempotency key/reference

- **Maps to:** AC11, AC12
- **Tasks:** T17
- **Expected:** retry reuses stable downstream identity where supported.

## transfer-downstream-orchestration.TC-RETRY-05 — Timeout after external success

- **Maps to:** AC9, AC11
- **Tasks:** T16, T17
- **Given:** downstream system processed request but application timed out
- **Expected:** retry strategy does not blindly duplicate the external business effect where downstream idempotency is supported.

## transfer-downstream-orchestration.TC-RETRY-06 — Successful unrelated activities unchanged during retry

- **Maps to:** AC9
- **Tasks:** T17
- **Expected:** retrying failed activity does not reset successful siblings.

---

# 18. Concurrency Coverage

## transfer-downstream-orchestration.TC-CON-01 — Concurrent orchestration start

- **Maps to:** AC11
- **Tasks:** T02, T05, T06
- **Expected:** exactly one activity set.

## transfer-downstream-orchestration.TC-CON-02 — Concurrent duplicate completion updates

- **Maps to:** AC8, AC11
- **Tasks:** T11, T12, T17
- **Expected:** one consistent final activity state, no contradiction.

## transfer-downstream-orchestration.TC-CON-03 — Concurrent success vs failure update

- **Maps to:** AC8, AC9
- **Tasks:** T11, T12
- **Expected:** state-control/concurrency mechanism accepts only valid current transition; no impossible history/state.

## transfer-downstream-orchestration.TC-CON-04 — Final activity completion races aggregate finalisation

- **Maps to:** AC10
- **Tasks:** T14, T15
- **Expected:** parent transfer becomes completed only from a consistent snapshot/transaction.

## transfer-downstream-orchestration.TC-CON-05 — Duplicate retry race

- **Maps to:** AC11
- **Tasks:** T17
- **Expected:** duplicate external work prevented where idempotency capability exists.

---

# 19. Auditability Coverage

## transfer-downstream-orchestration.TC-AUDIT-01 — Request ID retained

- **Maps to:** AC12
- **Tasks:** T13
- **Expected:** state change traceable to transfer request.

## transfer-downstream-orchestration.TC-AUDIT-02 — Activity retained

- **Maps to:** AC12
- **Expected:** affected downstream activity identifiable.

## transfer-downstream-orchestration.TC-AUDIT-03 — Resulting state retained

- **Maps to:** AC12
- **Expected:** resulting activity state retained.

## transfer-downstream-orchestration.TC-AUDIT-04 — Timestamp retained

- **Maps to:** AC12
- **Expected:** date/time of state change retained.

## transfer-downstream-orchestration.TC-AUDIT-05 — Downstream reference retained when available

- **Maps to:** AC12
- **Expected:** `referenceId` stored when provided.

## transfer-downstream-orchestration.TC-AUDIT-06 — Authorised source traceable

- **Maps to:** AC12
- **Tasks:** T13, T20
- **Expected:** existing project identity/audit convention can identify source responsible for update.

## transfer-downstream-orchestration.TC-AUDIT-07 — No secret/raw sensitive payload in audit/logs

- **Maps to:** AC12
- **Tasks:** T13, T20
- **Expected:** credentials, tokens, raw integration payloads and unnecessary employee PII absent.

---

# 20. Status Tracking Integration

## transfer-downstream-orchestration.TC-STATUS-01 — Completed activity exposed safely

- **Maps to:** AC8
- **Tasks:** T18
- **Expected:** transfer status tracking can represent business-safe `Completed`.

## transfer-downstream-orchestration.TC-STATUS-02 — In-progress activity exposed safely

- **Maps to:** AC8
- **Tasks:** T18
- **Expected:** business-safe in-progress state available.

## transfer-downstream-orchestration.TC-STATUS-03 — Failed activity represented without raw technical detail

- **Maps to:** AC9
- **Tasks:** T18, T20
- **Expected:** failure state available, but internal provider error details hidden.

## transfer-downstream-orchestration.TC-STATUS-04 — Aggregate completed visible only after all required success

- **Maps to:** AC10
- **Tasks:** T18
- **Expected:** status tracking cannot report final completion prematurely.

## transfer-downstream-orchestration.TC-STATUS-05 — Internal retry metadata hidden from employee

- **Maps to:** AC8, AC12
- **Tasks:** T18
- **Expected:** `attempt_count`, raw timeout/provider error and internal host data are not exposed unless explicitly approved.

---

# 21. Notification Boundary

## transfer-downstream-orchestration.TC-NOTIFY-01 — Valid completion event/state exposed

- **Maps to:** AC10, AC12
- **Tasks:** T19
- **Given:** final completion transaction succeeds
- **Expected:** notification feature can react to valid completion.

## transfer-downstream-orchestration.TC-NOTIFY-02 — Incomplete transfer emits no successful completion trigger

- **Maps to:** AC10
- **Tasks:** T19
- **Expected:** pending/failed transfer does not emit/expose successful completion.

## transfer-downstream-orchestration.TC-NOTIFY-03 — Handlers do not send email/SMS directly

- **Tasks:** T19
- **Expected:** notification delivery remains outside Payroll/IT/Facilities handlers.

---

# 22. Security and Privacy Coverage

## transfer-downstream-orchestration.TC-SEC-01 — Unauthenticated orchestration rejected

- **Maps to:** AC2
- **API:** API01
- **Tasks:** T20
- **Expected:** `401`.

## transfer-downstream-orchestration.TC-SEC-02 — Unauthorised orchestration rejected

- **Maps to:** AC2
- **Expected:** `403`.

## transfer-downstream-orchestration.TC-SEC-03 — Unauthenticated activity update rejected

- **Maps to:** AC8
- **API:** API02
- **Expected:** `401`.

## transfer-downstream-orchestration.TC-SEC-04 — Unauthorised activity update rejected

- **Maps to:** AC8
- **Expected:** `403`.

## transfer-downstream-orchestration.TC-SEC-05 — Cross-transfer update denied

- **Maps to:** AC8, AC12
- **Expected:** request/activity identifier manipulation cannot mutate another transfer.

## transfer-downstream-orchestration.TC-SEC-06 — Minimum employee data passed downstream

- **Maps to:** AC12
- **Expected:** only data required for that activity is sent.

## transfer-downstream-orchestration.TC-SEC-07 — External response treated as untrusted

- **Maps to:** AC9
- **Expected:** malformed/unexpected provider response cannot execute instructions or cause false success.

## transfer-downstream-orchestration.TC-SEC-08 — Parameterised database access

- **Maps to:** AC12
- **Expected:** identifiers/reference/error values cannot perform SQL injection.

## transfer-downstream-orchestration.TC-SEC-09 — Credentials/tokens not logged

- **Maps to:** AC12
- **Expected:** secrets absent from logs/errors.

## transfer-downstream-orchestration.TC-SEC-10 — Raw sensitive payload not logged

- **Maps to:** AC12
- **Expected:** operational logging contains safe metadata only.

## transfer-downstream-orchestration.TC-SEC-11 — Safe error response

- **Maps to:** AC2, AC8, AC12
- **Expected:** no stack trace, hostname, credential, internal endpoint, SQL text, or raw provider error exposed.

---

# 23. API Exception Matrix

| API   | Case                     | HTTP | Expected Behaviour                            | Maps to |
| ----- | ------------------------ | ---: | --------------------------------------------- | ------- |
| API01 | Unauthenticated          |  401 | Authentication required                       | AC2     |
| API01 | Unauthorised             |  403 | Initiation denied                             | AC2     |
| API01 | Transfer missing         |  404 | Transfer request not found                    | —       |
| API01 | Not approved             |  409 | Not approved for processing; no activity rows | AC2     |
| API01 | Already initiated        |  409 | Existing state preserved; no duplicates       | AC11    |
| API02 | Invalid activity/status  |  400 | Invalid downstream activity update            | AC8/AC9 |
| API02 | Unauthenticated          |  401 | Authentication required                       | AC8     |
| API02 | Unauthorised             |  403 | Update denied                                 | AC8     |
| API02 | Request/activity missing |  404 | Transfer activity not found                   | AC8     |
| API02 | Invalid transition       |  409 | State unchanged                               | AC8/AC9 |

---

# 24. Decision-Dependent / Gate 1 Blocked Scenarios

| Test ID                                       | Open Decision                                                                  | Status                     | Tests to add after approval               |
| --------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------- | ----------------------------------------- |
| `transfer-downstream-orchestration.TC-DEC-01` | Exact Payroll applicability                                                    | BLOCKED                    | Payroll required/not-required rule matrix |
| `TC-DEC-02`                                   | Exact IT applicability                                                         | BLOCKED                    | IT applicability matrix                   |
| `TC-DEC-03`                                   | Exact Facilities applicability                                                 | BLOCKED                    | Facilities applicability matrix           |
| `TC-DEC-04`                                   | Whether organisational update is always mandatory                              | BLOCKED                    | Required/optional org update matrix       |
| `TC-DEC-05`                                   | Whether org update must precede other activities                               | BLOCKED                    | Sequential dependency tests               |
| `TC-DEC-06`                                   | Whether activities may execute in parallel                                     | BLOCKED                    | Parallel/sequential orchestration tests   |
| `TC-DEC-07`                                   | Business action after activity failure                                         | BLOCKED                    | Recovery/action-required workflow tests   |
| `TC-DEC-08`                                   | Owner of failed activity resolution                                            | BLOCKED                    | Actor/ownership tests                     |
| `TC-DEC-09`                                   | Are automatic retries allowed/required?                                        | BLOCKED                    | Retry enable/disable tests                |
| `TC-DEC-10`                                   | Manual intervention after failures                                             | BLOCKED                    | Manual intervention state/tests           |
| `TC-DEC-11`                                   | Retry count/delay/backoff                                                      | BLOCKED / TECHNICAL CONFIG | Approved retry-boundary tests             |
| `TC-DEC-12`                                   | Downstream SLAs                                                                | BLOCKED                    | Timing/SLA tests                          |
| `TC-DEC-13`                                   | Escalation behaviour                                                           | BLOCKED                    | Escalation tests                          |
| `TC-DEC-14`                                   | Effective-date execution timing                                                | BLOCKED                    | Immediate-vs-effective-date tests         |
| `TC-DEC-15`                                   | Partial completion allowed?                                                    | BLOCKED                    | Partial-completion state tests            |
| `TC-DEC-16`                                   | Cancellation after downstream starts                                           | BLOCKED                    | Cancellation tests                        |
| `TC-DEC-17`                                   | Compensation/rollback after cancellation/partial completion                    | BLOCKED                    | Compensation tests                        |
| `TC-DEC-18`                                   | Which downstream details may be employee-visible                               | BLOCKED                    | Employee-safe exposure matrix             |
| `TC-DEC-19`                                   | Exact final business-completion definition if Gate 1 changes current AC10 rule | BLOCKED                    | Completion-rule tests                     |
| `TC-DEC-20`                                   | Real external Payroll/IT/Facilities/HR contracts                               | BLOCKED                    | Contract-specific adapter tests           |

---

# 25. Acceptance-Criteria Coverage Matrix

| AC   | Covered By                                                                                                                                                                                    |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1  | UT01, TC-ELIG-01, TC-INIT-01/02/04/05, TC-API01-01                                                                                                                                            |
| AC2  | UT02–UT04, TC-ELIG-02–06, TC-API01-02/03/05, TC-ORG-02, TC-SEC-01/02                                                                                                                          |
| AC3  | UT05, TC-APP-01, TC-INIT-01/02, TC-ORG-01–03, TC-DB-01                                                                                                                                        |
| AC4  | UT06, TC-APP-02/06, TC-INIT-01, TC-PAY-01/03/04                                                                                                                                               |
| AC5  | UT07, TC-APP-03/06, TC-INIT-03, TC-PAY-02, TC-STATE-04, TC-AGG-06                                                                                                                             |
| AC6  | UT08, TC-APP-04/06, TC-IT-01–04                                                                                                                                                               |
| AC7  | UT09, TC-APP-05/06, TC-FAC-01–04                                                                                                                                                              |
| AC8  | UT10, TC-ORG-03, TC-PAY-03, TC-IT-02, TC-FAC-02, TC-API02-01/03/05–10, TC-STATE-01/03/05, TC-TXN-03, TC-CON-02/03, TC-STATUS-01/02/05, TC-SEC-03–05                                           |
| AC9  | UT11/UT16, TC-PAY-04, TC-IT-03, TC-FAC-03, TC-API02-04/08, TC-STATE-02/03/06, TC-AGG-05/07/08, TC-TXN-03/04, TC-PART-01–04, TC-TIME-01–04, TC-RETRY-01–06, TC-CON-03, TC-STATUS-03, TC-SEC-07 |
| AC10 | UT12/UT13, TC-API02-02, TC-STATE-04, TC-AGG-01–08, TC-TXN-01/02/04, TC-CON-04, TC-STATUS-04, TC-NOTIFY-01/02                                                                                  |
| AC11 | UT14, TC-DB-07, TC-INIT-05–07, TC-API01-06, TC-STATE-03/05, TC-RETRY-04/05, TC-CON-01/02/05                                                                                                   |
| AC12 | UT15, TC-DB-01/04/06, TC-API02-01/09/10, TC-TXN-03/04, TC-TIME-01/04, TC-RETRY-01/02/04, TC-AUDIT-01–07, TC-STATUS-05, TC-NOTIFY-01, TC-SEC-05/06/08–11                                       |

---

# 26. Task Coverage Matrix

| Task | Main Test Coverage                                                                            |
| ---- | --------------------------------------------------------------------------------------------- |
| T01  | TC-DB-01–06, UT05–UT09, UT15                                                                  |
| T02  | TC-DB-07, TC-INIT-06/07, TC-CON-01, UT14/UT15                                                 |
| T03  | TC-ELIG-01–06, API01 approval-state cases, UT01–UT04                                          |
| T04  | TC-APP-01–06, applicability portions of UT05–UT09                                             |
| T05  | TC-INIT-01–07, UT01/UT05–UT09/UT14                                                            |
| T06  | TC-API01-01–07, UT01–UT04/UT14                                                                |
| T07  | TC-ORG-01–04, UT05                                                                            |
| T08  | TC-PAY-01–05, UT06/UT07                                                                       |
| T09  | TC-IT-01–04, UT08/UT10                                                                        |
| T10  | TC-FAC-01–04, UT09/UT11                                                                       |
| T11  | API02 and TC-STATE-\*; UT10–UT16 as applicable                                                |
| T12  | TC-API02-01–10, TC-TXN-03/04, UT10–UT16                                                       |
| T13  | TC-AUDIT-01–07, UT15                                                                          |
| T14  | TC-AGG-01–08, UT10–UT13/UT16                                                                  |
| T15  | TC-TXN-01/02/04, TC-CON-04, UT12/UT13                                                         |
| T16  | TC-TIME-01–04, TC-STATE-06                                                                    |
| T17  | TC-RETRY-01–06, TC-PART-03/04, TC-CON-05, UT16                                                |
| T18  | TC-STATUS-01–05                                                                               |
| T19  | TC-NOTIFY-01–03                                                                               |
| T20  | TC-SEC-01–11 plus API authorization/manipulation tests                                        |
| T21  | Entire expanded test-case artefact                                                            |
| T22  | Architecture documentation verification                                                       |
| T23  | ADR verification only if significant new orchestration/integration architecture is introduced |
| T24  | Entire AC/API/spec-test/task/RED/GREEN/Gate-2 traceability evidence                           |

---

# 27. Gate 2 Evidence Checklist

Before this feature is Gate-2-ready:

- [ ] Source specification has passed Gate 1 or all implementation-affecting decisions are formally resolved.
- [ ] `UT01`–`UT16` remain preserved.
- [ ] Every `AC1`–`AC12` has explicit passing test evidence.
- [ ] API01 matches `202/401/403/404/409` contract.
- [ ] API02 matches `200/400/401/403/404/409` contract.
- [ ] Behaviour tests were written and observed RED before implementation.
- [ ] Only fully approved transfers start orchestration.
- [ ] Pending/rejected transfers create no activity rows.
- [ ] Applicability rules come only from approved business decisions.
- [ ] Duplicate orchestration creates no duplicate activity.
- [ ] Concurrent starts still produce one activity set.
- [ ] Activity type/status persistence is constrained.
- [ ] Cross-transfer activity manipulation is impossible.
- [ ] Invalid state transitions are rejected.
- [ ] Duplicate completion messages are safe.
- [ ] Required failed/pending/in-progress/not-started activity prevents completion.
- [ ] `NOT_REQUIRED` does not block completion.
- [ ] Completed sibling states survive another activity failure.
- [ ] Local DB failure rolls back local contradictory state.
- [ ] External success is not falsely considered undone by a local rollback.
- [ ] External calls have explicit timeout behaviour.
- [ ] Unknown/timeout response is never considered success.
- [ ] Retry tests are enabled only after retry behaviour is approved.
- [ ] Retries are bounded; exact values come from approved config/architecture.
- [ ] Retry is duplicate-safe where downstream contract supports idempotency.
- [ ] Status tracking receives accurate business-safe activity states.
- [ ] Raw provider failures, hostnames, stack traces, credentials, tokens and raw payloads are hidden from employees.
- [ ] Minimum employee data is sent to downstream systems.
- [ ] Downstream state changes retain request/activity/status/timestamp/reference/source audit evidence.
- [ ] Successful final completion alone exposes the completion boundary to notification feature.
- [ ] Architecture documentation updated per T22.
- [ ] ADR created per T23 only when significant architecture was introduced.
- [ ] T24 can trace `BRD → Spec → AC → API → Test → Plan → Task → RED → Implementation → GREEN → Architecture/ADR → Gate 2`.

---

# 28. Explicitly Out of Scope

This test file does not own:

- transfer request creation;
- Manager approval/rejection implementation;
- HR approval/rejection implementation;
- employee-facing transfer status UI implementation;
- final notification delivery implementation;
- Payroll internal business processes;
- IT internal provisioning design;
- Facilities internal process design;
- replacement external systems;
- a new queue/broker;
- a new orchestration microservice;
- a workflow engine;
- automatic distributed compensation;
- unlimited retries;
- an SLA escalation engine;
- a manual operations dashboard;
- WebSocket progress;
- undocumented production integration contracts.

Cross-feature end-to-end journeys belong in `.ai-context/test_cases/_integration.md`.

---

# 29. Completion Condition

`transfer-downstream-orchestration.T21` is complete when:

1. `UT01`–`UT16` remain preserved and traceable;
2. API01 and API02 success/exception contracts are fully represented;
3. authorization, invalid state transitions, duplicate orchestration, duplicate completion, timeouts, retries, partial failure, DB failure, concurrency, status-tracking, security and privacy coverage exist;
4. every `AC1`–`AC12` maps to explicit test evidence;
5. all `T01`–`T24` have test/documentation/traceability coverage;
6. unresolved Gate 1 rules remain blocked instead of invented;
7. the artefact is suitable for direct Gate 2 evidence.
