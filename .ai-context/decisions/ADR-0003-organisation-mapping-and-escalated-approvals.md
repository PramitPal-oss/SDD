# ADR-0003 — Employee Organisational Mapping, Relationship-Based Access Control, and Escalated Approval Routes

## Status

Superseded — 2026-12-07. The escalated approval routes belonged to the transfer-request design, which the internal job mobility BRD replaces. The HR mapping idea lives on in `data-model.md` and `data-access-control`.

Originally accepted — 2026-09-18

Supersedes parts of two earlier Gate 1 decisions. See **Conflicts and Resolutions** below.

## Context

The Internal Transfer journey as delivered under ADR-0001 and ADR-0002 assumed a single approval
shape — the employee's manager confirms, then any HR user validates — and a single ownership rule:
an employee may see their own transfer request and nobody else's.

A revised requirement set changes both assumptions and adds one that was absent:

1. Every employee must have a complete, explicit organisational mapping: Location, Department,
   Role/Designation, Reporting Manager and **Assigned HR / HRVP**.
2. Every department must have at least one HR, and HR users must themselves be mapped into the
   organisation (department, location, reporting manager).
3. An employee must not be able to request a transfer to the assignment they already hold.
4. The employee import must carry enough information to establish all of those relationships, and
   must validate them.
5. The approval workflow must differ by what the transferring employee *is*: a regular employee, a
   Manager, or an HR user.
6. An organisation-level authority (CRO) participates in escalated approvals and therefore needs
   organisation-wide employee visibility — without gaining write access.
7. Employee and transfer information must be accessible only to users with an actual organisational
   relationship to that employee, enforced at the API, not by hiding interface elements.

Three of these are architectural rather than feature-local: where the Assigned HR relationship
lives, what decides an approval chain, and what grants access to an employee's data. They are
recorded here because each is expensive to reverse and each affects several features.

## Decision

### D1 — Assigned HR is a relationship, not a column

The Assigned HR and HRVP are resolved from a `department_hr_assignments` table keyed by
`(department, location?, assignment_type)`, not stored on the employee row.

```text
departments ──┐
              ├── department_hr_assignments ── employees (the HR / HRVP)
locations ────┘        location_id NULL = the whole department

employees ── resolve_org_hr(department_id, location_id, 'HR'|'HRVP') ──► the assigned HR / HRVP
```

A location-specific mapping wins over the department-wide mapping, so a large department can name a
different HR per location while a small one is covered by a single HR.

`Location`, `Department`, `Role` and `Reporting Manager` remain columns on `employees`: they are
properties of the employee. The Assigned HR is not — it is a property of the *department and
location the employee sits in*, shared by everyone in that scope.

**Why.** Duplicating the HR onto 500 employee rows makes one mapping change 500 writes and makes
two rows able to disagree about who an employee's HR is. With the relationship, "who is Pramit's
HR?" has exactly one answer, enforced by a partial unique index rather than by convention.

**Cost.** The mapping must be resolved on read. It is resolved once, in the
`employee_org_assignments` view, and every feature reads the mapping from there.

### D2 — In-flight requests carry a snapshot of their approvers

`employee_transfer_requests` stores `current_hr_employee_id` and `current_hrvp_employee_id`
alongside the existing `current_manager_employee_id`, and an `approval_route`.

**Why.** D1 makes the mapping mutable by design. Without the snapshot, re-mapping a department's HR
would silently move every in-flight request to a different approver, and an approval history would
no longer explain why a particular person was asked. This is the same reasoning that already applies
to the organisational snapshot required by `employee-transfer-request.AC11`.

### D3 — The approval route is decided by the subject's roles, at submission

| Route | Stages | Applies when the transferring employee holds |
|---|---|---|
| `STANDARD` | Reporting Manager → Assigned HR | neither MANAGER nor HR/HRVP |
| `MANAGER_TRANSFER` | Assigned HR → Organisation-level authority | MANAGER |
| `HR_TRANSFER` | Reporting Manager → Organisation-level authority | HR or HRVP |

An employee holding both HR and MANAGER is routed as an HR transfer: it is the more sensitive of the
two, and it is the route the requirement specifies explicitly.

Every route has exactly **two** approval stages, so no route carries an extra approval level. The
route is fixed when the request is created and cannot change afterwards — a later role grant does
not re-route an in-flight request.

**Why each route is shaped that way** is recorded under **Proposed Design Decisions**, because the
BRD does not name the organisation-level approver.

### D4 — Access to employee data follows the employee's own relationships

One pure function, `resolveAccessBasis(viewer, employee)`, answers *why* a viewer may see an
employee, and `null` — the refusal — is the default:

| Basis | Viewer |
|---|---|
| `SELF` | the employee themselves |
| `MANAGER` | the employee's own reporting manager |
| `HR` | the HR mapped to the employee's department **and** location |
| `HRVP` | the HR Vice President of the employee's department |
| `CRO` | the organisation-level authority, organisation-wide, read only |

The employee directory, transfer status tracking and completion confirmation all call that one
function. Holding a role is never sufficient: a manager of another team, an HR user of another
department and the employee-data administrator all resolve to `null`.

**Why a shared function rather than a shared SQL predicate.** The decision has five outcomes, not
two — the basis is returned on the response so an authorisation decision is never invisible to
review — and a boolean predicate cannot express that. Where a list must be scoped, the predicate
still lives in SQL so an unauthorised row is never loaded; the basis for each returned row is then
derived by the same function, so the two cannot drift apart unnoticed.

### D5 — Same-assignment transfers are refused at three layers

Client (submit disabled with an explanation) → application service (`400 UNCHANGED_ASSIGNMENT`) →
database (`transfer_request_assignment_must_change` check constraint).

**Why the constraint as well.** The rule is a data-integrity invariant, not only an input rule. A
future importer, migration or fix script must not be able to create a transfer that changes nothing.

### D6 — No new service, datastore or workflow engine

Everything above is implemented inside the existing API and web applications against PostgreSQL.
The route table is a declaration in one module; the access rule is one function. No workflow engine,
queue, broker or second datastore is introduced, so constitution §2 and §1 are satisfied without
further decisions.

## Proposed Design Decisions

These are **proposals made by this ADR**, not existing BRD requirements. The BRD does not name an
organisation-level approver, so each is marked for business confirmation at the next gate.

| ID | Decision | Rationale |
|---|---|---|
| PDD-001 | The organisation-level authority is the role code `CRO`, labelled "Chief Resourcing Officer". | The requirement asks for "a CRO or equivalent organisation-level authority". The **code** is what the system depends on; the label is a placeholder the business may rename without any schema or code change. |
| PDD-002 | A **Manager** transfer runs Assigned HR → CRO. Manager confirmation is replaced by the escalation, not added to. | A manager's own transfer cannot meaningfully be "confirmed by their manager" at the same level, which is what the requirement calls a simplified escalation. HR eligibility validation is kept because BR-011 requires it for the journey and the new requirement does not revoke it. The result is one higher-level approval and no extra stage. |
| PDD-003 | An **HR** transfer runs Reporting Manager → CRO. | Stated explicitly by the requirement: "HR's Reporting Manager approval, then CRO". The HR-validation stage is dropped because the subject is the HR user; having an HR colleague validate their own team lead is the self-review the requirement asks us to avoid. |
| PDD-004 | Route classification precedence is HR/HRVP, then MANAGER, then standard. | An employee holding both is routed by the more sensitive of the two. |
| PDD-005 | The HR stage may be actioned by the employee's Assigned HR **or** by their department's HRVP. | Gives the HRVP a defined job and provides a named fallback when the Assigned HR is disqualified, rather than leaving such a request stalled. |
| PDD-006 | An approver who reports, directly or transitively, to the employee being transferred is refused (`CIRCULAR_APPROVAL_FORBIDDEN`). | Requirement 5 asks that circular approval relationships be avoided. Refusing keeps the decision meaningful; for the HR stage PDD-005 supplies the alternative approver. |
| PDD-007 | Employee-data access is limited to the five bases in D4. The **direct** reporting manager only; skip-level managers receive no default access. | The requirement's worked example names the manager, the assigned HR and the CRO. Extending to the whole management chain would widen access beyond what was asked. See OD-002. |
| PDD-008 | The CRO holds `employee.read.organisation` and `transfer.approve.cro`. It holds **no** write permission, cannot import employee data and cannot start downstream orchestration. | Requirement 6: organisation-wide visibility must not imply organisation-wide authority to change data. |
| PDD-009 | `SUPER_ADMIN` is excluded from employee-data read access, and cannot be granted through the employee import. | BRD §6.8 states the employee-data administrator takes no part in the transfer journey. Granting the importing role through the file it imports would let one upload widen who may upload. |
| PDD-010 | A request whose route has no reachable approver is refused at submission with `409 APPROVER_UNAVAILABLE`. | Accepting it would consume the employee's one active-request slot and stall invisibly. |
| PDD-011 | The organisation-level authority's **own** transfer is out of scope for this revision. A `CRO`-only account holds no `transfer.request` permission and, having no reporting manager at the top of the organisation, is refused by PDD-010. | No requirement defines who approves the CRO. Inventing one would be exactly the fabrication rule 11 forbids. See OD-004. |

## Conflicts and Resolutions

Recorded before the behaviour was changed, as required by implementation rule 11.

| ID | Existing requirement | Conflict | Resolution |
|---|---|---|---|
| CR-001 | `transfer-approval-workflow.spec.md` Gate 1 decision 14: "**Additional approval levels.** None. No transfer type requires extra approvals." | The revised requirement introduces an organisation-level approval for Manager and HR transfers. | **Superseded for the two escalated routes.** The spirit of the decision — do not pile on approval levels — is preserved: each route still has exactly two stages (D3), so no route gains a level. The standard employee route is unchanged. |
| CR-002 | `transfer-approval-workflow.spec.md` Gate 1 decision 4: "Any portal user holding the `HR` organisational access role may perform HR validation." | Requirement 5 asks for the employee's *appropriate* HR/HRVP, and requirement 7 forbids access on the basis of merely holding an account or a role. | **Narrowed.** The HR stage may be actioned only by the Assigned HR snapshotted on the request, or by that department's HRVP (PDD-005). The original decision's premise — that HR is a role and not a named individual — still holds; the role is now scoped by the department/location mapping instead of being organisation-wide. |
| CR-003 | BRD BR-010: "The submitted request shall be routed to the employee's current manager for confirmation." | A Manager transfer under PDD-002 has no manager-confirmation stage. | BR-010 is scoped to the standard employee route and a new BR-031 records the Manager route. Behaviour for every regular employee transfer is unchanged. |
| CR-004 | BRD BR-011: "After manager confirmation, the request shall be made available to HR for validation." | An HR transfer under PDD-003 has no HR-validation stage. | BR-011 is scoped to the routes that have an HR stage, and a new BR-032 records the HR route. The second-stage eligibility judgement is made by the organisation-level authority instead. |
| CR-005 | BRD §11.1 employee master data lists Current Manager but no HR relationship. | Requirement 1 requires an Assigned HR / HRVP per employee. | **Additive.** New BR-029 and BR-030; no existing data requirement is removed. |
| CR-006 | BRD §15 out of scope: "organisation structure administration", "department creation", "role creation", "location creation". | A department → HR mapping is organisational structure. | **No conflict in practice.** The mapping is populated by the employee import and by migrations, exactly as departments, locations and job positions already are. No organisation-structure administration screen is introduced, so the out-of-scope list is unchanged. |
| CR-007 | `employee-transfer-request.spec.md` Gate 1 decisions 4–6: same department with a different location or role is allowed; no combination constraints. | Requirement 3 forbids a transfer to the same assignment. | **Compatible, narrowed by one case.** Changing any single dimension remains allowed. Only the case where *all three* of location, department and role are unchanged is refused (new BUS-RULE-027). Decisions 4–6 stand. |
| CR-008 | BRD BUS-RULE-019: "An employee shall only be able to view their own Internal Transfer Requests." | Requirement 7 requires the manager, assigned HR and CRO to reach that employee's transfer information. | BUS-RULE-019 constrains what an **employee** may view and is unchanged. A new BUS-RULE-030 states the stakeholder set that may view an employee's transfer information, which is where the manager, HR, HRVP and CRO access comes from. The two together are the complete rule. |

## Open Business Decisions

Not decided here, and deliberately not fabricated (constitution §17, AI usage rule 13).

| ID | Question |
|---|---|
| OD-001 | The topmost HR user in the organisation reports to an organisation-level authority, so their HR transfer asks that authority at both stages. Should a second authority holder be mandatory, or is one approver acting at two stages acceptable? The sample dataset provides two `CRO` holders so the question is answerable in practice, but the rule is unconfirmed. |
| OD-002 | Should a skip-level manager have read access to an employee's data? PDD-007 says no. |
| OD-003 | Is there an SLA, reminder or escalation for the organisation-level approval stage? None is implemented; constitution §17 forbids inventing one. |
| OD-004 | Who approves the organisation-level authority's own transfer (PDD-011)? |
| OD-005 | May a department have more than one HR for the same location — for example one per business unit within the department? The schema currently guarantees exactly one, which is what "at least one HR per department" needs. |
| OD-006 | Who may read the approval history of a concluded request, and through what interface? The history is retained for every request and is readable through the approver view only while an approval stage is open. An audit read of a concluded decision needs its own authorisation rule and is not implemented. |

## Consequences

**Positive**

- "Who is this employee's HR?" has one answer, guaranteed by an index rather than by discipline.
- An approval chain is a declaration in one table, and adding a route is a data change to that table
  rather than new branching through the service.
- One access rule serves employee details, transfer status and completion confirmation, and is
  exhaustively unit-testable without a database.
- Access refusals are indistinguishable from non-existence, so the employee endpoints cannot be used
  to enumerate employee identifiers.
- Organisation-wide visibility and write authority are separate permissions, so the CRO cannot
  become an accidental administrator.

**Negative / accepted**

- The Assigned HR costs a resolution on read. Bounded to the one view every feature reads from.
- A deferred constraint trigger enforces "an HR user has a reporting manager". Triggers are easy to
  overlook; it is documented in `data-model.md` and exercised by the import's own transaction.
- Two sets of demo fixtures now exist (migrations 007/009 and 012). 012 repairs the reporting lines
  the earlier fixtures left null, which is why it must run after 010.
- The `transfer_request_assignment_must_change` constraint is added `NOT VALID`, so a pre-existing
  demo row is not rewritten. Every new and updated row is checked.

## Alternatives Considered

**An `hr_employee_id` column on `employees`.** Simplest to read and simplest to get wrong: nothing
would stop two employees of the same department and location from naming different HR users, and
re-mapping a department would be a bulk update. Rejected in favour of D1.

**Keep one approval chain and add a conditional third stage for managers and HR users.** Would have
satisfied the requirement literally while adding the approval level the requirement explicitly asks
us not to add, and would have left a manager's transfer being confirmed by a peer manager. Rejected
in favour of D3.

**Let any HR user approve any transfer, and rely on the interface to show them only their own
department's queue.** This is what requirement 7 forbids: the control would live in the interface.
Rejected in favour of CR-002.

**A dedicated `organisation_authorities` table for the CRO.** The authority is a role held by
employees, which `roles`, `employee_roles` and `role_permissions` already model exactly — including
more than one holder. A second table would add a way for the two to disagree. Rejected.

## Implementation

- Migrations `010_organisation_mapping.sql`, `011_organisation_reference_data.sql`,
  `012_local_demo_organisation.sql`.
- `apps/api/src/features/employee-directory/` — organisational mapping and the access rule.
- `apps/api/src/features/transfer-approval/transfer-approval.workflow.ts` — the route table.
- `apps/api/src/features/employee-import/` — organisational columns and their validation.
- `apps/web/src/features/employee-directory/` — the Employee Details screen.

## Related

- `.ai-context/data-model.md`
- `.ai-context/specs/employee-organisation-mapping.spec.md`
- `.ai-context/specs/employee-data-access-control.spec.md`
- `.ai-context/decisions/ADR-0001-portal-session-authentication.md` — supplies the identity and the
  persisted role/permission model this ADR extends.
