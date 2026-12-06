# Plan: Employee Data Access Control

## Plan ID

`employee-data-access-control`

## Status

Implemented — T01–T09 complete, RED/GREEN evidence captured 2026-09-18.

## Derived From

`.ai-context/specs/employee-data-access-control.spec.md`

## Related Context

- `.ai-context/BRD.md` (R2: BR-034, BR-035; BUS-RULE-030, BUS-RULE-033)
- `.ai-context/constitution.md` §5 (backend authorization), §6 (employee data protection)
- `.ai-context/architecture.md`
- `.ai-context/data-model.md` §10
- `.ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md` D4
- `.ai-context/specs/employee-organisation-mapping.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`
- `.ai-context/specs/transfer-completion-notification.spec.md`

---

## 1. Technical Objective

Make "may this user see this employee?" a single decision with one implementation, enforce it on
every surface that exposes employee or transfer information, and make the answer reviewable.

Concretely:

- one pure function, `resolveAccessBasis(viewer, employee)`, returning a basis or `null`;
- the relation facts it needs loaded by the same query that loads the subject, so no extra round
  trip and no N+1;
- the predicate inlined in SQL wherever a list must be scoped, so an unauthorised row is never
  materialised;
- the basis reported on every successful response;
- a refusal that discloses nothing, including whether the employee exists.

---

## 2. Architecture Approach

```text
  request
     │
     ▼
  authentication          → req.portalIdentity          (ADR-0001, unchanged)
     │
     ▼
  feature repository      → load the subject + its EmployeeRelationFacts   (one query)
     │                    → load the viewer's employeeId + roles           (one query)
     ▼
  feature service         → resolveAccessBasis(viewer, facts)
     │                          │
     │                          ├── a basis  → shape and return, with the basis on the response
     │                          └── null     → refuse; nothing from the record enters the response
     ▼
  response
```

The function is the authority. The three surfaces — employee directory, transfer status tracking,
transfer completion confirmation — each call it. Nothing re-implements the rule.

### Why a function rather than a middleware

A middleware would have to load the subject to decide, which means either loading it twice or
smuggling it through the request object. More importantly, the decision has **five outcomes plus a
refusal**, and the basis is part of the response contract; a middleware's allow/deny shape cannot
carry that. The decision therefore sits in the service, immediately after the load and before any
shaping.

### Why a function rather than a shared SQL predicate

A predicate answers yes or no. This decision answers *which relationship*, because the basis is
returned (FR8). Where a list must be scoped the predicate still exists — inlined in the list query
so unauthorised rows are never read — and the basis for each returned row is then derived by the
function. Deriving rather than duplicating is what stops the two descriptions drifting apart
unnoticed.

---

## 3. Components Affected

### Backend

```text
features/employee-directory/
├── employee-directory.access.ts    resolveAccessBasis — the authority
└── employee-directory.types.ts     AccessBasis, EmployeeRelationFacts, ViewerContext

features/employee-directory/employee-directory.service.ts       decides on API01–API03
features/employee-directory/employee-directory.repository.ts    facts + the scoped list predicate

features/transfer-status/transfer-status.service.ts       decides on the journey view
features/transfer-status/transfer-status.repository.ts    request + subject facts in one query
features/transfer-status/transfer-status.types.ts         StakeholderStatusView.accessBasis

features/transfer-completion/transfer-completion.service.ts     decides on the confirmation
features/transfer-completion/transfer-completion.repository.ts  transfer + subject facts
features/transfer-completion/transfer-completion.types.ts       CompletionConfirmation.accessBasis
```

### Database

No new object. The decision reads `employee_org_assignments`, created by
`employee-organisation-mapping`, plus `employee_roles` for the viewer's roles.

`role_permissions` gains the read permissions that describe each role's *intended* scope
(`employee.read.self`, `.reports`, `.assigned`, `.department`, `.organisation`). They document the
model and are available to future callers; the access decision itself is taken from the
relationships, not from the permission strings, because a permission cannot express "this
employee".

### Frontend

No control lives here. `EmployeeDetailsPage` renders what the API returned and reports a refusal.
`roles.ts` decides which screens to offer, which remains a usability behaviour.

---

## 4. The Decision, Precisely

```text
resolveAccessBasis(viewer, target):

  viewer.employeeId === target.employeeId              → SELF
  target.portalUserId === viewer.portalUserId          → SELF
  viewer.employeeId === target.managerEmployeeId       → MANAGER
  viewer.employeeId === target.hrEmployeeId
      AND viewer holds HR or HRVP                      → HR
  viewer.employeeId === target.hrvpEmployeeId
      AND viewer holds HRVP                            → HRVP
  viewer holds CRO                                     → CRO
  otherwise                                            → null
```

Design points that matter:

- **`SELF` is matched on the portal identity as well as the employee id**, so a viewer whose employee
  link is not yet resolved still resolves to *themselves* and never to somebody else.
- **Every branch requires `viewer.employeeId` to be truthy** before comparing. A target with a null
  `managerEmployeeId` must never match a viewer with a null `employeeId`; the guard is what prevents
  `null === null` granting access.
- **Role and relationship are both required** for `HR` and `HRVP` (FR2). Holding the mapping without
  the role is not access, and holding the role without the mapping is not access.
- **`CRO` is last**, so a CRO who is also an employee's manager is reported by the more specific
  basis.
- **`SUPER_ADMIN` appears nowhere**, which is how FR5 is enforced: there is no branch for it.

Order is precedence, and precedence is from most specific to least.

---

## 5. Enforcement Per Surface

| Surface | Load | Decision | Refusal |
|---|---|---|---|
| `GET /api/v1/employees/me` | one lookup on `portal_user_id` | implicit `SELF` | `404` if no employee record |
| `GET /api/v1/employees/:code` | profile + facts in one query | `resolveAccessBasis` | `404`, identical to non-existent |
| `GET /api/v1/employees` | list query with the predicate inlined | basis derived per row | absent from the list |
| `GET …/:requestId/status` | request + subject facts in one query | `resolveAccessBasis` | `403`, no journey content |
| `GET …/:requestId/confirmation` | transfer + subject facts in one query | `resolveAccessBasis`, **before** the completion check | `403`, never a `409` |

The confirmation ordering is deliberate: deciding authorisation before evaluating completion means an
unauthorised caller cannot learn from a `409` whether the transfer completed.

### Why the employee endpoints answer `404` and the transfer endpoints `403`

An employee code is guessable — `E001`, `E002`, … — so distinguishing "not yours" from "does not
exist" would turn the endpoint into an enumeration oracle. A transfer reference is not guessable in
the same way, and a legitimate stakeholder benefits from knowing they were refused rather than that
nothing exists. Spec Gate 1 decision 2 records this.

### What changed from the previous ownership check

`transfer-status` previously enforced ownership inside the SQL predicate — another employee's request
simply did not match. That was the right shape for a two-outcome rule and is the wrong shape for a
five-outcome one. The request and the subject's relation facts are now loaded together and the
decision is taken in the service. Nothing from the record enters a response before the decision, so
the protection is unchanged; what changed is that the decision can now name which relationship
allowed it.

---

## 6. Performance

| Operation | Round trips |
|---|---|
| Single employee read | 2 — the subject with its facts, and the viewer with their roles |
| Scoped employee list | 2 — the viewer, then one scoped query |
| Transfer journey | 3 — the request with the subject's facts, the viewer, the downstream activities |
| Completion confirmation | 2 |

No per-employee query: the relation facts come from `employee_org_assignments` in the same row as
the subject. The viewer lookup is a single indexed read on `portal_user_id` and could be cached
against the session if it ever showed up in a profile; it is not cached now, because correctness
after a role change matters more than one indexed read.

Indexes relied on: `employees_portal_user_idx`, `employees_manager_idx`,
`department_hr_employee_idx`.

---

## 7. Failure Handling

| Failure | Behaviour |
|---|---|
| Viewer's portal identity maps to no employee record, and no organisation-wide role | `403 EMPLOYEE_CONTEXT_REQUIRED` |
| Viewer resolves but has no relationship | `404` (employee) / `403` (transfer); nothing from the record |
| Subject does not exist | `404` |
| Relation facts cannot be loaded | Safe generic `500`; the decision is never made on partial facts |
| Database unreachable | Fails closed through the error handler; no fall-through to a wider scope |

Deny by default: the absence of a relationship is a refusal, never a fallback to a broader scope.

---

## 8. Security Considerations

- Deny by default, and the default is expressed as `null` from a function whose every branch must be
  satisfied positively.
- Roles and relationships are read from persisted data. No header, body field or query parameter
  influences either; a caller cannot assert a role (ADR-0001) and cannot assert a relationship.
- Knowing an employee code or a transfer reference grants nothing (constitution §5).
- A refusal body carries a code and a message only — no field of the record, no internal identifier,
  no SQL, no technical error detail. Tests assert the absence of the subject's name, location, email
  and organisational values in refusal bodies.
- Organisation-wide read carries no write permission (FR4). Verified by asserting that a `CRO`-only
  session receives `403` from employee import and from orchestration.
- List endpoints scope in the query, so an unauthorised record is never in process memory.
- The internal employee UUID never leaves the server.

The review focus is horizontal privilege escalation: one manager reaching another manager's reports,
and one HR user reaching another department's employees. Both are covered by negative tests on every
surface.

---

## 9. Testing Approach

Test-first, RED → GREEN. Constitution §4 requires authorization failures to be covered; this feature
treats the negative cases as the primary deliverable.

### The decision itself

`resolveAccessBasis` is a pure function over two plain objects, so every basis and every refusal is
covered exhaustively without a database:

- five positive cases, one per basis;
- refusals for an unrelated employee, a manager of another team, an HR user of another department,
  an HRVP of another department, and the employee-data administrator;
- the mapping-without-role and role-without-mapping cases;
- a viewer with no employee record;
- a target whose relationships are all null, against a viewer whose own id is null — the
  `null === null` trap.

### Each surface

For the employee endpoints, the transfer journey and the completion confirmation, in each case:

- a parameterised positive test per stakeholder basis, asserting the basis on the response;
- a parameterised negative test per unauthorised caller, asserting the status **and** that the body
  contains no field of the protected record;
- the enumeration test: an inaccessible employee and an unknown employee produce an identical status
  and body;
- the `403`-before-`409` test on the confirmation.

### Write separation

A `CRO`-only session is refused by the employee-import and orchestration guards while its read
access is unaffected.

---

## 10. Constitution Check

- [x] Every API performs server-side authorization (§5).
- [x] Knowing an identifier does not grant access (§5).
- [x] Authorization validates ownership or an authorized stakeholder relationship (§5).
- [x] Role-based rules enforced on the backend, not by hiding UI controls (§5).
- [x] Data minimisation: only the mapping the journey needs is returned, and refusals return nothing
      (§6).
- [x] No transfer detail belonging to another employee is exposed to an unauthorized user (§6).
- [x] PostgreSQL remains the system of record; no new datastore.
- [x] Parameterised SQL throughout.
- [x] No employee PII in logs (§6, §10).
- [x] Test-first, with negative authorization cases for every basis (§4).
- [x] Rate limiting: these are authenticated read-only endpoints. The enumeration-resistant `404`
      removes the incentive to iterate employee codes, so no per-endpoint rate limit is introduced.
      Recorded here as §5 requires an explicit decision.
- [x] ADR-0003 records the access model.

---

## 11. ADR Assessment

Covered by ADR-0003 D4. No separate ADR: the decision introduces no datastore, service or change to
the authentication architecture, and it is recorded where the mapping decision it depends on is
recorded.

An ADR **would** become necessary if the project later introduced a general policy engine, or moved
authorization out of the services into a shared middleware with its own policy language. Neither is
proposed.

---

## 12. Explicitly Deferred

- Skip-level manager access (BRD §17.4 OD-002).
- Delegated or temporary access grants.
- A persisted access-audit log. Each response reports its basis instead.
- Field-level redaction within a record the viewer is entitled to.
- Caching the viewer's roles against the session.
- Authorisation of approval **actions**, which is narrower and belongs to
  `transfer-approval-workflow`.

---

## 13. Sequencing

1. Define `AccessBasis`, `EmployeeRelationFacts`, `ViewerContext`.
2. Write the exhaustive policy tests — RED.
3. Implement `resolveAccessBasis` — GREEN.
4. Add the read permissions to `role_permissions`.
5. Employee directory: load facts with the profile; decide in the service; report the basis.
6. Employee directory list: inline the predicate; derive the basis per row.
7. Transfer status: replace the ownership predicate with the shared decision; add `accessBasis`.
8. Completion confirmation: same, with the decision ahead of the completion check.
9. Verify write separation for the organisation-level authority.
10. Documentation: architecture §authorization, data model §10, ADR-0003 D4.
