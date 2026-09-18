# API Contracts — Employee Internal Transfer Digital Journey

## 1. Purpose

An index of every implemented endpoint, the specification that owns its contract, the authentication
and authorisation it requires, and the revision that last changed it.

This document is a **map, not the contract**. The authoritative request payloads, response payloads,
status codes, validation rules and exception contracts live in the `.spec.md` named against each
endpoint, as constitution §3 requires.

---

## 2. Conventions

| Convention | Value |
|---|---|
| Base path | `/api/v1` |
| Transport | REST over JSON |
| Transfer request identifier | The human-readable reference, `TRF-000001`. The internal UUID is never exposed |
| Employee identifier | The organisation-assigned `employee_code`, for example `E005`. The internal UUID is never exposed |
| Authentication | Session cookie — `HttpOnly`, `SameSite=Lax` — or the hosting portal's adapter (ADR-0001) |
| Identity | Derived server-side. No endpoint accepts an employee identity, a role or a permission from the client |
| Errors | `{ "code": "…", "message": "…" }`, with `errors: [{ field, message }]` for field-level validation |

---

## 3. Endpoint Index

### 3.1 Portal authentication — `specs/portal-authentication.spec.md`

| API | Method | Path | Auth | Authorisation |
|---|---|---|---|---|
| `portal-authentication.API01` | GET | `/api/v1/auth/accounts` | None | Reachable before sign-in. **R2:** `?q=` and `?limit=` searched and bounded in SQL; matches display name and portal user id only |
| `portal-authentication.API02` | POST | `/api/v1/auth/session` | None | Establishes the session |
| `portal-authentication.API03` | GET | `/api/v1/auth/session` | Session | Own session |
| `portal-authentication.API04` | DELETE | `/api/v1/auth/session` | Session (optional) | Own session |

Registered only when `PORTAL_SESSION_AUTH_ENABLED=true`. When false the paths fall through to the
not-found handler and the hosting portal's adapter is the only identity source.

### 3.2 Employee data import — `specs/employee-data-import.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `employee-data-import.API01` | POST | `/api/v1/admin/employees/import` | Session | `employee.import` — `SUPER_ADMIN` only | **R2:** thirteen columns; organisational and relationship validation; portal identity so imported employees can sign in |
| `employee-data-import.API02` | GET | `/api/v1/admin/employees/import-template` | Session | `employee.import` | **R2:** example organisation; `Column Rules` sheet |

### 3.3 Employee organisational mapping — `specs/employee-organisation-mapping.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `employee-organisation-mapping.API01` | GET | `/api/v1/employees/me` | Session | Self | **R2:** new |
| `employee-organisation-mapping.API02` | GET | `/api/v1/employees` | Session | Relationship-scoped listing | **R2:** new; `?q=` and `?limit=` applied in the same query as the visibility predicate |
| `employee-organisation-mapping.API03` | GET | `/api/v1/employees/{employeeId}` | Session | Relationship required | **R2:** new |

Authorisation for all three is specified by `specs/employee-data-access-control.spec.md`.

### 3.4 Transfer request — `specs/employee-transfer-request.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `employee-transfer-request.API01` | GET | `/api/v1/internal-transfers/options` | Session | Employee context | **R2:** `+ currentAssignment`, including the employee's current details for display |
| `employee-transfer-request.API02` | POST | `/api/v1/internal-transfers` | Session | Employee context; `ACTIVE` employment | **R2:** `+ approvalRoute`; `400 UNCHANGED_ASSIGNMENT`; `409 APPROVER_UNAVAILABLE` |

### 3.5 Transfer approval workflow — `specs/transfer-approval-workflow.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `transfer-approval-workflow.API01` | GET | `/api/v1/internal-transfers/{requestId}/approval` | Session | The named approver of the current stage | **R2:** `+ approvalRoute`, `+ history`, `+ employee.currentManager/assignedHr`, `+ hrApprovalCompleted` |
| `transfer-approval-workflow.API02` | POST | `/api/v1/internal-transfers/{requestId}/approval` | Session | The named approver of the current stage | **R2:** `PENDING_CRO_APPROVAL`; `SELF_APPROVAL_FORBIDDEN`; `CIRCULAR_APPROVAL_FORBIDDEN` |
| `transfer-approval-workflow.API03` | POST | `/api/v1/internal-transfers/{requestId}/rejection` | Session | The named approver of the current stage | **R2:** rejection permitted from the escalated stage |
| `transfer-approval-workflow.API04` | GET | `/api/v1/internal-transfers/pending-approvals` | Session | Scoped to the caller's named approvals | **R2:** documented; HR queue scoped; `+ approvalRoute` |

### 3.6 Downstream orchestration — `specs/transfer-downstream-orchestration.spec.md`

| API | Method | Path | Auth | Authorisation |
|---|---|---|---|---|
| `transfer-downstream-orchestration.API01` | POST | `/api/v1/internal-transfers/{requestId}/orchestration` | Session | `transfer.orchestrate` |
| `transfer-downstream-orchestration.API02` | PATCH | `/api/v1/internal-transfers/{requestId}/activities/{activity}` | Session | `transfer.orchestrate` |

Unchanged by R2: orchestration begins from `APPROVED` and is route-agnostic. The organisation-level
authority does **not** hold `transfer.orchestrate`.

### 3.7 Status tracking — `specs/transfer-status-tracking.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `transfer-status-tracking.API01` | GET | `/api/v1/internal-transfers/{requestId}/status` | Session | Relationship required | **R2:** `+ approvalRoute`, `+ accessBasis`, `+ ORG_AUTHORITY_REVIEW` stage; stakeholder access |
| `transfer-status-tracking.API02` | GET | `/api/v1/internal-transfers` | Session | Own requests only | Unchanged |

### 3.8 Completion notification — `specs/transfer-completion-notification.spec.md`

| API | Method | Path | Auth | Authorisation | Revision |
|---|---|---|---|---|---|
| `transfer-completion-notification.API01` | GET | `/api/v1/internal-transfers/{requestId}/confirmation` | Session | Relationship required | **R2:** `+ accessBasis`; stakeholder access; authorisation precedes the completion check |
| `transfer-completion-notification.API02` | POST | `/api/v1/internal-transfers/{requestId}/notifications/completion` | Session | `transfer.orchestrate` | Unchanged |

### 3.9 Health

| Method | Path | Auth |
|---|---|---|
| GET | `/api/health` | None |

---

## 4. Authorisation Summary

Two different questions, answered in two different ways.

### 4.1 "What kind of thing may this user do?" — permissions

Held through `role_permissions`, checked by middleware.

| Permission | Roles | Gates |
|---|---|---|
| `employee.import` | `SUPER_ADMIN` | §3.2 |
| `transfer.orchestrate` | `SUPER_ADMIN` | §3.6, API02 of §3.8 |
| `transfer.request` | `EMPLOYEE` | §3.4 |
| `transfer.approve.manager` | `MANAGER` | §3.5 |
| `transfer.approve.hr` | `HR`, `HRVP` | §3.5 |
| `transfer.approve.cro` | `CRO` | §3.5 |
| `employee.read.*` | per role | describes intended scope; §4.2 decides |

### 4.2 "To which employee?" — relationships

Decided by `resolveAccessBasis` against the employee's own organisational relationships, for §3.3,
API01 of §3.7 and API01 of §3.8.

| Basis | The viewer is |
|---|---|
| `SELF` | the employee themselves |
| `MANAGER` | the employee's direct reporting manager |
| `HR` | the HR mapped to the employee's department and location |
| `HRVP` | the HR Vice President of the employee's department |
| `CRO` | an organisation-level authority — organisation-wide, read only |

Anything else is a refusal. Holding a role is never sufficient. The basis is returned on every
successful response, so an authorisation decision is never invisible to review.

### 4.3 Approval authorisation is narrower still

For §3.5 the caller must additionally be the **named approver of the current stage**, taken from the
snapshot on the request:

| Stage | Who may act |
|---|---|
| `PENDING_MANAGER_APPROVAL` | the request's snapshotted reporting manager |
| `PENDING_HR_APPROVAL` | the request's snapshotted Assigned HR, or its department HRVP |
| `PENDING_CRO_APPROVAL` | any holder of `CRO` |

Plus, at every stage: the subject may never approve their own transfer, and an approver who reports
to the subject is refused.

Being entitled to *see* an employee never implies being entitled to approve their transfer.

---

## 5. Status Codes

| Code | Meaning in this API |
|---|---|
| `200` | Retrieved or actioned |
| `201` | Created — a transfer request, or a session |
| `202` | Accepted for processing — completion notification |
| `204` | Sign-out, which is always `204` so it never reveals whether the token was valid |
| `400` | Structurally or semantically invalid payload, including `UNCHANGED_ASSIGNMENT` |
| `401` | No usable identity |
| `403` | Identity established, operation refused |
| `404` | Does not exist — **or**, on §3.3, exists but is not accessible (deliberately indistinguishable) |
| `409` | Conflict with existing state: an active request, a stale or duplicate decision, an invalid transition, an unreachable approver, an incomplete transfer |
| `413` | Upload exceeds the configured size limit |
| `422` | Employee import failed business validation; row and field returned |
| `500` | Unexpected failure; no SQL, table name, stack trace or employee data in the body |

### Why `404` on the employee endpoints and `403` on the transfer endpoints

An employee code is guessable — `E001`, `E002`, … — so distinguishing "not yours" from "does not
exist" would let an unrelated user enumerate the organisation. A transfer reference is not guessable
in the same way, and a legitimate stakeholder benefits from knowing they were refused rather than
that nothing exists. Recorded as `employee-data-access-control.spec.md` Gate 1 decision 2.

---

## 6. Breaking-Change Assessment for R2

Constitution §3 requires breaking API changes to carry an explicit versioning impact assessment.

| Endpoint | Change | Breaking? |
|---|---|---|
| §3.2 API01 | Four columns added to the workbook, three mandatory and `Portal User ID` optional | **Yes, for callers uploading an R1 workbook.** Mitigated: the template is regenerated from the same definition, and the failure is a `400` naming the missing columns |
| §3.1 API01 | `total` and `truncated` added; the response is now a bounded page rather than the full list | **Yes, for a caller that assumed the response was complete.** That assumption was the defect: the list grew with every employee imported. `limit` above 50 is a `400` rather than a silent clamp, so a caller is never misled |
| §3.3 API02 | `total` and `truncated` added; bounded page | Same as above, and for the same reason |
| §3.4 API01 | `currentAssignment` gained display names and relationships | No. Additive, and all of it describes the caller''s own record |
| §3.2 API02 | Template content changed | No. Same media type, same endpoint |
| §3.4 API01 | `currentAssignment` added | No. Additive |
| §3.4 API02 | `approvalRoute` added; two new failure codes | No for the success payload. The new `400` and `409` are refusals of requests R1 would have accepted-then-stalled or accepted wrongly |
| §3.5 API01 | Four fields added | No. Additive |
| §3.5 API02/API03 | `PENDING_CRO_APPROVAL` can now be returned in `requestStatus`, and `pendingWith` can be `CRO` | **Yes, for a client that switches exhaustively on the previous status set.** The web client maps unknown values through a label lookup with a fall-through, so it degrades to showing the raw code |
| §3.5 API04 | HR queue narrowed | **Yes, in effect:** an HR user sees fewer requests. That is the intent of BRD §17.2 CR-002 |
| §3.7 API01 | `approvalRoute`, `accessBasis` and a new stage added; access widened to stakeholders | No for the subject. Additive fields; the new stage uses the existing `NOT_REQUIRED` vocabulary |
| §3.8 API01 | `accessBasis` added; access widened; `403` now precedes `409` | No for the subject. The reordering only changes what an **unauthorised** caller sees |

No endpoint path, method or identifier changed, so no API version bump is required. The two genuine
breaks are the import workbook shape — which is the requirement — and the narrowed HR queue, which
is the security fix.

---

## 7. Rate Limiting

Constitution §5 requires an explicit rate-limit decision for every new or changed endpoint.

| Endpoint group | Decision | Reasoning |
|---|---|---|
| §3.2 import | None beyond the existing file-size and row limits | Bounded payload, single privileged role, synchronous and atomic |
| §3.1 API01 accounts | None | Unauthenticated but read-only, bounded to at most 50 rows per request, and projecting only name, identifier and role. A rate limit would be the next control if enumeration of names became a concern; recorded as a decision, not an omission |
| §3.3 employee mapping | None | Authenticated, read-only, and bounded to at most 50 rows per request by the service itself. The enumeration-resistant `404` removes the incentive to iterate employee codes |
| §3.4, §3.5 | None | Authenticated, and bounded by the one-active-request rule and the one-decision-per-stage constraint |
| §3.6 | None | Privileged operational endpoints; retries are explicit and bounded by construction |
| §3.7, §3.8 | None | Authenticated, read-only, no state change |

Recorded as a decision, not an omission. A shared rate limiter would be introduced through Redis
under constitution §1, which permits it for rate limiting; no endpoint currently demonstrates the
need.

---

## 8. Traceability

| Specification | Endpoints | Plan | Tasks | Test cases |
|---|---|---|---|---|
| `portal-authentication` | §3.1 | ✔ | ✔ | ✔ |
| `employee-data-import` | §3.2 | ✔ | ✔ | ✔ |
| `employee-organisation-mapping` | §3.3 | ✔ | ✔ | ✔ |
| `employee-data-access-control` | §3.3, API01 of §3.7 and §3.8 | ✔ | ✔ | ✔ |
| `employee-transfer-request` | §3.4 | ✔ | ✔ | ✔ |
| `transfer-approval-workflow` | §3.5 | ✔ | ✔ | ✔ |
| `transfer-downstream-orchestration` | §3.6 | ✔ | ✔ | ✔ |
| `transfer-status-tracking` | §3.7 | ✔ | ✔ | ✔ |
| `transfer-completion-notification` | §3.8 | ✔ | ✔ | ✔ |
