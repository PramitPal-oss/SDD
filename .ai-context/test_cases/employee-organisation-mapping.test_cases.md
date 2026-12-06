# Test Cases: Employee Organisation Mapping

## Test Case Set ID

`employee-organisation-mapping`

## Derived From

- `.ai-context/specs/employee-organisation-mapping.spec.md`
- `.ai-context/plans/employee-organisation-mapping.plan.md`
- `.ai-context/tasks/employee-organisation-mapping.tasks.md`

## Test-First Rules

- Behaviour-bearing tests are written before implementation, confirmed **RED**, then **GREEN**.
- The Assigned HR / HRVP must never be asserted as a column on an employee row. A test that reads it
  from `employees` is testing the wrong design.
- Template and sample-dataset tests use the **production** parser and validator, never a restatement
  of the rules. A rule change must break them if either artefact falls behind.
- Import validation tests assert the **row and field** of each error, not only that an error
  occurred.
- No test may assert on an internal employee UUID; `employee_code` is the public identifier.
- Frontend tests assert user-observable behaviour, and never that the interface enforces
  authorisation.

---

# 1. Spec-Derived Test Cases

| Test ID | Level | Maps to AC | API | Primary tasks | Scenario | Expected |
|---|---|---|---|---|---|---|
| `employee-organisation-mapping.UT01` | Parser | AC6 | — | T05 | Workbook carries the organisational columns | Manager, Assigned HR, Assigned HRVP and Portal Roles reach the domain; blank HRVP becomes `null` |
| `employee-organisation-mapping.UT02` | Validation | AC7 | API01 (import) | T06 | `Assigned HR Employee ID` blank | `REQUIRED_FIELD` with row and field |
| `employee-organisation-mapping.UT03` | Validation + DB | AC4, AC7 | API01 (import) | T03, T06 | Row grants `HR` with no Manager Employee ID | `HR_USER_REQUIRES_MANAGER`; the deferred trigger refuses the same state at `COMMIT` |
| `employee-organisation-mapping.UT04` | Validation | AC7 | API01 (import) | T07 | Assigned HR unresolvable, or holds no HR role | `UNKNOWN_HR` / `HR_ROLE_REQUIRED` |
| `employee-organisation-mapping.UT05` | Validation + DB | AC3, AC8 | API01 (import) | T01, T07 | Two rows of one department and location name different HR users | `CONFLICTING_HR_ASSIGNMENT`; a second mapping for the scope is refused by the unique index |
| `employee-organisation-mapping.UT06` | Validation | AC8 | API01 (import) | T07 | Reporting lines in the workbook form a cycle | `CIRCULAR_MANAGEMENT` |
| `employee-organisation-mapping.UT07` | Persistence | AC9 | API01 (import) | T08 | Row declares `EMPLOYEE;MANAGER` | Both roles granted |
| `employee-organisation-mapping.UT08` | Persistence | AC2, AC5 | API01 (import) | T08 | Two employees share a department and location | One HR mapping write for the scope; the employee `INSERT` names no HR column |
| `employee-organisation-mapping.UT09` | Service | AC7 | API01 (import) | T07 | Assigned HR unresolvable | `422`; `persistImport` never called |
| `employee-organisation-mapping.UT10` | Integration | AC13 | API02 (template) | T09 | Generated template parsed and validated by the real import | No validation errors |
| `employee-organisation-mapping.UT11` | API | AC1, AC11 | API01 | T02, T10 | Signed-in employee requests their own mapping | Complete mapping with `accessBasis: SELF` |
| `employee-organisation-mapping.UT12` | Frontend | AC11 | API01 | T11 | Employee Details opens for the signed-in employee | Location, department, role, manager, HR and HRVP all displayed |
| `employee-organisation-mapping.UT13` | Frontend | AC11 | API02 | T11 | Viewer responsible for nobody | Told so plainly; no colleague record shown |
| `employee-organisation-mapping.UT14` | Frontend | AC11 | API02 | T11 | Viewer responsible for an employee | That employee listed with the relationship that entitles them |
| `employee-organisation-mapping.UT15` | Frontend | AC12 | API03 | T11 | API refuses a record the screen offered | Controlled message; no part of the record rendered |
| `employee-organisation-mapping.UT16` | Integration | AC14 | — | T12 | The committed 500-record sample workbook | Exactly 500 rows; passes the import's own validation; every reference resolves internally |

---

# 2. Mapping Model Coverage

## TC-MAP-01 — An employee's mapping is complete

- **Maps to:** AC1
- **Given** an employee record
- **Then** Location, Department, Role / Designation and Assigned HR all resolve
- **And** the Reporting Manager resolves, or is absent only for a top-of-organisation employee
- **And** the Assigned HRVP resolves where the department has one.

## TC-MAP-02 — Location-specific HR wins over the department default

- **Maps to:** AC2
- **Given** a department with a department-wide HR mapping **and** a Kolkata-specific HR mapping
- **When** an employee in Kolkata has their mapping resolved
- **Then** the Kolkata HR is returned
- **And** an employee of the same department in a location with no override resolves the
  department-wide HR.

## TC-MAP-03 — The Assigned HR is not stored on the employee

- **Maps to:** AC2
- **Then** no column of `employees` holds an HR reference
- **And** re-mapping a department's HR changes exactly one row and moves every affected employee.

## TC-MAP-04 — A department scope has one HR

- **Maps to:** AC3
- **When** a second HR is mapped to a department and location that already has one
- **Then** the database refuses it
- **And** the same holds for a second department-wide HR, and for a second HRVP per department.

## TC-MAP-05 — An unmapped department resolves no HR

- **Maps to:** AC5
- **Given** a department with no HR mapping
- **Then** an employee of that department resolves `null` for Assigned HR
- **And** a transfer submission by that employee is refused with `409 APPROVER_UNAVAILABLE`
  (`employee-transfer-request.UT18`), rather than accepted and stalled.

## TC-MAP-06 — HR users are mapped into the organisation

- **Maps to:** AC4
- **When** a transaction grants `HR` or `HRVP` to an employee with no reporting manager
- **Then** the transaction fails at `COMMIT`
- **And** a transaction that grants the role and sets the manager in either order succeeds, because
  the constraint is deferred.

## TC-MAP-07 — Every demo department has an HR

- **Maps to:** AC5
- **Given** migrations 001–012 applied
- **Then** the verification query in `data-model.md` §13 returns no rows for HR coverage
- **And** no row for HR users lacking a reporting manager.

---

# 3. Import Coverage

## TC-IMP-01 — Thirteen mandatory columns

- **Maps to:** AC6
- **When** a workbook omits any of the thirteen columns
- **Then** the import is rejected and the missing column is named
- **And** the parser, the validator and the downloadable template all derive their column list from
  the one canonical definition.

## TC-IMP-02 — Portal role allow-list

- **Maps to:** AC7, AC9
- `EMPLOYEE`, `MANAGER`, `HR`, `HRVP`, `CRO` are accepted; `SUPER_ADMIN` is rejected with
  `ROLE_NOT_IMPORTABLE`
- **And** a blank cell grants `EMPLOYEE`, preserving the R1 behaviour
- **And** a role not configured in the portal is rejected with `UNKNOWN_ROLE`.

## TC-IMP-03 — HR reference resolution order-independent

- **Maps to:** AC7
- **Given** an employee row whose Assigned HR appears **later** in the same workbook
- **Then** the reference resolves and no error is raised
- **And** the same holds for a manager reference.

## TC-IMP-04 — HRVP reference must hold the HRVP role

- **Maps to:** AC7
- An Assigned HRVP holding only `HR` is rejected with `HRVP_ROLE_REQUIRED`
- **And** an Assigned HR holding `HRVP` is accepted, because an HRVP is an HR user.

## TC-IMP-05 — Assignment consistency within the workbook

- **Maps to:** AC8
- Two rows of one department **and** location naming different HR users → `CONFLICTING_HR_ASSIGNMENT`
- Two rows of one department naming different HRVP users → `CONFLICTING_HRVP_ASSIGNMENT`
- **And** a different HR for the same department in **another** location is accepted.

## TC-IMP-06 — Assignment consistency against stored mappings

- **Maps to:** AC8
- A row naming an HR different from the mapping already stored for that department and location →
  `HR_ASSIGNMENT_CONFLICT`; nothing persisted; the stored mapping unchanged.

## TC-IMP-07 — Reporting cycles

- **Maps to:** AC8
- A manages B and B manages A → `CIRCULAR_MANAGEMENT`
- **And** a chain that terminates at an employee already in PostgreSQL is accepted, because that
  employee's own chain was validated when they were imported.

## TC-IMP-08 — Atomicity across the whole organisation

- **Maps to:** AC7, AC9, and `employee-data-import.AC7`
- **When** any write fails — employee, manager link, role grant or HR mapping
- **Then** the whole upload rolls back, the client is released, and no `COMMIT` is issued.

## TC-IMP-09 — HR mapping written once per scope

- **Maps to:** AC2, AC5
- **Given** several employees sharing a department and location
- **Then** exactly one HR mapping write occurs for that scope, and one HRVP write per department
- **And** re-running the same import writes nothing new and discards no real change, because a
  contradicting mapping was already rejected.

## TC-IMP-10 — Template round-trip

- **Maps to:** AC13
- The generated template's example rows pass `validateEmployeeRows` and `validateReferences` with no
  errors
- **And** contain no formula, macro or live employee data
- **And** the `Column Rules` sheet documents the conditional and organisational columns.

---

# 4. Sample Dataset Coverage

## TC-DATA-01 — Exactly 500 records

- **Maps to:** AC14
- The committed workbook parses to exactly 500 employee rows.

## TC-DATA-02 — Passes the portal's own validation

- **Maps to:** AC14
- `validateEmployeeRows` and `validateReferences` both return no errors against reference data as
  migrations 002 and 011 seed it.

## TC-DATA-03 — Breadth

- **Maps to:** AC14
- At least 10 departments, 7 locations and 10 job positions
- **And** at least 10 employees holding `MANAGER`, 5 holding `HR`, 1 holding `HRVP` and 1 holding
  `CRO`.

## TC-DATA-04 — Internal referential consistency

- **Maps to:** AC14
- Every referenced manager, Assigned HR and Assigned HRVP exists within the dataset
- **And** every referenced HR user holds an HR or HRVP role **and** has a reporting manager of their
  own
- **And** exactly one employee has no reporting manager, and that employee holds `CRO`.

## TC-DATA-05 — Unique identities

- **Maps to:** AC14
- Employee codes and corporate emails are each unique across all 500 rows.

## TC-DATA-06 — The generator cannot publish an invalid file

- **Maps to:** AC14
- The generator reads its own output back with the production parser and runs the production
  validator over it, and exits non-zero on a single error
- **And** it fails if the record count is not exactly 500.

---

# 5. Employee Details Coverage

## TC-UI-01 — The worked example renders in full

- **Maps to:** AC11
- **Given** Pramit Pal — R&D, Kolkata, Software Engineer, manager Aditya Saha, HR Ankita Dutta,
  HRVP Sanjana Ghosh
- **Then** every one of those values is visible on his own record, each labelled.

## TC-UI-02 — An unassigned relationship is visible as unassigned

- **Maps to:** AC11
- A missing manager or HRVP renders as "Not assigned", not as a blank field, so a gap in master data
  looks like a gap rather than a rendering fault.

## TC-UI-03 — Responsibility list states the reason

- **Maps to:** AC11
- Each listed employee carries the relationship that entitles the viewer: reporting manager,
  assigned HR, department HRVP or organisation-level authority.

## TC-UI-04 — A viewer responsible for nobody is told so

- **Maps to:** AC11
- The list is empty and the screen says so, rather than showing an empty region.

## TC-UI-05 — The screen is not the control

- **Maps to:** AC12
- **When** the API refuses a record the list offered — for example after a re-mapping
- **Then** a controlled message is shown, no part of the record is rendered, and the screen does not
  retry or fall back to a wider request.

## TC-UI-06 — Controlled failure messages

- **Maps to:** AC12
- A load failure reports a controlled message
- **And** no database error text, table name or connection detail appears in the document.

---

# 6. API Coverage

## TC-API-01 — Authentication required on every endpoint

- **Maps to:** AC11, AC12
- API01, API02 and API03 each return `401` without a session.

## TC-API-02 — API01 returns the complete mapping

- **Maps to:** AC1
- Employee ID, name, email, employment status, location, department, role, reporting manager,
  assigned HR, assigned HRVP and `accessBasis`.

## TC-API-03 — API01 with no employee record

- **Maps to:** AC1
- A portal identity mapping to no employee record receives `404`.

## TC-API-04 — API03 authorisation

- **Maps to:** AC12
- Covered in full by `employee-data-access-control.test_cases.md`. This set asserts only that API03
  refuses an unrelated caller and returns the basis for an authorised one.

## TC-API-05 — The internal identifier never leaves the server

- **Maps to:** AC12
- No response of API01, API02 or API03 contains a UUID.

## TC-API-06 — Safe failure

- **Maps to:** AC12
- A repository failure produces `500` with no SQL, table name or employee data in the body.

---

# 7. Security and Privacy Coverage

| ID | Scenario | Expected |
|---|---|---|
| TC-SEC-01 | Organisation-level authority attempts employee import | `403`; read access unaffected |
| TC-SEC-02 | Organisation-level authority attempts orchestration | `403` |
| TC-SEC-03 | Import workbook grants `SUPER_ADMIN` | Rejected; the set of users who may import is unchanged |
| TC-SEC-04 | Import audit events inspected after a failure | Technical user id, counts, duration and a failure classification only; no employee name, email or organisational value |
| TC-SEC-05 | Validation messages inspected | Only what is needed to correct the workbook; no stored employee data |
| TC-SEC-06 | Refusal body on API03 inspected | No name, email, location, department or HR value |
| TC-SEC-07 | Every SQL statement in the feature reviewed | Parameterised; the only interpolated identifier is a table name from a fixed tuple |

---

# 8. Traceability

| AC | Spec tests | Additional coverage |
|---|---|---|
| AC1 | UT11 | TC-MAP-01, TC-API-02 |
| AC2 | UT08 | TC-MAP-02, TC-MAP-03, TC-IMP-09 |
| AC3 | UT05 | TC-MAP-04 |
| AC4 | UT03 | TC-MAP-06 |
| AC5 | UT08 | TC-MAP-05, TC-MAP-07, TC-IMP-09 |
| AC6 | UT01 | TC-IMP-01 |
| AC7 | UT02, UT04, UT09 | TC-IMP-02, TC-IMP-03, TC-IMP-04, TC-IMP-08 |
| AC8 | UT05, UT06 | TC-IMP-05, TC-IMP-06, TC-IMP-07 |
| AC9 | UT07 | TC-IMP-02, TC-IMP-08 |
| AC10 | `employee-data-access-control.UT17` | TC-SEC-01, TC-SEC-02 |
| AC11 | UT11–UT14 | TC-UI-01 to TC-UI-04, TC-API-01, TC-API-02 |
| AC12 | UT15 | TC-UI-05, TC-UI-06, TC-API-04 to TC-API-06 |
| AC13 | UT10 | TC-IMP-10 |
| AC14 | UT16 | TC-DATA-01 to TC-DATA-06 |

## Gate 2 Evidence

Record for each executed case: build/commit, the AC IDs covered, RED/GREEN evidence, result, defect
references, and reviewer outcome.

For TC-DATA-*, additionally record the generator's reported counts — employees, departments,
locations, job positions, HR scopes, and holders of each role — and that it reported zero validation
errors.

---

# Revision R2a — Portal Identity and Server-Side Search (2026-09-18)

## Why these cases exist

Every defect below was found by importing the 500-record workbook into a live database and then
using the portal as an imported employee. None were visible to the unit suite, because a unit
fixture supplies an empty employee table and an empty set of stored HR assignments — so "the import
writes no portal identity" and "the demo fixtures already claim this department" were both
unobservable.

The cases are therefore written to be observable **without** a live database wherever possible: by
asserting the SQL a repository issues, and the parameters it binds.

## Portal identity

### TC-ID-01 — An imported employee can sign in

- **Maps to:** AC15
- **Then** the employee `INSERT` names `portal_user_id`, and the value is non-null for every row
- **Rationale:** the sign-in query offers only employees holding an identifier, so a null here means
  an employee nobody can act as. This is the assertion that would have caught the original defect.

### TC-ID-02 — Supplied and derived identifiers

- **Maps to:** AC15
- A supplied value is used as given, trimmed
- A blank cell derives the corporate email, lower-cased
- **And** the derived value inherits the email''s uniqueness, so no extra rule is needed to keep it
  unique

### TC-ID-03 — Shape

- **Maps to:** AC15
- Whitespace anywhere, or more than 150 characters → `INVALID_PORTAL_USER_ID`
- 150 characters exactly → accepted

### TC-ID-04 — Uniqueness within the workbook

- **Maps to:** AC15
- Two rows resolving to the same identifier, differing only by case → `DUPLICATE_PORTAL_USER_ID`
- Two rows whose emails differ only by case → both `DUPLICATE_EMAIL` **and**
  `DUPLICATE_PORTAL_USER_ID`, because the derived identifiers also collide

### TC-ID-05 — Uniqueness against the portal

- **Maps to:** AC15
- An identifier already held by another employee → `PORTAL_USER_ID_ALREADY_EXISTS`; nothing persisted

## Server-side search

### TC-SEARCH-01 — Terms are trimmed and bounds applied

- **Maps to:** AC16, `portal-authentication.AC16`
- A padded term is trimmed before it reaches the query
- The default page size is applied when none is asked for

### TC-SEARCH-02 — Page sizes are capped by the service

- **Maps to:** AC16, `portal-authentication.AC16`
- `limit` of 10,000 → capped at 50 at the service
- `limit` of 0 → at least 1
- `limit` of 10,000 **at the route** → `400`, not a silent clamp
- **Rationale:** clamping silently would leave a caller believing they had received everything

### TC-SEARCH-03 — The page and the count describe the same set

- **Maps to:** AC16
- Both queries contain the visibility predicate and the search predicate
- Both bind the same parameters, minus the limit
- **Rationale:** a "there are more" indicator built from a different predicate is a lie

### TC-SEARCH-04 — An unauthorised employee is never read

- **Maps to:** AC16, `employee-data-access-control.AC9`
- The list query carries the visibility predicate **and** the filter **and** the `LIMIT` in one
  statement
- An organisation-level authority is scoped by the same query, through a boolean parameter, with no
  unbounded branch

### TC-SEARCH-05 — The term is never concatenated into SQL

- **Maps to:** AC16
- The statement contains `ILIKE` and a placeholder, and does not contain the term itself

### TC-SEARCH-06 — The pre-sign-in endpoint discloses nothing new

- **Maps to:** `portal-authentication.AC17`
- The accounts query matches the display name and the portal user identifier
- **And** does not mention `employee_code`, `email` or `employment_status` anywhere
- **Rationale:** that endpoint is reachable without a session. Searching by a value it never returns
  would let an unauthenticated caller confirm the value exists. The first implementation did search
  `employee_code`; the existing projection test caught it.

## Interface

### TC-UI-07 — Current details on the transfer form

- **Maps to:** AC17
- The employee''s ID, name, current location, department, role, reporting manager and assigned HR /
  HRVP are all visible before any selection is made
- An unassigned relationship reads "Not assigned"

### TC-UI-08 — Every form dropdown filters

- **Maps to:** AC18
- Typing into the proposed department control narrows the list to matching entries and excludes
  non-matching ones

### TC-UI-09 — The effective date offers a calendar and a field

- **Maps to:** AC18
- Opening the date control presents a calendar grid
- A date far from today can be typed, without navigating months
- **Rationale:** a calendar-only control cannot reasonably reach a date years away, which is also
  what made it untestable

### TC-UI-10 — The sign-in control searches the server

- **Maps to:** AC16
- Typing issues a search rather than filtering a downloaded list
- When more accounts match than the page holds, the control says so

## Regression coverage that must stay green

- The import remains atomic: any failure, including a portal-identity collision, imports nothing.
- The accounts projection is unchanged: name, identifier and roles, and nothing else.
- Employee-data access decisions are unchanged; search narrows a scoped set, it never widens it.
- The date value remains an ISO `yyyy-MM-dd` string in both directions.

---

## Revision v1.2 — the opened record is brought into view (spec Draft v1.2, pending Gate 1)

Derived from `employee-organisation-mapping.spec.md` AC19.

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| employee-organisation-mapping.UT40 | Frontend | AC19 | Viewer opens an employee record from the list | The record is scrolled into view and holds keyboard focus | **Not written** |
| employee-organisation-mapping.UT41 | Frontend | AC19 | The user prefers reduced motion | The scroll is not animated (`behavior: 'auto'`) | **Not written** |

Manual check until the tests exist: sign in as a user responsible for many employees, open one from the
bottom of the list, and confirm the record is on screen and Tab continues from inside it.
