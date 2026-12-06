# Test Cases: Employee Data Access Control

## Test Case Set ID

`employee-data-access-control`

## Derived From

- `.ai-context/specs/employee-data-access-control.spec.md`
- `.ai-context/plans/employee-data-access-control.plan.md`
- `.ai-context/tasks/employee-data-access-control.tasks.md`

## Test-First Rules

- Tests are written before implementation, confirmed **RED**, then **GREEN**.
- For this feature the **negative** cases are the primary deliverable. Every basis has at least one
  positive and one negative case, and each near-miss — right role, wrong employee; right employee,
  wrong role — is tested separately.
- Every refusal test asserts the status **and** that the response body contains no field of the
  protected record. Asserting the status alone would pass on a body that leaked the employee's name.
- Authorisation is tested at the API, not through the interface. A test that drives a screen is
  testing presentation, not the control.
- No test may grant access by supplying a header, body field or query parameter. If one could, the
  design is wrong.
- Positive cases assert the returned `accessBasis`, so a decision that grants access for the wrong
  reason fails.

---

# The Fixture

Every case below uses the worked example from the requirement.

```text
subject          Pramit Pal        R&D / Kolkata / Software Engineer
  reporting manager                Aditya Saha
  assigned HR (R&D, Kolkata)       Ankita Dutta        holds HR
  department HRVP (R&D)            Sanjana Ghosh       holds HRVP
organisation-level authority       Rohan Bhattacharya  holds CRO

not entitled
  Vikram Sen        a manager, of another team
  Nikhil Rao        HR, mapped to R&D / Bengaluru
  Meera Iyer        HR, mapped to other departments
  Asha Rao          an unrelated employee
  Priya Nair        SUPER_ADMIN, the employee-data administrator
  a portal identity that maps to no employee record
```

---

# 1. Spec-Derived Test Cases

| Test ID | Level | Maps to AC | Surface | Primary tasks | Scenario | Expected |
|---|---|---|---|---|---|---|
| `employee-data-access-control.UT01` | Policy | AC1 | — | T02, T03 | Viewer is the subject | `SELF` |
| `employee-data-access-control.UT02` | Policy | AC2 | — | T02, T03 | Viewer is the direct reporting manager | `MANAGER` |
| `employee-data-access-control.UT03` | Policy | AC3 | — | T02, T03 | Viewer is the HR mapped to the department and location | `HR` |
| `employee-data-access-control.UT04` | Policy | AC3 | — | T02, T03 | Viewer is the department HRVP | `HRVP` |
| `employee-data-access-control.UT05` | Policy | AC4 | — | T02, T03 | Viewer holds `CRO` | `CRO`, including for an employee with no manager and no HR mapping |
| `employee-data-access-control.UT06` | Policy + API | AC5 | Employee | T02, T03, T05 | Unrelated employee | Refused; no content |
| `employee-data-access-control.UT07` | Policy + API | AC5 | Employee | T02, T03, T05 | Manager of another team | Refused |
| `employee-data-access-control.UT08` | Policy + API | AC5 | Employee | T02, T03, T05 | HR user of another department; HRVP of another department | Refused |
| `employee-data-access-control.UT09` | API | AC6 | Employee | T05 | Inaccessible employee and unknown employee code | Identical status and identical body |
| `employee-data-access-control.UT10` | API | AC5, AC8 | Transfer status | T07 | Unrelated viewer requests a journey | `403`; no stages, status or organisational values in the body |
| `employee-data-access-control.UT11` | API | AC2, AC3, AC4, AC11 | Transfer status | T07 | Manager, assigned HR, HRVP and authority each request the journey | `200` each, with the correct basis |
| `employee-data-access-control.UT12` | API | AC11 | Confirmation | T08 | The same stakeholders request the completion confirmation | `200` each, with the correct basis |
| `employee-data-access-control.UT13` | Policy | AC7 | — | T02, T03 | Holds the assigned-HR mapping, holds no HR role | Refused |
| `employee-data-access-control.UT14` | Policy | AC7 | — | T02, T03 | Holds an HR role, holds neither mapping | Refused |
| `employee-data-access-control.UT15` | Policy + API | AC5 | Employee | T02, T03, T05 | Employee-data administrator | Refused |
| `employee-data-access-control.UT16` | Policy + API | AC5 | Employee | T02, T03, T05 | Portal identity maps to no employee record and holds no organisation-wide role | Refused |
| `employee-data-access-control.UT17` | API | AC10 | Import, orchestration | T04, T09 | Organisation-level authority attempts import and orchestration | `403` on both; read access unaffected |
| `employee-data-access-control.UT18` | API | AC9 | Employee list | T06 | Viewer lists employees | Only related employees, each with a basis; the query itself is scoped |

---

# 2. The Decision — Exhaustive Policy Coverage

The decision is a pure function over two plain objects, so every branch is covered without a
database. These are the cases that must exist.

## TC-POL-01 — Each basis, positively

- **Maps to:** AC1–AC4
- Subject → `SELF`; direct manager → `MANAGER`; mapped HR holding `HR` → `HR`; department HRVP
  holding `HRVP` → `HRVP`; holder of `CRO` → `CRO`.

## TC-POL-02 — Self-service by portal identity alone

- **Maps to:** AC1
- **Given** a viewer whose employee id is not resolved but whose portal identity matches the subject
- **Then** the basis is `SELF`
- **Rationale:** a viewer must always be able to reach *their own* record, and must never reach
  somebody else's through the same path.

## TC-POL-03 — The `null === null` trap

- **Maps to:** AC5
- **Given** a subject whose manager, HR and HRVP relationships are all `null`
- **And** a viewer whose own employee id is `null`, holding `EMPLOYEE`, `MANAGER`, `HR` and `HRVP`
- **Then** the basis is `null`
- **Rationale:** the single most likely way to write this rule wrongly is to compare two absent
  identifiers and find them equal. This case exists to fail if that happens.

## TC-POL-04 — Role without mapping

- **Maps to:** AC7
- A viewer holding `HR` who is not the subject's assigned HR or department HRVP → refused.
- A viewer holding `HRVP` who is not the subject's department HRVP → refused.

## TC-POL-05 — Mapping without role

- **Maps to:** AC7
- A viewer recorded as the subject's assigned HR but holding only `EMPLOYEE` → refused.
- A viewer recorded as the department HRVP but holding only `HR` → refused.

## TC-POL-06 — `CRO` is organisation-wide and last

- **Maps to:** AC4
- A `CRO` holder resolves `CRO` for any subject, including one with no manager and no HR mapping
- **And** a `CRO` holder who is *also* the subject's manager resolves the more specific `MANAGER`.

## TC-POL-07 — No branch for the administrator

- **Maps to:** AC5
- A viewer holding only `SUPER_ADMIN` → refused, for every subject.

## TC-POL-08 — Deny by default

- **Maps to:** AC5
- A viewer holding an unrecognised role, or no role, → refused.

---

# 3. Employee Endpoint Coverage

## TC-EMP-01 — Each stakeholder is allowed, with the right basis

- **Maps to:** AC1–AC4, AC8
- Parameterised over the subject, the manager, the assigned HR, the department HRVP and the
  authority: `200`, and the response's `accessBasis` matches.

## TC-EMP-02 — Each unauthorised caller is refused, with nothing disclosed

- **Maps to:** AC5, AC8
- Parameterised over the unrelated employee, the manager of another team, the HR user of another
  department, and the administrator: `404`
- **And** the body is asserted to contain none of the subject's name, email, location, department,
  manager or HR — not merely to have the right status.

## TC-EMP-03 — Enumeration resistance

- **Maps to:** AC6
- A request for an inaccessible employee and a request for a non-existent employee code produce an
  identical status **and** an identical body
- **Rationale:** an employee code is guessable, so any difference between the two would let an
  unrelated user map out which employees exist.

## TC-EMP-04 — No employee record

- **Maps to:** AC5
- A portal identity mapping to no employee record receives `403 EMPLOYEE_CONTEXT_REQUIRED` and no
  content.

## TC-EMP-05 — Scoped listing

- **Maps to:** AC9
- The employee an unrelated viewer may not see is absent from the list
- **And** the repository's list query carries the predicate, so that employee is never retrieved
- **And** every returned entry carries a basis.

## TC-EMP-06 — Authentication first

- **Maps to:** AC8
- Without a session, every endpoint returns `401` and no repository method is called.

---

# 4. Transfer Journey Coverage

## TC-TRF-01 — Each stakeholder is allowed

- **Maps to:** AC2–AC4, AC11
- The subject, their manager, their assigned HR, their department HRVP and the authority each receive
  the journey with the correct basis.

## TC-TRF-02 — Each unauthorised caller is refused

- **Maps to:** AC5, AC8
- The unrelated employee, the manager of another team, the HR user of another department and a
  portal identity with no employee record each receive `403`
- **And** the body is asserted to contain no `stages`, no `overallStatus` and no organisational
  value.

## TC-TRF-03 — "My transfer requests" is not a stakeholder view

- **Maps to:** AC1
- The list endpoint returns only the signed-in employee's own requests, for every viewer including
  the organisation-level authority
- **Rationale:** it is a personal list. Stakeholders read a specific journey, which is a different
  question.

## TC-TRF-04 — A non-existent request

- **Maps to:** AC6
- Returns `404`. A transfer reference is not enumerable in the way an employee code is, so the
  distinction from `403` is deliberate and recorded in spec Gate 1 decision 2.

---

# 5. Completion Confirmation Coverage

## TC-CMP-01 — Each stakeholder is allowed

- **Maps to:** AC11
- The subject, their manager, their assigned HR and the authority each receive the confirmation with
  the correct basis.

## TC-CMP-02 — Authorisation precedes the completion check

- **Maps to:** AC5, AC6
- **Given** a transfer that has **not** completed
- **When** an unrelated viewer requests its confirmation
- **Then** `403`, never `409`
- **And** an authorised viewer of the same incomplete transfer still receives `409`
- **Rationale:** a `409` would tell an unauthorised caller that the request exists and has not
  completed. The ordering is the control, so it is asserted directly.

## TC-CMP-03 — The operational endpoint is unaffected

- **Maps to:** AC10
- The completion-notification endpoint remains behind `transfer.orchestrate`, and the
  organisation-level authority receives `403` from it.

---

# 6. Write Separation Coverage

## TC-SEP-01 — Organisation-wide read grants no import

- **Maps to:** AC10
- A `CRO`-only session receives `403` from the employee-import API, and its employee reads continue
  to succeed in the same test.

## TC-SEP-02 — Organisation-wide read grants no orchestration

- **Maps to:** AC10
- A `CRO`-only session receives `403` from the orchestration and activity-update endpoints.

## TC-SEP-03 — The authority raises no transfer of its own

- **Maps to:** AC10
- A `CRO`-only session holds no `transfer.request` permission
- **And** a `CRO` employee at the top of the organisation, having no reporting manager, is refused
  at submission with `409 APPROVER_UNAVAILABLE` (BRD §17.3 PDD-011).

## TC-SEP-04 — Read permissions do not decide access

- **Maps to:** AC4, AC9
- A viewer holding `employee.read.organisation` through `CRO` reads any employee; a viewer holding
  `employee.read.assigned` through `HR` reads only the employees mapped to them
- **Rationale:** permissions describe intent; the relationship decides. A test that granted access
  from the permission string alone would be testing the wrong thing.

---

# 7. Negative Security Coverage

| ID | Scenario | Expected |
|---|---|---|
| TC-SEC-01 | A request supplies `roles` or `permissions` in its body or headers | Ignored; the decision uses persisted data only |
| TC-SEC-02 | A request supplies an `employeeId` claiming to be somebody else | Ignored; the subject comes from the path, the viewer from the session |
| TC-SEC-03 | Every refusal body across every surface is inspected | Code and message only; no field of the record, no internal identifier, no SQL, no stack trace |
| TC-SEC-04 | A repository failure occurs while loading relation facts | Safe `500`; the decision is never taken on partial facts, and never defaults to a wider scope |
| TC-SEC-05 | Horizontal escalation, managers | A manager cannot reach another manager's reports on any surface |
| TC-SEC-06 | Horizontal escalation, HR | An HR user cannot reach another department's or another location's employees on any surface |
| TC-SEC-07 | Application logs inspected after the full suite | No employee name, email or organisational value; technical identifiers only |
| TC-SEC-08 | Response payloads inspected across every surface | No internal employee UUID anywhere |

---

# 8. Traceability

| AC | Spec tests | Additional coverage |
|---|---|---|
| AC1 | UT01 | TC-POL-01, TC-POL-02, TC-TRF-03 |
| AC2 | UT02, UT11 | TC-POL-01, TC-EMP-01, TC-TRF-01 |
| AC3 | UT03, UT04, UT11 | TC-POL-01, TC-EMP-01, TC-TRF-01 |
| AC4 | UT05, UT11 | TC-POL-06, TC-SEP-04 |
| AC5 | UT06, UT07, UT08, UT10, UT15, UT16 | TC-POL-03, TC-POL-07, TC-POL-08, TC-EMP-02, TC-EMP-04, TC-TRF-02, TC-SEC-05, TC-SEC-06 |
| AC6 | UT09 | TC-EMP-03, TC-TRF-04, TC-CMP-02 |
| AC7 | UT13, UT14 | TC-POL-04, TC-POL-05 |
| AC8 | UT06–UT12 | TC-EMP-06, TC-SEC-01, TC-SEC-02 |
| AC9 | UT18 | TC-EMP-05, TC-SEP-04 |
| AC10 | UT17 | TC-SEP-01 to TC-SEP-03, TC-CMP-03 |
| AC11 | UT11, UT12 | TC-TRF-01, TC-CMP-01 |

## Constitution mapping

| Constitution rule | Coverage |
|---|---|
| §5 every API performs server-side authorization | UT06–UT12, UT15–UT18, TC-EMP-06 |
| §5 knowing an identifier grants no access | TC-EMP-03, TC-TRF-04 |
| §5 ownership or authorized stakeholder validated | TC-POL-01 to TC-POL-08 |
| §5 backend enforcement, not hidden UI | UT10, UT17, TC-SEC-01, TC-SEC-02 |
| §6 data minimisation | TC-SEC-03, TC-SEC-08 |
| §6 no other employee's transfer detail exposed | TC-EMP-02, TC-TRF-02 |
| §6 no unnecessary PII in logs | TC-SEC-07 |
| §9 no internal detail in errors | TC-SEC-03, TC-SEC-04 |

## Gate 2 Evidence

Record for each executed case: build/commit, the AC IDs covered, RED/GREEN evidence, result, defect
references, and reviewer outcome.

For every refusal case, record the observed status **and** explicit confirmation that the response
body contained no field of the protected record. A recorded status alone is not evidence for this
feature.
