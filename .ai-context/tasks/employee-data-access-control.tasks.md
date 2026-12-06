# Tasks: Employee Data Access Control

## Task File ID

`employee-data-access-control`

## Status

Implemented — T01–T09 complete, RED/GREEN evidence captured 2026-09-18.

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **employee-data-access-control.T01 — Types for the decision** — Acceptance: employee-data-access-control.AC1, employee-data-access-control.AC5
- [x] **employee-data-access-control.T02 — Exhaustive policy tests (RED)** — Acceptance: employee-data-access-control.AC1, employee-data-access-control.AC7
- [x] **employee-data-access-control.T03 — `resolveAccessBasis` (GREEN)** — Acceptance: employee-data-access-control.AC1, employee-data-access-control.AC7
- [x] **employee-data-access-control.T04 — Descriptive read permissions** — Acceptance: employee-data-access-control.AC4, employee-data-access-control.AC10
- [x] **employee-data-access-control.T05 — Employee mapping endpoints** — Acceptance: employee-data-access-control.AC1, employee-data-access-control.AC8
- [x] **employee-data-access-control.T06 — Scoped employee list** — Acceptance: employee-data-access-control.AC9
- [x] **employee-data-access-control.T07 — Transfer journey access** — Acceptance: employee-data-access-control.AC5, employee-data-access-control.AC8, employee-data-access-control.AC11
- [x] **employee-data-access-control.T08 — Completion confirmation access** — Acceptance: employee-data-access-control.AC5, employee-data-access-control.AC8, employee-data-access-control.AC11
- [x] **employee-data-access-control.T09 — Write separation for the organisation-level authority** — Acceptance: employee-data-access-control.AC10

---

## Derived From

- `.ai-context/specs/employee-data-access-control.spec.md`
- `.ai-context/plans/employee-data-access-control.plan.md`

## Task Execution Rules

- Execute one task at a time.
- Tests are written first and confirmed **RED** before implementation, then **GREEN** after.
  For this feature the **negative** cases are the primary deliverable, not an afterthought.
- There is exactly one implementation of the access rule. If a second surface needs it, it calls the
  same function; it does not restate the rule.
- Deny by default. A branch grants access only on a positive match; absence of a relationship is a
  refusal.
- A refusal carries a code and a message and nothing from the protected record.
- Roles and relationships come from persisted data. No header, body field or query parameter may
  influence either.
- Enforcement is server-side. Hiding a screen or a button is never the control.

---

# Phase 1 — The Decision

## employee-data-access-control.T01 — Types for the decision

**Objective**

Name the inputs and outputs of the access decision, so no surface invents its own shape.

**Scope**

- `AccessBasis = 'SELF' | 'MANAGER' | 'HR' | 'HRVP' | 'CRO'`.
- `EmployeeRelationFacts { employeeId, portalUserId, managerEmployeeId, hrEmployeeId,
  hrvpEmployeeId }` — the organisational facts about the **subject**.
- `ViewerContext { employeeId, portalUserId, roles }` — the **viewer**, from persisted data only.

Nothing in these types comes from a client.

**Acceptance Mapping** — AC1–AC5
**Spec Test Mapping** — UT01–UT05

---

## employee-data-access-control.T02 — Exhaustive policy tests (RED)

**Objective**

Specify the rule as tests before it exists, covering every basis and every refusal.

**Scope**

Positive: self by employee id; self by portal identity only; direct reporting manager; assigned HR
for the department and location; department HRVP; organisation-level authority, including for an
employee with no manager and no HR mapping.

Negative: unrelated employee; manager of another team; HR user of another department; HRVP of
another department; holds the assigned-HR mapping but no HR role; holds an HR role but not the
mapping; the employee-data administrator; a viewer with no employee record; and a subject whose
relationships are all null against a viewer whose own id is null.

That last case is the one worth stating explicitly: `null === null` must not grant access.

**Acceptance Mapping** — AC1–AC7
**Spec Test Mapping** — UT01–UT08, UT13–UT16

**Done when** every test fails for the expected reason — the function does not exist.

---

## employee-data-access-control.T03 — `resolveAccessBasis` (GREEN)

**Objective**

Implement the decision as a pure function, in one place.

**Scope**

```text
SELF     viewer.employeeId === target.employeeId
         or target.portalUserId === viewer.portalUserId
MANAGER  viewer.employeeId === target.managerEmployeeId
HR       viewer.employeeId === target.hrEmployeeId    and viewer holds HR or HRVP
HRVP     viewer.employeeId === target.hrvpEmployeeId  and viewer holds HRVP
CRO      viewer holds CRO
else     null
```

Requirements on the implementation:

- every branch guards on `viewer.employeeId` being truthy before comparing;
- order is precedence, most specific first, so `CRO` is last;
- `SUPER_ADMIN` has no branch — that is how FR5 is enforced;
- no I/O, no dependency on a request, no dependency on a database.

**Acceptance Mapping** — AC1–AC7
**Spec Test Mapping** — UT01–UT08, UT13–UT16

**Done when** T02 is green and the function has no code path that reaches a basis without a positive
relationship match.

---

## employee-data-access-control.T04 — Descriptive read permissions

**Objective**

Record each role's intended read scope in the persisted permission model.

**Scope**

`EMPLOYEE` → `employee.read.self`; `MANAGER` → `employee.read.reports`;
`HR` → `employee.read.assigned`; `HRVP` → `employee.read.department`;
`CRO` → `employee.read.organisation`.

These describe the model and are available to future callers. The decision itself is taken from the
relationships, because a permission string cannot express *which* employee.

**Acceptance Mapping** — AC4, AC10
**Spec Test Mapping** — UT17

---

# Phase 2 — Enforcement Per Surface

## employee-data-access-control.T05 — Employee mapping endpoints

**Objective**

Authorise API01–API03 of `employee-organisation-mapping`.

**Scope**

- Load the subject's profile **and** its relation facts in one query; decide in the service before
  any shaping.
- `GET /:employeeCode` answers `404` for both "no relationship" and "does not exist", with an
  identical body, so the endpoint cannot be used to enumerate employee codes.
- A viewer whose portal identity maps to no employee record receives `403
  EMPLOYEE_CONTEXT_REQUIRED`.
- Report `accessBasis` on every success.

**Acceptance Mapping** — AC1–AC8
**Spec Test Mapping** — UT06, UT07, UT08, UT09, UT15, UT16

**Done when** each stakeholder receives `200` with the correct basis, each unauthorised caller
receives `404`, the refusal body contains no field of the record, and inaccessible and unknown
answer identically.

---

## employee-data-access-control.T06 — Scoped employee list

**Objective**

Return only what the viewer may see, without loading what they may not.

**Scope**

- Inline the visibility predicate in the list query: self by employee id or portal identity, direct
  reports, the HR/HRVP mappings the viewer holds when they hold an HR role, or everything when they
  hold `CRO`.
- Derive each returned row's basis with `resolveAccessBasis`, so the predicate and the function
  cannot drift apart unnoticed.

**Acceptance Mapping** — AC9
**Spec Test Mapping** — UT18

**Done when** an unauthorised employee is absent from the result and was never retrieved, and every
returned entry carries a basis.

---

## employee-data-access-control.T07 — Transfer journey access

**Objective**

Replace the ownership predicate in transfer status tracking with the shared decision.

**Scope**

- Load the request and the subject employee's relation facts in one query, via
  `employee_org_assignments`.
- Decide in the service before the journey is composed. No relationship → `403`, with no stages,
  status or organisational values in the body.
- Add `accessBasis` to the journey view.
- "My transfer requests" stays strictly the signed-in employee's own list; it is a personal list,
  not a stakeholder view.

**Acceptance Mapping** — AC5, AC8, AC11
**Spec Test Mapping** — UT10, UT11

**Done when** the subject, their manager, their assigned HR, their department HRVP and the
organisation-level authority each receive the journey with the correct basis, and every other caller
receives `403` with a body asserted to contain no journey content.

---

## employee-data-access-control.T08 — Completion confirmation access

**Objective**

Apply the same decision to the completion confirmation, ahead of the completion check.

**Scope**

- Load the transfer and the subject's relation facts together; remove the ownership lookup and the
  existence probe it needed.
- Decide **before** evaluating completion, so an unauthorised caller receives `403` and cannot learn
  from a `409` whether the transfer completed.
- Add `accessBasis` to the confirmation.
- API02, the operational notification endpoint, is unchanged and stays behind
  `transfer.orchestrate`.

**Acceptance Mapping** — AC5, AC8, AC11
**Spec Test Mapping** — UT12

**Done when** each stakeholder receives the confirmation with the correct basis, an unrelated viewer
receives `403`, and an unrelated viewer of an **incomplete** transfer receives `403` rather than
`409`.

---

## employee-data-access-control.T09 — Write separation for the organisation-level authority

**Objective**

Prove that organisation-wide read grants no write.

**Scope**

Confirm that a session holding `CRO` and no other role:

- reads any employee's mapping and any transfer journey;
- receives `403` from `POST /api/v1/admin/employees/import`;
- receives `403` from the orchestration and activity endpoints;
- holds no `transfer.request` permission, so it raises no transfer request of its own
  (BRD §17.3 PDD-011).

**Acceptance Mapping** — AC10
**Spec Test Mapping** — UT17

**Done when** both refusals hold and the read access is unaffected.

---

# Traceability

| Task | Acceptance criteria | Tests |
|---|---|---|
| T01 | AC1–AC5 | UT01–UT05 |
| T02 | AC1–AC7 | UT01–UT08, UT13–UT16 |
| T03 | AC1–AC7 | UT01–UT08, UT13–UT16 |
| T04 | AC4, AC10 | UT17 |
| T05 | AC1–AC8 | UT06–UT09, UT15, UT16 |
| T06 | AC9 | UT18 |
| T07 | AC5, AC8, AC11 | UT10, UT11 |
| T08 | AC5, AC8, AC11 | UT12 |
| T09 | AC10 | UT17 |
