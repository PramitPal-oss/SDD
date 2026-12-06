# Spec: Employee Data Access Control

## Spec ID

`employee-data-access-control`

## Status

Approved v1.0 — Gate 1 decisions resolved 2026-09-18

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/employee-data-access-control.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*.

## Linked BRD

`.ai-context/BRD.md#BRD-004` — Revision R2: BR-034, BR-035; BUS-RULE-030, BUS-RULE-033.
Also constrains BUS-RULE-019 through BRD §17.2 CR-008.

---

## Intent

Decide, for every read of an employee's protected information, whether the requesting user has an
**organisational relationship** with that employee — and refuse when they do not.

Holding a portal account is not access. Holding an organisational role is not access. A manager of
another team, an HR user of another department, an unrelated employee and the employee-data
administrator are all refused.

One rule serves every surface that exposes employee or transfer information, and it is enforced by
the API rather than by what a screen chooses to display.

---

## Context

### Business context

Revision R1 protected transfer requests by ownership: an employee could see their own and nobody
else's, and stakeholder access came from being the current approver. That is not sufficient for R2,
which requires a named set of stakeholders to reach an employee's information — and, just as
importantly, requires everybody else to be refused.

The worked example from the requirement:

> Suppose Employee: Pramit, Location: Kolkata, Department: R&D, Manager: Aditya Saha, HR: Ankita,
> CRO: organisation-level CRO. Then Pramit's protected employee and transfer information should only
> be accessible to Pramit himself, Aditya Saha as his Manager, Ankita as his assigned HR, and the
> CRO. Other Managers, HR users, employees or unrelated users must not be able to access Pramit's
> protected information merely because they have an account in the system.

### Builds on

- `.ai-context/constitution.md` §5 (every API performs server-side authorization; role-based rules
  are enforced on the backend rather than by hiding UI controls), §6 (employee data protection)
- `.ai-context/specs/employee-organisation-mapping.spec.md` — establishes the relationships this
  specification authorises against
- `.ai-context/specs/portal-authentication.spec.md` — supplies the identity and the persisted roles
- `.ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md` D4

### Applies to

| Surface | Spec |
|---|---|
| Employee organisational mapping — one employee, and the visible list | `employee-organisation-mapping` API01–API03 |
| Internal Transfer journey status | `transfer-status-tracking` API01 |
| Transfer completion confirmation | `transfer-completion-notification` API01 |

Approval **actions** are authorised separately and more narrowly, by
`transfer-approval-workflow.spec.md`: being entitled to *see* an employee never implies being
entitled to approve their transfer.

---

# The Access Rule

## FR1 — Access bases

A viewer may read an employee's protected information when, and only when, one of the following
relationships holds. The relationship that permitted the read is the **access basis**.

| Basis | The viewer is | Scope |
|---|---|---|
| `SELF` | the employee themselves | their own record |
| `MANAGER` | that employee's Reporting Manager | their direct reports |
| `HR` | the HR mapped to that employee's Department **and** Location | the employees of that department and location |
| `HRVP` | the HR Vice President of that employee's Department | the employees of that department |
| `CRO` | an organisation-level authority | every employee, read only |

Any other viewer is refused. There is no default, and no basis derived from possessing an account.

## FR2 — Relationship and role are both required

For the `HR` and `HRVP` bases the viewer must hold the corresponding organisational role **and** be
the mapped HR or HR Vice President.

- Holding the `HR` role without being the mapped HR is not access.
- Being the mapped HR without holding an HR role is not access.

## FR3 — Direct manager only

The `MANAGER` basis is the employee's **direct** Reporting Manager. A skip-level manager receives no
default access (Gate 1 decision 3, BRD §17.3 PDD-007, §17.4 OD-002).

## FR4 — Organisation-wide read is not write

The `CRO` basis grants read access across the organisation because that authority participates in
escalated approvals. It grants:

- no ability to change employee information;
- no ability to import employee master data;
- no ability to perform or record downstream fulfilment activities.

## FR5 — The employee-data administrator is not a stakeholder

The Super Administrator administers employee master data and takes no part in the transfer journey
(BRD §6.8). It therefore holds no employee-data read basis. It can create employees through the
import; it cannot read an employee's protected record through these APIs.

## FR6 — Refusal does not disclose existence

Where the viewer has no relationship with an employee, the response shall be indistinguishable from
the response for an employee that does not exist.

Otherwise the endpoint becomes an oracle: an unrelated user could enumerate which employee
identifiers exist even though they can read none of them.

For a **transfer request**, which is addressed by a reference the requester already holds, an
unauthorised read returns `403` and a non-existent request returns `404`. The difference is
deliberate and safe: a transfer reference is not guessable in the way an employee code is, and the
distinction helps a legitimate stakeholder understand why they were refused.

## FR7 — Enforcement point

The rule is enforced on the server, before any part of the protected content is placed in a
response.

A list endpoint scopes its query so an unauthorised record is never loaded into memory and then
filtered out.

Interfaces may hide actions and screens for usability. That is never the control: the API refuses
the request regardless of what the interface displayed.

## FR8 — The basis is reported

A successful read states which relationship permitted it.

**Rationale.** An authorisation decision that leaves no trace cannot be reviewed. Returning the
basis makes the decision visible to the user, to tests, and to anyone auditing the response.

---

# Contract Behaviour

This specification defines no endpoints of its own. It defines how the endpoints listed under
**Applies to** behave.

| Situation | Employee endpoints | Transfer journey endpoints |
|---|---|---|
| Viewer has a relationship | `200` with `accessBasis` | `200` with `accessBasis` |
| Viewer has no relationship | `404 NOT_FOUND` — same as non-existent | `403 FORBIDDEN`, no journey content |
| Subject does not exist | `404 NOT_FOUND` | `404 NOT_FOUND` |
| Viewer's portal identity maps to no employee record, and holds no organisation-wide role | `403 EMPLOYEE_CONTEXT_REQUIRED` | `403 FORBIDDEN` |
| Not authenticated | `401` | `401` |

A refusal response body shall contain a code and a message and nothing drawn from the protected
record.

---

# Acceptance Criteria

## employee-data-access-control.AC1 — Self-service access

**Given** a signed-in employee
**When** they request their own employee information or their own transfer journey
**Then** the system shall return it with an access basis of `SELF`.

---

## employee-data-access-control.AC2 — Reporting manager access

**Given** an employee whose Reporting Manager is the signed-in user
**When** that manager requests the employee's information or transfer journey
**Then** the system shall return it with an access basis of `MANAGER`.

---

## employee-data-access-control.AC3 — Assigned HR and HRVP access

**Given** an employee whose Department and Location are mapped to the signed-in HR user
**When** that HR user requests the employee's information or transfer journey
**Then** the system shall return it with an access basis of `HR`.

**Given** an employee whose Department is mapped to the signed-in HR Vice President
**When** that HR Vice President requests the employee's information or transfer journey
**Then** the system shall return it with an access basis of `HRVP`.

---

## employee-data-access-control.AC4 — Organisation-level authority access

**Given** a signed-in user holding the organisation-level authority role
**When** they request any employee's information or transfer journey
**Then** the system shall return it with an access basis of `CRO`
**And** this shall hold regardless of the employee's department, location, manager or HR mapping.

---

## employee-data-access-control.AC5 — Unauthorised access is refused

**Given** an employee
**When** any of the following users requests that employee's information or transfer journey
- an unrelated employee,
- a Manager who does not manage that employee,
- an HR user who is not that employee's Assigned HR or department HRVP,
- an HR Vice President of another department,
- the employee-data administrator,
- a portal identity that maps to no employee record,

**Then** the system shall refuse the request
**And** the response shall contain no part of the employee's information or transfer journey.

---

## employee-data-access-control.AC6 — Refusal does not disclose existence

**Given** a signed-in user with no relationship to an employee
**When** they request that employee's information
**Then** the response shall be indistinguishable from the response for an employee identifier that
does not exist.

---

## employee-data-access-control.AC7 — Relationship and role are both required

**Given** a user who is recorded as an employee's Assigned HR but does not hold an HR or HRVP role
**When** they request that employee's information
**Then** the system shall refuse the request.

**Given** a user who holds an HR role but is not that employee's Assigned HR or department HRVP
**When** they request that employee's information
**Then** the system shall refuse the request.

---

## employee-data-access-control.AC8 — Backend enforcement

**Given** any of the refusals in AC5
**When** the request is made directly to the API, bypassing the interface entirely
**Then** the refusal shall be identical
**And** no interface behaviour shall be capable of granting the access.

---

## employee-data-access-control.AC9 — Scoped listing

**Given** a signed-in user
**When** they list employees
**Then** the result shall contain only employees they have a relationship with
**And** each entry shall state the access basis
**And** an employee they have no relationship with shall not be retrieved from persistence at all.

---

## employee-data-access-control.AC10 — Organisation-wide read grants no write

**Given** a user holding the organisation-level authority role and no other role
**When** they attempt to import employee data or to initiate or record downstream fulfilment
**Then** the system shall refuse the operation
**And** their organisation-wide read access shall remain unaffected.

---

## employee-data-access-control.AC11 — One rule across every surface

**Given** the employee information, transfer status and transfer completion surfaces
**When** an access decision is taken on any of them
**Then** the same rule and the same access bases shall apply
**And** a relationship that grants access on one surface shall grant access on the others.

---

# Spec-Derived Unit Test Cases

| Test ID | Maps to AC | Level | Scenario | Expected |
|---|---|---|---|---|
| `employee-data-access-control.UT01` | AC1 | Policy | Viewer is the employee | `SELF` |
| `employee-data-access-control.UT02` | AC2 | Policy | Viewer is the direct Reporting Manager | `MANAGER` |
| `employee-data-access-control.UT03` | AC3 | Policy | Viewer is the Assigned HR for the department and location | `HR` |
| `employee-data-access-control.UT04` | AC3 | Policy | Viewer is the department HR Vice President | `HRVP` |
| `employee-data-access-control.UT05` | AC4 | Policy | Viewer holds the organisation-level authority role | `CRO`, for any employee including one with no manager or HR |
| `employee-data-access-control.UT06` | AC5 | Policy + API | Unrelated employee | Refused; no content |
| `employee-data-access-control.UT07` | AC5 | Policy + API | Manager of another team | Refused |
| `employee-data-access-control.UT08` | AC5 | Policy + API | HR user of another department; HRVP of another department | Refused |
| `employee-data-access-control.UT09` | AC6 | API | Inaccessible employee and unknown employee identifier | Identical status and body |
| `employee-data-access-control.UT10` | AC5 | API | Unrelated viewer requests a transfer journey | `403`; no stages, status or organisational values in the body |
| `employee-data-access-control.UT11` | AC2, AC3, AC4, AC11 | API | Manager, Assigned HR, HRVP and authority each request the same transfer journey | `200` each, with the correct basis |
| `employee-data-access-control.UT12` | AC11 | API | The same four stakeholders request the completion confirmation | `200` each, with the correct basis |
| `employee-data-access-control.UT13` | AC7 | Policy | Holds the mapping, not the role | Refused |
| `employee-data-access-control.UT14` | AC7 | Policy | Holds the role, not the mapping | Refused |
| `employee-data-access-control.UT15` | AC5 | Policy + API | Employee-data administrator | Refused |
| `employee-data-access-control.UT16` | AC5 | Policy + API | Portal identity maps to no employee record and holds no organisation-wide role | Refused |
| `employee-data-access-control.UT17` | AC10 | API | Organisation-level authority attempts employee import and downstream orchestration | `403` on both; read access unaffected |
| `employee-data-access-control.UT18` | AC9 | API | Viewer lists employees | Only related employees returned, each with a basis; the query itself is scoped |

---

# Explicitly Out of Scope

- Authentication, session establishment and role assignment — `portal-authentication.spec.md`.
- Who may **approve** a transfer. Being entitled to see an employee never implies being entitled to
  approve their transfer; approval authorisation is narrower and belongs to
  `transfer-approval-workflow.spec.md`.
- Field-level redaction within a record the viewer is entitled to. The record returned is the
  organisational mapping defined by `employee-organisation-mapping` FR6; there is no partial view.
- Access for skip-level managers (BRD §17.4 OD-002).
- Delegated or temporary access grants.
- An access-audit log. Each response reports its basis (FR8); persisting an access log is a separate
  requirement and is not implemented.

---

# Security Requirements

- Deny by default. The absence of a relationship is a refusal, not a fallback to a wider scope.
- The decision is taken server-side before any protected content enters a response.
- Knowing an employee identifier or a transfer reference grants nothing
  (constitution §5).
- A refusal shall not disclose the existence of the employee (FR6).
- A refusal shall not include any field of the protected record, and shall not include internal
  identifiers, SQL, or technical error detail.
- List endpoints shall scope in the query, not after retrieval.
- Roles and relationships shall be read from persisted data. No request header, body field or query
  parameter shall influence them.
- Protected employee information shall not be written to application logs; operational events use
  technical identifiers.

---

# Non-Functional Constraints

The implementation shall comply with `.ai-context/constitution.md`. In particular:

- test-first development is mandatory, and both positive and negative authorisation cases are
  required for each basis;
- the decision shall be testable without a database, so that every basis and every refusal can be
  covered exhaustively;
- an access decision shall not add a query per employee; the relationship facts are read in the
  same query that loads the subject;
- backend authorisation is mandatory even where interface controls are hidden.

---

# Dependencies

- `employee-organisation-mapping.spec.md` — the relationships evaluated here.
- `portal-authentication.spec.md` — the identity and the persisted roles.
- PostgreSQL.

---

# Gate 1 Decisions

Approved 2026-09-18.

1. **The five bases in FR1 are the complete set.** Derived from BR-034, which names them.
2. **A refusal on the employee endpoints is reported as not-found.** Chosen so the endpoint cannot
   be used to enumerate employee identifiers (FR6). The transfer endpoints keep `403` because a
   transfer reference is not enumerable in the same way and a stakeholder benefits from knowing they
   were refused rather than that nothing exists.
3. **Direct manager only.** Proposed design decision PDD-007. The requirement's example names the
   manager, not the management chain. Recorded as open decision OD-002.
4. **The Super Administrator holds no read basis.** Proposed design decision PDD-009, derived from
   BRD §6.8: the employee-data administrator takes no part in the journey.
5. **The access basis is returned on the response.** An authorisation decision that leaves no trace
   cannot be reviewed (FR8).
6. **One rule, one implementation.** The decision is a single pure function over relationship facts,
   shared by every surface. Where a query must be scoped, the predicate mirrors the function and the
   basis for each returned row is derived by the function, so the two cannot drift apart unnoticed
   (ADR-0003 D4).
7. **No access log.** Not required by any business requirement, and constitution §11 makes audit
   requirements a matter for the relevant specification. Each response reports its basis instead.
8. **Approval authorisation stays separate.** Visibility and approval authority are different
   questions with different answers: the department HRVP may see every employee of the department
   but may only approve where the Assigned HR cannot act.

---

# Traceability

| Business requirement | Acceptance criteria | Tests |
|---|---|---|
| BR-034 Employee information access | AC1–AC9, AC11 | UT01–UT16, UT18 |
| BR-035 Visibility without write authority | AC10 | UT17 |
| BUS-RULE-030 Stakeholder set | AC1–AC5 | UT01–UT08, UT15, UT16 |
| BUS-RULE-033 Read is not write | AC10 | UT17 |
| BUS-RULE-019 Employee views only their own requests | AC1, AC5 | UT01, UT06, UT10 |
| Constitution §5 backend authorization | AC8 | UT06–UT12, UT15–UT18 |
| Constitution §6 data minimisation | AC5, AC6 | UT09, UT10 |
