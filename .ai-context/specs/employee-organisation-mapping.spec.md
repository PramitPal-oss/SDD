# Spec: Employee Organisation Mapping

## Spec ID

`employee-organisation-mapping`

## Status

Approved v1.0 — Gate 1 decisions resolved 2026-09-18

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/employee-organisation-mapping.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*. **v1.2 is a Draft awaiting Gate 1** — see "Revision v1.2" at the end of this file.

## Linked BRD

`.ai-context/BRD.md#BRD-003` — Revision R2: BR-029, BR-030, BR-031, BR-035, BR-036;
BUS-RULE-028, BUS-RULE-029, BUS-RULE-033.

---

## Intent

Give every employee a complete, explicit organisational mapping — Location, Department / Business
Unit, Role / Designation, Reporting Manager and Assigned HR / HR Vice President — hold it in a form
that cannot contradict itself, make it visible in the Employee Details interface, and establish it
through the employee import.

This specification owns the **organisational mapping model** and its enforcement wherever it
appears: the data model, the employee import's organisational columns and their validation, the
Employee Details interface, and the organisation-level authority role.

It does **not** own who may *see* a given employee's mapping. That is
`employee-data-access-control.spec.md`, which this specification depends on for every read.

---

## Context

### Business context

Revision R1 of the journey recorded an employee's department, location, job position and manager,
and treated HR as an organisation-wide role: any HR user could validate any transfer. R2 requires
the organisation to be described properly — each employee mapped to a specific HR, each department
covered by at least one HR, and each HR user themselves placed in the organisation — because the
approval workflow and the employee-data access rules both depend on those relationships being
unambiguous.

The worked example from the requirement:

| | |
| --- | --- |
| Employee | Pramit |
| Current Location | Kolkata |
| Current Department | R&D |
| Role / Designation | Software Engineer |
| Current Manager | Aditya Saha |
| Assigned HR | Ankita |

### Builds on

- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/data-model.md`
- `.ai-context/BRD.md` (R2)
- `.ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md`
- `.ai-context/specs/portal-authentication.spec.md` — supplies the identity and the persisted
  role/permission model

### Enables

- `.ai-context/specs/employee-data-access-control.spec.md` — the relationships this spec establishes
  are what that spec authorises against
- `.ai-context/specs/transfer-approval-workflow.spec.md` — the Assigned HR / HRVP and the subject's
  roles decide the approval route
- `.ai-context/specs/employee-data-import.spec.md` — carries the mapping into the portal

---

# Functional Requirements

## FR1 — Complete employee mapping

Every employee shall be associated with:

| Relationship | Required |
|---|---|
| Location | Yes |
| Department / Business Unit | Yes |
| Role / Designation | Yes |
| Reporting Manager | Yes, except for a legitimate top-of-organisation employee |
| Assigned HR | Yes |
| Assigned HR Vice President | Where the department has one |

## FR2 — Assigned HR is a relationship, not duplicated employee information

The Assigned HR and HR Vice President shall be held as a mapping from **Department**, and where
applicable **Location**, to the HR user — not as a value copied onto each employee record.

An employee's Assigned HR shall be derived from the department and location that employee occupies.

Where both a location-specific mapping and a department-wide mapping exist for a department, the
location-specific mapping applies.

**Rationale.** Duplicating the HR onto each employee makes one organisational change many writes,
and makes it possible for two employees of the same department and location to disagree about who
their HR is. The relationship gives the question one answer.

## FR3 — Department coverage

Every department shall have at least one HR assigned.

At most one HR and at most one HR Vice President shall be mapped to a given department and location
scope, so that "who is this employee's HR?" resolves to exactly one person.

## FR4 — HR users are themselves mapped

An HR or HR Vice President user shall have a Location, a Department and a Reporting Manager of their
own.

## FR5 — Organisation-level authority

The solution shall support an organisation-level authority role that participates in escalated
approvals.

That role shall hold organisation-wide employee **read** access and the escalated approval
capability, and shall hold no write capability: it shall not be able to change employee
information, import employee master data, or perform downstream fulfilment activities.

The specific role is a proposed design decision (Gate 1 decision 1).

## FR6 — Visible Employee Details

The portal shall present an Employee Details interface showing, for an employee the signed-in user
is authorised to see:

- Employee ID and name;
- Corporate email;
- Location;
- Department / Business Unit;
- Role / Designation;
- Employment status;
- Reporting Manager;
- Assigned HR;
- Assigned HR Vice President.

A relationship that is not assigned shall be shown as such rather than rendered blank.

The interface shall additionally state **why** the signed-in user may see that employee, so an
authorisation decision is never invisible.

## FR7 — Establishing the mapping through import

The employee import shall carry the organisational mapping for every imported employee, and shall
validate it. The import columns and their validation rules are specified in §"Import Contract"
below and referenced from `employee-data-import.spec.md`.

## FR8 — The mapping is consumed, not administered

Departments, locations, job positions, reporting lines and the department HR mapping arrive through
organisational master data and the employee import. This specification introduces **no**
organisation-structure administration interface, so BRD §15 is unchanged (BRD §17.2 CR-006).

---

# Data Model

Authoritative description: `.ai-context/data-model.md` §3–§6.

```text
departments ──┐                          locations ──┐
              ├── department_hr_assignments ──────────┘
              │      (department_id, location_id?, assignment_type, hr_employee_id)
              │                    │
              ▼                    ▼ hr_employee_id
          employees  ◄──── manager_employee_id (self reference)
              │
              ▼
   employee_org_assignments        the one view every feature reads the mapping from
     = employee + department + location + job position + manager
     + resolve_org_hr(department, location, 'HR')
     + resolve_org_hr(department, NULL, 'HRVP')
```

Guarantees the schema provides:

| Guarantee | Mechanism |
|---|---|
| Location, Department, Role are always present | `NOT NULL` columns on `employees` |
| An employee cannot manage themselves | `employee_cannot_manage_self` check |
| One HR per department and location | `department_hr_scoped_unique` partial unique index |
| One department-wide HR and HRVP per department | `department_hr_default_unique` partial unique index |
| An HR or HRVP user has a reporting manager | `enforce_hr_user_org_mapping` deferred constraint trigger |
| One portal identity per employee | `employees_portal_user_idx` partial unique index |
| The mapping is read one way only | `employee_org_assignments` view |

---

# Import Contract

The employee import workbook carries thirteen columns. The first nine are unchanged from R1; the
last four are added by this specification.

| Column | Required | Rule |
|---|---|---|
| Employee ID | Yes | Unique within the workbook and not already present in the portal |
| First Name | Yes | |
| Last Name | Yes | |
| Email | Yes | Valid, unique within the workbook and not already present |
| Manager Employee ID | Conditional | Blank only for a legitimate top-level employee. Must resolve in the workbook or the portal. Must not be the employee themselves. **Mandatory when the row grants HR or HRVP.** |
| Department / Business Unit | Yes | Must be an active department |
| Location | Yes | Must be an active location |
| Role / Job Position | Yes | Must be an active job position |
| Employment Status | Yes | `ACTIVE`, `INACTIVE`, `ON_LEAVE` |
| **Assigned HR Employee ID** | **Yes** | Must resolve in the workbook or the portal, and must hold `HR` or `HRVP` |
| **Assigned HRVP Employee ID** | **Conditional** | Where the department has an HR Vice President. Must resolve and must hold `HRVP` |
| **Portal Roles** | **No** | Semicolon or comma separated. Allowed: `EMPLOYEE`, `MANAGER`, `HR`, `HRVP`, `CRO`. Blank means `EMPLOYEE` |
| **Portal User ID** | **No** | The identifier the employee signs in as. Blank derives it from the corporate email. Unique across the portal, at most 150 characters, no whitespace |

## Organisational validation rules

| Code | Rule |
|---|---|
| `REQUIRED_FIELD` | `Assigned HR Employee ID` is present |
| `UNKNOWN_HR` | The referenced Assigned HR resolves in the workbook or the portal |
| `HR_ROLE_REQUIRED` | The referenced Assigned HR holds `HR` or `HRVP` |
| `UNKNOWN_HRVP` | The referenced Assigned HRVP resolves |
| `HRVP_ROLE_REQUIRED` | The referenced Assigned HRVP holds `HRVP` |
| `HR_USER_REQUIRES_MANAGER` | A row granting `HR` or `HRVP` supplies a Manager Employee ID |
| `CONFLICTING_HR_ASSIGNMENT` | Two rows of the same department **and** location name the same Assigned HR |
| `CONFLICTING_HRVP_ASSIGNMENT` | Two rows of the same department name the same Assigned HRVP |
| `HR_ASSIGNMENT_CONFLICT` | A row does not contradict an HR mapping already stored for that department and location |
| `HRVP_ASSIGNMENT_CONFLICT` | A row does not contradict an HRVP mapping already stored for that department |
| `CIRCULAR_MANAGEMENT` | The reporting lines described by the workbook contain no cycle |
| `ROLE_NOT_IMPORTABLE` | Every declared portal role is one the import may grant |
| `UNKNOWN_ROLE` | Every declared portal role is configured in the portal |
| `INVALID_PORTAL_USER_ID` | The resolved portal identifier is 1 to 150 characters with no whitespace |
| `DUPLICATE_PORTAL_USER_ID` | Two rows do not resolve to the same portal identifier |
| `PORTAL_USER_ID_ALREADY_EXISTS` | The resolved portal identifier is not already held by another employee |

## Persistence

Because the Assigned HR describes a department and location scope rather than an employee attribute,
the import writes it **once per distinct scope** into the department HR mapping. Nothing is written
onto the employee rows for it.

The import remains a single atomic operation: employees, then reporting lines, then portal roles,
then the department HR mapping, in one transaction. Any failure imports nothing.

---

# API Contract

## employee-organisation-mapping.API01 — `GET /api/v1/employees/me`

Returns the signed-in employee's own organisational mapping.

### Request

No body. Authentication required.

### Success — `200 OK`

```json
{
  "employeeId": "E005",
  "name": "Pramit Pal",
  "email": "pramit.pal@example.com",
  "employmentStatus": "ACTIVE",
  "location": { "code": "KOL", "name": "Kolkata" },
  "department": { "code": "RND", "name": "Research & Development" },
  "role": { "code": "SOFTWARE_ENGINEER", "name": "Software Engineer" },
  "reportingManager": { "employeeId": "E003", "name": "Aditya Saha" },
  "assignedHr": { "employeeId": "E004", "name": "Ankita Dutta" },
  "assignedHrvp": { "employeeId": "E002", "name": "Sanjana Ghosh" },
  "accessBasis": "SELF"
}
```

`reportingManager`, `assignedHr` and `assignedHrvp` are `null` when not assigned.

### Exceptions

| Code | Condition | Response |
|---|---|---|
| 401 | Not authenticated | Authentication error |
| 404 | The portal identity maps to no employee record | `{ "code": "NOT_FOUND", "message": "Employee record not found" }` |
| 500 | Mapping cannot be retrieved | Safe generic server error |

---

## employee-organisation-mapping.API02 — `GET /api/v1/employees`

Searches the employees the signed-in user's organisational relationships entitle them to see.

### Request

| Query parameter | Type | Default | Description |
|---|---|---|---|
| `q` | string, at most 150 characters | `""` (all) | Filters by name, employee ID, department, location or role |
| `limit` | integer, 1 to 50 | 25 | Maximum employees returned in one page |

**The filter and the bound are applied on the server, in the same query as the visibility
predicate.** An organisation-level authority may see every employee, so after an employee import an
unbounded list would be hundreds of rows and would grow with every employee added. Applying the
filter in the same statement is also what guarantees that an employee the viewer may not see is
never read, searched or counted.

`limit` above the maximum is rejected with `400` rather than silently clamped.

### Success — `200 OK`

```json
{
  "total": 18,
  "truncated": false,
  "employees": [
    {
      "employeeId": "E005",
      "name": "Pramit Pal",
      "department": { "code": "RND", "name": "Research & Development" },
      "location": { "code": "KOL", "name": "Kolkata" },
      "role": { "code": "SOFTWARE_ENGINEER", "name": "Software Engineer" },
      "reportingManager": { "employeeId": "E003", "name": "Aditya Saha" },
      "assignedHr": { "employeeId": "E004", "name": "Ankita Dutta" },
      "accessBasis": "MANAGER"
    }
  ]
}
```

The scope is decided server-side by `employee-data-access-control`. An employee the caller has no
relationship with is absent from the list; it is never returned and filtered client-side.

### Exceptions

| Code | Condition | Response |
|---|---|---|
| 401 | Not authenticated | Authentication error |
| 403 | The portal identity maps to no employee record | `{ "code": "EMPLOYEE_CONTEXT_REQUIRED", … }` |
| 500 | Listing fails | Safe generic server error |

---

## employee-organisation-mapping.API03 — `GET /api/v1/employees/{employeeId}`

Returns one employee's organisational mapping, where the caller has a relationship to that employee.

### Path parameters

| Field | Type | Required | Description |
|---|---|---|---|
| `employeeId` | string | Yes | The organisation-assigned Employee ID, for example `E005` |

### Success — `200 OK`

Same payload as API01, with `accessBasis` set to the relationship that permitted the read:
`SELF`, `MANAGER`, `HR`, `HRVP` or `CRO`.

### Exceptions

| Code | Condition | Response |
|---|---|---|
| 401 | Not authenticated | Authentication error |
| 403 | The portal identity maps to no employee record | `{ "code": "EMPLOYEE_CONTEXT_REQUIRED", … }` |
| 404 | The employee does not exist, **or** the caller has no organisational relationship with them | `{ "code": "NOT_FOUND", "message": "Employee record not found or not accessible" }` |
| 500 | Retrieval fails | Safe generic server error |

A caller who is not entitled to an employee receives the same answer as for an employee that does
not exist. Distinguishing them would let an unrelated user enumerate employee identifiers
(`employee-data-access-control.AC6`).

---

# Acceptance Criteria

## employee-organisation-mapping.AC1 — Complete mapping per employee

**Given** an employee record held by the portal
**When** that employee's organisational mapping is retrieved
**Then** the Location, Department / Business Unit, Role / Designation, Reporting Manager and
Assigned HR shall all be available, and the Assigned HR Vice President shall be available where the
department has one
**And** a Reporting Manager shall be absent only for a legitimate top-of-organisation employee.

---

## employee-organisation-mapping.AC2 — Assigned HR is derived from the department mapping

**Given** a department and location mapped to an HR user
**When** an employee of that department and location has their mapping retrieved
**Then** that HR user shall be the employee's Assigned HR
**And** the Assigned HR shall not be stored against the employee record.

**Given** a department with both a department-wide HR mapping and a location-specific HR mapping
**When** an employee of that location has their mapping retrieved
**Then** the location-specific HR shall be the Assigned HR.

---

## employee-organisation-mapping.AC3 — One HR per scope

**Given** a department and location already mapped to an HR user
**When** a different HR user is mapped to the same department and location
**Then** the system shall refuse the second mapping, so an employee's Assigned HR is never ambiguous.

---

## employee-organisation-mapping.AC4 — HR users are mapped into the organisation

**Given** an employee who is granted the HR or HR Vice President role
**When** that employee has no Reporting Manager
**Then** the system shall refuse to record that state.

Location and Department are always present for every employee (AC1), which completes BUS-RULE-029.

---

## employee-organisation-mapping.AC5 — Every department has an HR

**Given** a workbook containing employees of a department
**When** the import completes successfully
**Then** that department shall have at least one HR mapped
**And** an employee of that department shall resolve an Assigned HR.

---

## employee-organisation-mapping.AC6 — Import carries the organisational mapping

**Given** an employee import workbook
**When** it is uploaded
**Then** the system shall accept the Assigned HR Employee ID, Assigned HRVP Employee ID and Portal
Roles columns alongside the existing employee and organisational columns
**And** a workbook missing any mandatory column shall be rejected with the missing columns
identified.

---

## employee-organisation-mapping.AC7 — Import validates organisational references

**Given** an employee import workbook
**When** any of the following holds
- a referenced Assigned HR or Assigned HRVP cannot be resolved,
- a referenced Assigned HR does not hold an HR or HRVP role,
- a referenced Assigned HRVP does not hold the HRVP role,
- a row granting HR or HRVP supplies no Reporting Manager,
- a declared portal role is not one the import may grant,

**Then** the system shall reject the complete import and identify the affected row and field
**And** no employee record, role grant or HR mapping from that workbook shall be persisted.

---

## employee-organisation-mapping.AC8 — Import validates relationship consistency

**Given** an employee import workbook
**When** two rows of the same department **and** location name different Assigned HR users, or two
rows of the same department name different Assigned HRVP users, or a row contradicts a mapping
already stored, or the reporting lines contain a cycle
**Then** the system shall reject the complete import and identify the conflicting rows.

---

## employee-organisation-mapping.AC9 — Portal roles are granted as declared

**Given** an employee row declaring one or more portal roles
**When** the import succeeds
**Then** each declared role shall be granted to that employee
**And** a row declaring no role shall receive the `EMPLOYEE` role
**And** a role the import may not grant shall have been rejected by AC7.

---

## employee-organisation-mapping.AC10 — Organisation-level authority capabilities

**Given** a user holding the organisation-level authority role
**When** that user acts
**Then** they shall be able to read employee organisational information across the organisation
**And** approve or reject an escalated Internal Transfer Request
**And** they shall not be able to change employee information, import employee master data, or
perform downstream fulfilment activities.

---

## employee-organisation-mapping.AC11 — Employee Details interface

**Given** a signed-in user
**When** they open Employee Details
**Then** they shall see their own complete organisational mapping
**And** the employees they are responsible for, each labelled with the relationship that entitles
them to it
**And** an unassigned relationship shall be shown as unassigned rather than blank.

---

## employee-organisation-mapping.AC12 — The interface is not the control

**Given** a signed-in user
**When** the interface requests an employee record the user is not entitled to
**Then** the request shall be refused by the API
**And** the interface shall report that the record is not available, and shall not present any part
of it.

---

## employee-organisation-mapping.AC13 — Standard import template matches the import

**Given** the downloadable standard import template
**When** its example rows are parsed and validated by the import
**Then** they shall pass validation with no errors
**And** the example rows shall describe a complete, self-consistent organisation using fictional
data only.

---

## employee-organisation-mapping.AC14 — Sample dataset

**Given** the 500-record sample employee dataset published with the solution
**When** it is parsed and validated by the import
**Then** it shall contain exactly 500 employee records
**And** pass validation with no errors
**And** cover multiple locations, departments, roles, managers, HR users and HRVP mappings
**And** every referenced manager, HR user and HRVP shall exist within the dataset with a valid
organisational mapping.

---

# Spec-Derived Unit Test Cases

| Test ID | Maps to AC | Level | Scenario | Expected |
|---|---|---|---|---|
| `employee-organisation-mapping.UT01` | AC6 | Parser | Workbook carries the organisational columns | Manager, Assigned HR, Assigned HRVP and Portal Roles reach the domain |
| `employee-organisation-mapping.UT02` | AC7 | Validation | `Assigned HR Employee ID` is blank | Rejected with row and field |
| `employee-organisation-mapping.UT03` | AC4, AC7 | Validation | A row grants HR with no Manager Employee ID | `HR_USER_REQUIRES_MANAGER` |
| `employee-organisation-mapping.UT04` | AC7 | Validation | Assigned HR cannot be resolved, or holds no HR role | `UNKNOWN_HR` / `HR_ROLE_REQUIRED` |
| `employee-organisation-mapping.UT05` | AC3, AC8 | Validation | Two rows of one department and location name different HR users | `CONFLICTING_HR_ASSIGNMENT` |
| `employee-organisation-mapping.UT06` | AC8 | Validation | Reporting lines in the workbook form a cycle | `CIRCULAR_MANAGEMENT` |
| `employee-organisation-mapping.UT07` | AC9 | Persistence | Row declares `EMPLOYEE;MANAGER` | Both roles granted |
| `employee-organisation-mapping.UT08` | AC2, AC5 | Persistence | Two employees share a department and location | One HR mapping written for that scope; no HR column written on the employee rows |
| `employee-organisation-mapping.UT09` | AC7 | Service | Assigned HR unresolvable | `422`; nothing persisted |
| `employee-organisation-mapping.UT10` | AC13 | Template | Template example rows run through the real parser and validator | No validation errors |
| `employee-organisation-mapping.UT11` | AC1, AC11 | API | API01 for the signed-in employee | Complete mapping returned with `accessBasis: SELF` |
| `employee-organisation-mapping.UT12` | AC11 | Frontend | Employee Details opens for the signed-in employee | Location, department, role, manager, HR and HRVP all displayed |
| `employee-organisation-mapping.UT13` | AC11 | Frontend | Viewer responsible for nobody | Told so plainly; no colleague records shown |
| `employee-organisation-mapping.UT14` | AC11 | Frontend | Viewer responsible for an employee | That employee listed with the relationship that entitles them |
| `employee-organisation-mapping.UT15` | AC12 | Frontend | API refuses a record the interface offered | Controlled message; no part of the record rendered |
| `employee-organisation-mapping.UT16` | AC14 | Dataset | The committed 500-record sample workbook | Exactly 500 rows; passes the import's own validation; relationships resolve internally |

---

# Explicitly Out of Scope

- Creating, renaming or deactivating departments, locations or job positions.
- Any organisation-structure administration interface (BRD §15, §17.2 CR-006).
- Changing an employee's organisational mapping through the portal. The transfer journey changes it
  as a consequence of an approved transfer; there is no direct edit.
- Deciding who may see a given employee — `employee-data-access-control.spec.md`.
- The approval routes themselves — `transfer-approval-workflow.spec.md`.
- Employee self-registration, portal account creation, credential management.
- More than one HR per department and location (BRD §17.4 OD-005).

---

# Security Requirements

- Every read of employee organisational information shall be authorised server-side against the
  employee's own relationships, per `employee-data-access-control.spec.md`.
- Organisation-wide read access shall never imply write access (FR5, BR-035).
- The employee import shall not be able to grant the role that performs employee import.
- An access refusal shall not disclose whether the employee exists.
- Employee organisational information and corporate email shall not be written to application logs.
- Import validation messages shall expose only what is needed to correct the workbook.
- All identifiers supplied by a client shall be treated as untrusted input; the internal employee
  UUID shall never be exposed.

---

# Non-Functional Constraints

The implementation shall comply with `.ai-context/constitution.md`. In particular:

- test-first development is mandatory;
- PostgreSQL remains the system of record;
- the Assigned HR resolution shall be a single indexed lookup, and the employee mapping shall be
  readable in one query, so no N+1 pattern is introduced on the Employee Details path;
- no new datastore, service or global state library is introduced;
- the mapping model is recorded in `architecture.md` and `data-model.md`, and the decision in
  ADR-0003.

---

# Dependencies

- Authenticated identity and the persisted role/permission model
  (`portal-authentication.spec.md`).
- Department, location and job-position master data.
- `employee-data-access-control.spec.md` for every read.
- PostgreSQL.

---

# Gate 1 Decisions

Approved 2026-09-18. Decisions 1 to 4 are **proposed design decisions** (BRD §17.3) because the
assessment does not specify them; the rest are derived from existing requirements.

1. **Organisation-level authority.** Role code `CRO`, labelled "Chief Resourcing Officer"
   (PDD-001). The code is what the solution depends on; the label may be renamed by the business
   without a schema or code change.
2. **HR Vice President.** A department-level role, mapped through the same department HR mapping
   with an assignment type of `HRVP`. It is the HR escalation for the department and the fallback
   approver where the Assigned HR cannot act (PDD-005).
3. **Assigned HR scope.** Department, optionally narrowed to a location. A location-specific
   mapping wins over a department-wide one (PDD-005, ADR-0003 D1).
4. **Importable roles.** `EMPLOYEE`, `MANAGER`, `HR`, `HRVP`, `CRO`. `SUPER_ADMIN` is deliberately
   excluded: granting the importing role through the file it imports would let one upload widen who
   may upload (PDD-009).
5. **Assigned HR is mandatory for every employee row.** The relationship is what the approval
   workflow and the access rules depend on, so an employee without one cannot participate in the
   journey.
6. **An employee may be their own department's HR.** This is legitimate for an HR business partner
   embedded in their own department. Because an employee never approves their own transfer, the
   HRVP is then the eligible approver (BRD AS-018).
7. **Blank Reporting Manager.** Remains legitimate for a top-of-organisation employee, exactly as
   R1 decided. It is *not* legitimate for an HR or HRVP user (AC4).
8. **Assigned HRVP is optional.** A department without an HR Vice President is valid; the
   escalation then rests with the organisation-level authority.
9. **No organisation-structure administration.** The mapping arrives through master data and the
   import, so BRD §15 is unchanged.
10. **Employee Details visibility.** The screen is offered to every recognised portal role, because
    every one of them has at least their own record to look at. What it shows is decided by the
    server. Offering a screen is never an authorisation decision.
11. **Employee identifier in API paths.** The organisation-assigned Employee ID (`E005`). The
    internal UUID is never exposed, matching the existing convention for transfer requests
    (`TRF-000001`).

---

# Traceability

| Business requirement | Acceptance criteria | Tests |
|---|---|---|
| BR-029 Employee organisational mapping | AC1, AC2 | UT01, UT08, UT11 |
| BR-030 Visible Employee Details | AC11, AC12 | UT11–UT15 |
| BR-031 Department and HR mapping | AC2, AC3, AC4, AC5 | UT03, UT05, UT08 |
| BR-035 Visibility without write authority | AC10 | `employee-data-access-control.UT17` |
| BR-036 Import organisational information | AC6, AC7, AC8, AC9, AC13, AC14 | UT01–UT10, UT16 |
| BUS-RULE-028 Every employee fully mapped | AC1, AC7 | UT02, UT16 |
| BUS-RULE-029 Department HR coverage; HR users mapped | AC4, AC5 | UT03, UT16 |
| BUS-RULE-033 Read is not write | AC10 | `employee-data-access-control.UT17` |

---

# Revision v1.1 — Portal Identity and Server-Side Search (2026-09-18)

## What changed

Three additions, each closing a gap that only appeared once a 500-record organisation was actually
imported and used.

### 1. `Portal User ID` on the import

BRD §11.1 lists Portal User Identifier as required employee master data, but no revision of the
import populated it. An imported employee therefore held organisational roles and **no portal
identity**: the sign-in screen offers only employees that have one, so nobody could sign in as any
of the 500 imported employees. The import established an organisation that no user could act as.

The column is optional. A blank cell derives the identifier from the corporate email, which is
already required and already unique, so the derived value inherits both properties.

### 2. The employee directory is searched on the server

An organisation-level authority may see every employee. API02 previously returned all of them, which
after an import is hundreds of rows and grows with each employee added. `q` and `limit` are now
applied in the same query as the visibility predicate, so an employee the viewer may not see is
never read, searched or counted.

### 3. Employee details on the transfer form

FR6 said the mapping must be visible in the Employee Details interface. BR-030 says "wherever
applicable", and the transfer form is the place it matters most: it is the assignment the employee is
choosing to change **from**. The form previously said only "your current role details are taken from
your employee record" without showing them.

## Acceptance criteria

### employee-organisation-mapping.AC15 — Imported employees have a portal identity — v1.1

**Given** an employee import workbook
**When** the import succeeds
**Then** every imported employee shall have a Portal User Identifier, supplied or derived from the
corporate email
**And** shall therefore be offered on the sign-in screen and able to sign in.

**Given** a workbook in which two rows resolve to the same identifier, or one already held by
another employee
**Then** the import shall be rejected with the affected row and field identified.

### employee-organisation-mapping.AC16 — The directory is searched and bounded on the server — v1.1

**Given** a viewer entitled to see more employees than one page holds
**When** they list employees, with or without a search term
**Then** the system shall return at most the requested page size, capped at 50
**And** shall report how many employees the viewer may see under that filter
**And** the filter, the bound and the visibility predicate shall be applied in one database query
**And** an employee the viewer may not see shall never be read, searched or counted.

### employee-organisation-mapping.AC17 — Current details on the transfer form — v1.1

**Given** an employee opening the Internal Transfer Request form
**When** the form loads
**Then** the employee shall see their own Employee ID, name, employment status, current Location,
current Department, current Role / Designation, Reporting Manager and Assigned HR / HRVP
**And** an unassigned relationship shall be stated rather than rendered blank.

### employee-organisation-mapping.AC18 — Every selection control is searchable — v1.1

**Given** any organisational selection control in the journey — the sign-in portal user, the
employee lookup, and the proposed department, location and role on the transfer form
**When** the user types into it
**Then** the control shall filter to matching entries
**And** a control whose list grows with the organisation shall filter on the server; a control over
bounded reference data may filter in the browser.

## Spec-derived unit test cases

| Test ID | Maps to AC | Level | Scenario | Expected |
|---|---|---|---|---|
| `employee-organisation-mapping.UT27` | AC15 | Unit | `Portal User ID` supplied, or blank | Supplied value used; blank derives from the corporate email, trimmed and lower-cased |
| `employee-organisation-mapping.UT28` | AC15 | Validation | Identifier contains whitespace, or exceeds 150 characters | `INVALID_PORTAL_USER_ID` |
| `employee-organisation-mapping.UT29` | AC15 | Validation | Two rows resolve to one identifier, or it is already held | `DUPLICATE_PORTAL_USER_ID` / `PORTAL_USER_ID_ALREADY_EXISTS` |
| `employee-organisation-mapping.UT30` | AC15 | Persistence | Import succeeds | `portal_user_id` written on every employee row, so each can sign in |
| `employee-organisation-mapping.UT35` | AC16 | Service | Padded term, default bound | Trimmed; default page size applied |
| `employee-organisation-mapping.UT36` | AC16 | Service | `limit` of 10,000 | Capped at 50 |
| `employee-organisation-mapping.UT37` | AC16 | Service | More employees visible than the page holds | `total` reported and `truncated` is true |
| `employee-organisation-mapping.UT38` | AC16 | Repository | The query is inspected | Visibility predicate, filter and `LIMIT` in one statement; term passed as a parameter; the count uses the same predicates |
| `employee-organisation-mapping.UT39` | AC16 | Repository | An organisation-level authority lists employees | Scoped by the same query and the same bound, with no unbounded branch |
| `employee-organisation-mapping.UT23` | AC17 | Frontend | The transfer form loads | Employee ID, name, status, location, department, role, manager and HR / HRVP are displayed |
| `employee-organisation-mapping.UT22` | AC18 | Frontend | The user types into a form dropdown | The list filters to matching entries |
| `employee-organisation-mapping.UT24` | AC18 | Frontend | The effective-date control is opened | A calendar is presented |

## Gate 1 decisions — v1.1

12. **`Portal User ID` is optional, and blank derives from the corporate email.** Requiring it would
    reject every workbook written against the previous template for no business reason, and the email
    is already a required, unique, per-employee identifier. Whether the organisation wishes to own
    that identifier explicitly is recorded as open decision OD-007.
13. **The identifier is bounded to 150 characters with no whitespace.** It is carried in a sign-in
    payload and matched in a session lookup; the bound matches the database column width.
14. **Uniqueness is enforced within the workbook and against the portal.** A collision would let two
    employees resolve to one portal identity, and the sign-in subject lookup would then be ambiguous.
15. **The sign-in search matches only the display name and the portal user identifier.** That
    endpoint is reachable before sign-in, so searching by a value it never returns — an employee
    code, an email — would let an unauthenticated caller confirm that value exists. See
    `portal-authentication.AC17`.
16. **The employee directory search additionally matches employee ID, department, location and
    role.** That endpoint requires a session and is already scoped to employees the viewer may see,
    so matching values it returns discloses nothing further.
17. **Page sizes are capped server-side at 50, and an excessive `limit` is a `400`.** Silently
    clamping would leave a caller believing they had received everything.
18. **Bounded reference data — departments, locations, job positions — filters in the browser.** The
    lists are a dozen entries and do not grow with the organisation, so a round trip per keystroke
    would cost more than it saves. Controls whose lists do grow — portal users, employees — filter on
    the server.
19. **The date control pairs a typed field with the calendar.** A calendar alone cannot reasonably
    reach a date years away, and the field is what makes the control usable by keyboard without
    opening a popover.

## Implementation note — demo fixtures and the sample dataset

The local demo organisation (migrations 007 and 012) and the 500-record sample workbook describe
**two different organisations**, and each claims an HR and an HRVP for the departments it occupies.
Loading both into one database makes the import fail with `HR_ASSIGNMENT_CONFLICT`, which is AC8
working correctly: two contradictory statements about one department's HR.

Two consequences were acted on:

1. Migration 012 was narrowed to the departments and locations its own employees occupy. It
   previously claimed a department-wide HRVP for all twelve departments, including departments
   holding no demo employee — a fixture must not assert authority over a department it has no
   employee in.
2. The stack accepts `SKIP_DEMO_ORGANISATION=true`, which skips migrations 007 and 012 and leaves an
   empty organisation for the sample workbook to be imported into. Migration 009 still runs, so a
   Super Administrator exists to perform the import (BRD AS-015).

---

# Revision v1.2 — The Opened Record Is Brought Into View (Draft)

**Status:** Draft v1.2 — **implemented ahead of Gate 1**, retro-documented on 2026-12-06. It needs a named
peer reviewer who is not the author before it can be *Approved* (blueprint §12). Nothing in v1.1 changes.

**Why it exists.** Commit `293c562` changed Employee Details so that opening an employee scrolls the record
into view and moves focus to it. The record renders below a list that can be a screenful tall, so without
this the user clicks and appears to see nothing happen. It is user-observable and keyboard- and
screen-reader-relevant, so it needs an acceptance criterion.

## employee-organisation-mapping.AC19 — The opened record is brought into view — v1.2

**Given** a viewer has the Employee Details list open
**When** they open an employee record
**Then** the record shall be scrolled into view
**And** keyboard focus shall move to the record, so a keyboard or screen-reader user lands on it
**And** where the user has requested reduced motion, the scroll shall not be animated.

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `employee-organisation-mapping.UT40` | AC19 | Viewer opens an employee record from the list | The record is scrolled into view and holds focus |
| `employee-organisation-mapping.UT41` | AC19 | The user prefers reduced motion | The scroll is not animated |

**Test coverage today:** **neither test exists.** `EmployeeDetailsPage.test.tsx` does not assert scrolling or
focus. This is behaviour that shipped without a RED test, contrary to the constitution's test-first rule
(§4); it is recorded here as a gap to close, not as a pass.
