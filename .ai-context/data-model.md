# Data Model — Employee Internal Transfer Digital Journey

## 1. Purpose

This document is the authoritative description of the PostgreSQL schema that supports the Internal
Transfer journey, the employee organisational mapping, and the relationship-based access rules.

`architecture.md` describes the logical entities; this document describes the physical schema, the
constraints that make the relationships trustworthy, and what each revision changed.

Migrations are the executable form of this document and are applied in filename order:

| Migration | Contents |
|---|---|
| `001_employee_master_data.sql` | Reference data tables, `employees`, `roles`, `employee_roles` |
| `002_assessment_reference_data.sql` | Seed departments, locations, job positions |
| `003_internal_transfer.sql` | `portal_user_id`, `employee_transfer_requests` |
| `004_transfer_approval.sql` | `transfer_approval_actions` |
| `005_downstream_activities.sql` | `transfer_downstream_activities` |
| `006_transfer_notifications.sql` | `transfer_notifications` |
| `007_local_demo_fixtures.sql` | Local demo employees (not product) |
| `008_portal_sessions.sql` | `role_permissions`, `portal_sessions` |
| `009_local_demo_super_admin.sql` | Local demo administrator (not product) |
| **`010_organisation_mapping.sql`** | **`department_hr_assignments`, `resolve_org_hr`, `employee_org_assignments`, HR-mapping trigger, approval route and HR snapshot, `PENDING_CRO_APPROVAL`, same-assignment constraint, `CRO_APPROVAL` stage, `HRVP`/`CRO` roles and permissions** |
| **`011_organisation_reference_data.sql`** | **Additional departments, locations and job positions** |
| **`012_local_demo_organisation.sql`** | **Local demo organisation: CRO, HRVP, HR assignments, manager, employee (not product)** |

---

## 2. Entity relationship overview

```text
                       departments ────┐              locations ────┐
                            │          │                  │         │
                            │          └──┐            ┌──┘         │
                            │             ▼            ▼            │
                            │         department_hr_assignments     │
                            │         (department, location?, type) │
                            │                    │                  │
                            │                    │ hr_employee_id    │
                            ▼                    ▼                  ▼
  job_positions ───────►  employees  ◄──── manager_employee_id (self reference)
                            │  ▲
                            │  └──── employee_roles ──► roles ──► role_permissions
                            │
                            │  portal_user_id ──► portal_sessions
                            │
                            ▼
              employee_transfer_requests
                (organisational snapshot + approval_route
                 + manager / HR / HRVP approver snapshot)
                            │
             ┌──────────────┼──────────────────┬───────────────────┐
             ▼              ▼                  ▼                   ▼
  transfer_approval_  transfer_downstream_  transfer_          (status is on
        actions           activities        notifications       the request)
```

A read of an employee's complete organisational mapping goes through one view:

```text
employee_org_assignments
  = employees
  + departments, locations, job_positions   (names for the assignment)
  + manager                                 (self reference)
  + resolve_org_hr(department, location, 'HR')    → assigned HR
  + resolve_org_hr(department, NULL,     'HRVP')  → assigned HRVP
```

---

## 3. `employees`

The employee's own properties. Location, Department, Role and Reporting Manager are columns here
because they belong to the employee. The Assigned HR is **not** a column — see §4 and ADR-0003 D1.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Internal identifier. Never exposed through an API. |
| `employee_code` | `varchar(50)` unique, not null | The organisation-assigned Employee ID. This is the public identifier. |
| `first_name`, `last_name` | `varchar(100)` not null | |
| `email` | `varchar(254)` unique, not null | Corporate email. |
| `department_id` | `uuid` not null → `departments` | **Employee → Department.** |
| `location_id` | `uuid` not null → `locations` | **Employee → Location.** |
| `job_position_id` | `uuid` not null → `job_positions` | **Employee → Role / Designation.** |
| `manager_employee_id` | `uuid` null → `employees` | **Employee → Reporting Manager.** Null is a legitimate top-level employee. |
| `employment_status` | `varchar(20)` not null | `ACTIVE`, `INACTIVE`, `ON_LEAVE`. |
| `portal_user_id` | `varchar(150)` null, unique where not null | Maps a verified portal identity to this employee. **Populated by the employee import from R2 onward** — see the note below. |
| `created_at`, `updated_at` | `timestamptz` not null | |

Constraints and indexes:

- `employee_cannot_manage_self` — `manager_employee_id <> id`.
- Indexes on `department_id`, `location_id`, `job_position_id`, `manager_employee_id`,
  `employment_status`; unique partial index on `portal_user_id`.

Department and Location being `NOT NULL` is what satisfies "HR users must themselves belong to a
Location and a Department". The third part of that rule — a Reporting Manager — is enforced in §6.

### `portal_user_id` and the employee import

BRD §11.1 lists Portal User Identifier as required employee master data, but no revision before
R2 populated it from the import. An imported employee therefore held organisational roles and a
`NULL` portal identity — and the sign-in query offers only employees with one, so nobody could sign
in as any imported employee. A 500-record import produced 500 employees no user could act as.

The import now writes it, from the `Portal User ID` column or derived from the corporate email when
that column is blank. The email is already required and already unique, so a derived identifier
inherits both properties. The existing partial unique index is what makes the guarantee: one portal
identity per employee, and no two employees sharing one.

---

## 4. `department_hr_assignments` — Department → HR mapping, location aware

> Added by migration 010. This is the table that makes **Employee → HR/HRVP** a relationship rather
> than duplicated employee information.

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | |
| `department_id` | `uuid` not null → `departments` | The department the mapping covers. |
| `location_id` | `uuid` null → `locations` | A specific location, or **null for the whole department**. |
| `assignment_type` | `varchar(10)` not null | `HR` or `HRVP`. |
| `hr_employee_id` | `uuid` not null → `employees` | The HR or HR Vice President. |
| `created_at`, `updated_at` | `timestamptz` not null | |

Constraints:

| Name | Rule | Why |
|---|---|---|
| `department_hr_scoped_unique` | unique `(department_id, location_id, assignment_type)` where `location_id IS NOT NULL` | At most one HR and one HRVP per department **and** location. |
| `department_hr_default_unique` | unique `(department_id, assignment_type)` where `location_id IS NULL` | At most one department-wide HR and one HRVP per department. |

Indexes on `hr_employee_id` (for "which employees is this HR responsible for?") and
`department_id`.

### Resolution order

`resolve_org_hr(department_id, location_id, assignment_type)` returns the location-specific mapping
when one exists and otherwise the department-wide mapping:

```sql
SELECT hr_employee_id FROM department_hr_assignments
 WHERE department_id = $1 AND assignment_type = $3
   AND (location_id = $2 OR location_id IS NULL)
 ORDER BY (location_id IS NOT NULL) DESC
 LIMIT 1;
```

So a department with employees in three locations may be covered either by one HR (a single
department-wide row) or by three (one row per location), and a mixture works too: a default plus an
override for the one location large enough to need its own HR business partner.

### "Every department must have at least one HR"

This spans two tables, so it is not a single table constraint. It is guaranteed at the two points
where employees enter the system:

1. **Employee import** requires `Assigned HR Employee ID` on every row, and refuses a workbook where
   two employees of the same department and location name different HR users, or where a row
   contradicts a mapping already stored. Importing any employee of a department therefore
   establishes that department's HR mapping.
2. **Migrations** seed a mapping for every department that holds a demo employee.

A standing verification query:

```sql
SELECT DISTINCT d.code
  FROM employees e JOIN departments d ON d.id = e.department_id
 WHERE resolve_org_hr(e.department_id, e.location_id, 'HR') IS NULL;
-- Expected: no rows.
```

---

## 5. `employee_org_assignments` — the one place the mapping is read from

A view, added by migration 010. It returns the employee, the names of their department, location and
job position, their reporting manager, and their resolved Assigned HR and HRVP.

Every feature that needs an employee's organisational mapping reads this view: the employee
directory, the transfer-request service (to snapshot the approvers), transfer status tracking and
completion confirmation. Nothing re-implements the resolution.

---

## 6. HR users have a complete organisational mapping

A **deferred constraint trigger**, `enforce_hr_user_org_mapping`, refuses to commit a transaction in
which an employee holding `HR` or `HRVP` has no `manager_employee_id`. It is installed on both
`employee_roles` (insert/update) and `employees` (update of `manager_employee_id`), and checks only
the employee the triggering row touched.

It is **deferred to COMMIT** so that one transaction may insert employees, link managers and grant
roles in any order — which is exactly what the employee import does — while still refusing to commit
an HR user with no reporting line.

Department and Location are already `NOT NULL` on `employees`, so this trigger completes the rule.

---

## 7. `employee_transfer_requests`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` PK | Internal. Never exposed. |
| `request_number` | `varchar(20)` unique, not null | `TRF-000001`. The public identifier. |
| `employee_id` | `uuid` not null → `employees` | Subject of the transfer. |
| `current_department_id` | `uuid` not null → `departments` | Snapshot at submission. |
| `current_location_id` | `uuid` not null → `locations` | Snapshot at submission. |
| `current_job_position_id` | `uuid` not null → `job_positions` | Snapshot at submission. |
| `current_manager_employee_id` | `uuid` null → `employees` | Snapshot: the manager-stage approver. |
| **`current_hr_employee_id`** | `uuid` null → `employees` | **Snapshot: the HR-stage approver.** Added by 010. |
| **`current_hrvp_employee_id`** | `uuid` null → `employees` | **Snapshot: the fallback HR-stage approver.** Added by 010. |
| `proposed_department_id` | `uuid` not null → `departments` | |
| `proposed_location_id` | `uuid` not null → `locations` | |
| `proposed_job_position_id` | `uuid` not null → `job_positions` | |
| `effective_date` | `date` not null | |
| `reason` | `varchar(1000)` null | Optional. |
| `status` | `varchar(30)` not null | See §7.1. |
| **`approval_route`** | `varchar(20)` not null, default `STANDARD` | **`STANDARD`, `MANAGER_TRANSFER`, `HR_TRANSFER`.** Added by 010. |
| `submitted_at`, `completed_at`, `created_at`, `updated_at` | `timestamptz` | |

### 7.1 Status values

```text
SUBMITTED
PENDING_MANAGER_APPROVAL
PENDING_HR_APPROVAL
PENDING_CRO_APPROVAL      ← added by migration 010
APPROVED
IN_PROGRESS
COMPLETED
REJECTED
```

### 7.2 Constraints

| Name | Rule | Why |
|---|---|---|
| `employee_transfer_requests_status_check` | status in the list above | No free-text status. |
| `employee_transfer_requests_approval_route_check` | route in the three values | No free-text route. |
| `transfer_requests_one_active_per_employee` | unique `(employee_id)` where `status NOT IN ('COMPLETED','REJECTED')` | BUS-RULE-011 as a database guarantee. |
| **`transfer_request_assignment_must_change`** | at least one of department, location or job position differs from the current snapshot | **BUS-RULE-027.** Added `NOT VALID` so an existing demo row is not rewritten; every new and updated row is checked. |

Indexes: `employee_id`, `status`, `(employee_id, created_at DESC)`, `current_manager_employee_id`,
and added by 010: `current_hr_employee_id`, `(approval_route, status)`.

### 7.3 Why the approver snapshot exists

`department_hr_assignments` is mutable by design. Without the snapshot, re-mapping a department's HR
would move every in-flight request to a different approver and the approval history would no longer
explain why a particular person was asked. The snapshot is the same reasoning that already applies
to the organisational snapshot (`employee-transfer-request.AC11`).

---

## 8. `transfer_approval_actions` — approval history

Append-only. A new decision never overwrites an earlier one.

| Column | Notes |
|---|---|
| `transfer_request_id` | → `employee_transfer_requests`, cascade delete |
| `stage` | `SUBMISSION`, `MANAGER_APPROVAL`, `HR_APPROVAL`, **`CRO_APPROVAL`** (added by 010) |
| `action` | `ROUTE`, `APPROVE`, `REJECT` |
| `acted_by_employee_id` | → `employees`, null for the system router |
| `acted_by_actor` | The portal user reference |
| `actor_role` | `SYSTEM`, `MANAGER`, `HR`, **`HRVP`**, **`CRO`** (added by 010) |
| `comment` | Optional on approval, mandatory on rejection |
| `previous_status`, `new_status` | The transition this action performed |
| `acted_at` | |

`approval_actions_one_decision_per_stage` — unique `(transfer_request_id, stage)` where
`action IN ('APPROVE','REJECT')` — makes "a stage reaches a final decision only once" a database
guarantee across all four stages.

Every decision is applied by a status-conditional `UPDATE` inside the transaction that also appends
the history row, so status can never diverge from history and a stale or concurrent approval cannot
win.

---

## 9. `transfer_downstream_activities`, `transfer_notifications`

Unchanged by this revision. Downstream orchestration begins from `APPROVED` and is route-agnostic:
it does not matter which chain produced the approval.

---

## 10. Roles, permissions and access control

### 10.1 `roles`

| Code | Name | Introduced |
|---|---|---|
| `EMPLOYEE` | Employee | 001 |
| `MANAGER` | Manager | 003 |
| `HR` | Human Resources | 003 |
| `SUPER_ADMIN` | Super Administrator | 008 |
| **`HRVP`** | **HR Vice President** | **010** |
| **`CRO`** | **Chief Resourcing Officer** | **010** |

### 10.2 `role_permissions`

| Role | Permissions |
|---|---|
| `EMPLOYEE` | `transfer.request`, `employee.read.self` |
| `MANAGER` | `transfer.approve.manager`, `employee.read.reports` |
| `HR` | `transfer.approve.hr`, `employee.read.assigned` |
| `HRVP` | `transfer.approve.hr`, `employee.read.department` |
| `CRO` | `transfer.approve.cro`, `employee.read.organisation` |
| `SUPER_ADMIN` | `employee.import`, `transfer.orchestrate` |

A user holding several roles receives the union. A caller can never supply or influence the roles a
session receives.

`CRO` holds organisation-wide **read** and the escalated approval, and nothing else. It cannot
import employee data and cannot start downstream orchestration: organisation-wide visibility is not
organisation-wide authority to change data (ADR-0003 PDD-008).

### 10.3 Relationship-based access

Permissions say what kind of thing a user may do. **Which employees** they may do it to is decided
by the employee's own relationships, evaluated by `resolveAccessBasis`:

| Basis | Relationship, as read from `employee_org_assignments` |
|---|---|
| `SELF` | `employee_id` or `portal_user_id` matches the viewer |
| `MANAGER` | `manager_employee_id` is the viewer |
| `HR` | `hr_employee_id` is the viewer **and** the viewer holds `HR` or `HRVP` |
| `HRVP` | `hrvp_employee_id` is the viewer **and** the viewer holds `HRVP` |
| `CRO` | the viewer holds `CRO` |

Anything else is `null`, and `null` is a refusal. The full rule set, including the negative cases,
is specified in `specs/employee-data-access-control.spec.md`.

---

## 11. Approval routes as data

The route is stored on the request; the stage sequence is declared in one table in
`transfer-approval.workflow.ts`:

| Route | Stage 1 | Stage 2 | Then |
|---|---|---|---|
| `STANDARD` | `PENDING_MANAGER_APPROVAL` | `PENDING_HR_APPROVAL` | `APPROVED` |
| `MANAGER_TRANSFER` | `PENDING_HR_APPROVAL` | `PENDING_CRO_APPROVAL` | `APPROVED` |
| `HR_TRANSFER` | `PENDING_MANAGER_APPROVAL` | `PENDING_CRO_APPROVAL` | `APPROVED` |

Any transition absent from that table is refused with `409 INVALID_STATE_TRANSITION`, including a
transition that is valid on a *different* route. Rejection is permitted from any pending stage.

---

## 12. Normalisation notes

What is deliberately **not** duplicated:

- The Assigned HR / HRVP is not on `employees`; it is resolved from `department_hr_assignments`.
- Department, location and job position **names** live only in their reference tables. Every other
  table references them by `uuid`.
- The approval history does not restate the request; it records the transition.
- `employee_transfer_requests.status` answers "what state is this in"; `transfer_approval_actions`
  answers "who decided what, when". Neither derives the other.

What is duplicated **on purpose**, and why:

- The transfer request's organisational snapshot and approver snapshot. These are historical facts
  about a point in time, not copies of current data. Losing them would let a later master-data change
  rewrite the meaning of an already-submitted request (§7.3).

---

## 13. Verification queries

```sql
-- Every department that holds an employee has an HR.
SELECT DISTINCT d.code FROM employees e JOIN departments d ON d.id = e.department_id
 WHERE resolve_org_hr(e.department_id, e.location_id, 'HR') IS NULL;

-- Every HR or HRVP user has a reporting manager.
SELECT e.employee_code FROM employees e
  JOIN employee_roles er ON er.employee_id = e.id
  JOIN roles r ON r.id = er.role_id
 WHERE r.code IN ('HR','HRVP') AND e.manager_employee_id IS NULL;

-- No transfer request leaves the assignment unchanged.
SELECT request_number FROM employee_transfer_requests
 WHERE proposed_department_id = current_department_id
   AND proposed_location_id = current_location_id
   AND proposed_job_position_id = current_job_position_id;

-- An organisation-level authority exists, so the escalated routes are reachable.
SELECT count(*) FROM employee_roles er JOIN roles r ON r.id = er.role_id WHERE r.code = 'CRO';

-- No approval stage reached a final decision twice.
SELECT transfer_request_id, stage, count(*) FROM transfer_approval_actions
 WHERE action IN ('APPROVE','REJECT') GROUP BY 1,2 HAVING count(*) > 1;
```

All four of the first queries are expected to return no rows, and the fifth at least one.

---

## 14. Revision R2a — Portal Identity and Demo Fixture Scoping (2026-09-18)

Two schema-adjacent corrections found by importing the 500-record sample into a live database. Both
were invisible to unit tests, because a unit test supplies an empty set of stored HR assignments and
an empty employee table.

### 14.1 `portal_user_id` is populated by the import

Described in §3. The column and its unique index existed since migration 003; nothing wrote to it.
No migration was needed — only the import's `INSERT`.

### 14.2 Migration 012 no longer claims departments it has no employee in

The demo organisation fixture originally inserted a department-wide `HRVP` row, and a department-wide
`HR` row, for **all twelve** departments — including the eight holding no demo employee.

That made the 500-record sample workbook unimportable into a demo database: every row naming its own
HRVP for, say, Finance was refused with `HRVP_ASSIGNMENT_CONFLICT`, because the fixture had already
claimed Finance for somebody else. The validation was correct; the fixture was overreaching.

Migration 012 now maps only the scopes its own employees occupy:

```text
HR   (location scoped)   RND/KOL, RND/BLR, ENG/KOL, HR/BLR, IT/BLR, OPS/DEL
HRVP (department scoped) RND, ENG, HR, IT, OPS
```

A fixture must not assert authority over a department it has no employee in. The location-scoped HR
rows also exercise the location-aware resolution that a department-wide row would have hidden.

### 14.3 The two organisations still cannot share one database

Even scoped, the demo organisation and the sample workbook both claim the five departments the demo
occupies. That is a genuine conflict — two different HR users for one department — and rejecting it
is the rule working.

The stack therefore accepts `SKIP_DEMO_ORGANISATION=true`, which omits migrations 007 and 012 and
leaves an empty organisation for the workbook. Migration 009 still runs, so a Super Administrator
exists to perform the import (BRD AS-015).

### 14.4 Verification

Against PostgreSQL 18, migrations 001–011 applied without 007 and 012:

```text
import of employee-import-sample-500.xlsx   500 rows, 0 failed
sign-in accounts                            total 501, page 20, truncated true
search 'ghosh'                               50 matches
employee directory as the authority          total 501, page 25, truncated true
employee directory as a plain employee       total 1, basis SELF
employee directory as a manager              total 18, bases MANAGER and SELF
transfer options for an imported employee    current location, department, role,
                                             manager and assigned HR / HRVP all resolved
```