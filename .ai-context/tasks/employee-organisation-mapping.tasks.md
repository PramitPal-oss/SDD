# Tasks: Employee Organisation Mapping

## Task File ID

`employee-organisation-mapping`

## Status

Implemented — T01–T17 complete (T01–T12 RED/GREEN evidence captured 2026-09-18; T13–T17 are the v1.1 tasks). T18 is implemented ahead of Gate 1 and retro-documented (spec v1.2 Draft).

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **employee-organisation-mapping.T01 — Roles, permissions and the department HR mapping** — Acceptance: employee-organisation-mapping.AC3, employee-organisation-mapping.AC10
- [x] **employee-organisation-mapping.T02 — Assigned HR resolution and the mapping view** — Acceptance: employee-organisation-mapping.AC1, employee-organisation-mapping.AC2
- [x] **employee-organisation-mapping.T03 — HR users are mapped into the organisation** — Acceptance: employee-organisation-mapping.AC4
- [x] **employee-organisation-mapping.T04 — Reference data and demo organisation** — Acceptance: employee-organisation-mapping.AC1, employee-organisation-mapping.AC5
- [x] **employee-organisation-mapping.T05 — Canonical columns and parser** — Acceptance: employee-organisation-mapping.AC6
- [x] **employee-organisation-mapping.T06 — Row-level organisational validation** — Acceptance: employee-organisation-mapping.AC7, employee-organisation-mapping.AC4
- [x] **employee-organisation-mapping.T07 — Reference resolution and relationship validation** — Acceptance: employee-organisation-mapping.AC7, employee-organisation-mapping.AC8
- [x] **employee-organisation-mapping.T08 — Persistence of roles and the HR mapping** — Acceptance: employee-organisation-mapping.AC2, employee-organisation-mapping.AC5, employee-organisation-mapping.AC9
- [x] **employee-organisation-mapping.T09 — Standard template** — Acceptance: employee-organisation-mapping.AC13
- [x] **employee-organisation-mapping.T10 — Employee mapping API** — Acceptance: employee-organisation-mapping.AC1, employee-organisation-mapping.AC11, employee-organisation-mapping.AC12
- [x] **employee-organisation-mapping.T11 — Employee Details screen** — Acceptance: employee-organisation-mapping.AC11, employee-organisation-mapping.AC12
- [x] **employee-organisation-mapping.T12 — 500-record sample dataset** — Acceptance: employee-organisation-mapping.AC14
- [x] **employee-organisation-mapping.T13 — Portal identity for imported employees** — Acceptance: employee-organisation-mapping.AC15, employee-organisation-mapping.AC17
- [x] **employee-organisation-mapping.T14 — Server-side employee directory search** — Acceptance: employee-organisation-mapping.AC16
- [x] **employee-organisation-mapping.T15 — Searchable controls and the date picker** — Acceptance: employee-organisation-mapping.AC18
- [x] **employee-organisation-mapping.T16 — Current details on the transfer form** — Acceptance: employee-organisation-mapping.AC17
- [x] **employee-organisation-mapping.T17 — Demo fixture scoping and the import path** — Acceptance: employee-organisation-mapping.AC5, employee-organisation-mapping.AC8
- [ ] **employee-organisation-mapping.T18 — Scroll the opened record into view** — Acceptance: employee-organisation-mapping.AC19 — *implemented ahead of Gate 1; `UT40`/`UT41` not yet written*

---

## Derived From

- `.ai-context/specs/employee-organisation-mapping.spec.md`
- `.ai-context/plans/employee-organisation-mapping.plan.md`

## Task Execution Rules

- Execute one task at a time.
- Each implementation task traces to one or more acceptance criteria.
- Tests are written first and confirmed **RED** before implementation, then **GREEN** after.
- The Assigned HR / HRVP must **never** be written onto an employee row. It is a department and
  location mapping (ADR-0003 D1).
- The canonical column definition is the single source for parser, validator and template. Do not
  restate headers anywhere else.
- Do not invent organisational rules. Anything not in the spec is either an existing rule or an open
  decision (BRD §17.4).
- Backend authorisation is mandatory; offering a screen is never an authorisation decision.

---

# Phase 1 — Schema and Mapping

## employee-organisation-mapping.T01 — Roles, permissions and the department HR mapping

**Objective**

Introduce the `HRVP` and `CRO` roles with their permissions, and the table that holds the
department → HR / HRVP mapping.

**Scope**

- `roles`: `HRVP` (HR Vice President), `CRO` (Chief Resourcing Officer).
- `role_permissions`: `HRVP` → `transfer.approve.hr`, `employee.read.department`;
  `CRO` → `transfer.approve.cro`, `employee.read.organisation`; plus the descriptive read
  permissions for `EMPLOYEE`, `MANAGER` and `HR`.
- `department_hr_assignments (id, department_id, location_id?, assignment_type, hr_employee_id,
  created_at, updated_at)` with `assignment_type IN ('HR','HRVP')`.
- `department_hr_scoped_unique` — unique `(department_id, location_id, assignment_type)` where
  `location_id IS NOT NULL`.
- `department_hr_default_unique` — unique `(department_id, assignment_type)` where
  `location_id IS NULL`.
- `department_hr_employee_idx`, `department_hr_department_idx`.

`CRO` receives **no** write permission, and neither `employee.import` nor `transfer.orchestrate`.

**Acceptance Mapping** — AC3, AC10
**Spec Test Mapping** — UT05, `employee-data-access-control.UT17`

**Done when** a second HR mapped to the same department and location is rejected by the database, and
a `CRO`-only session is refused by employee import and orchestration.

---

## employee-organisation-mapping.T02 — Assigned HR resolution and the mapping view

**Objective**

Give the application one place to read an employee's organisational mapping from.

**Scope**

- `resolve_org_hr(department_id, location_id, assignment_type)`, `STABLE`, preferring the
  location-specific row over the department-wide row.
- `employee_org_assignments` view: the employee, the codes and names of their department, location
  and job position, their manager, and the resolved Assigned HR and HRVP.

**Acceptance Mapping** — AC1, AC2
**Spec Test Mapping** — UT11

**Done when** an employee of a department that has both a department-wide and a location-specific HR
mapping resolves the location-specific one, and an employee of a location without an override
resolves the department-wide one.

---

## employee-organisation-mapping.T03 — HR users are mapped into the organisation

**Objective**

Make "an HR or HRVP user has a reporting manager" a database guarantee.

**Scope**

- `enforce_hr_user_org_mapping()` checking only the employee the triggering row touched.
- `CREATE CONSTRAINT TRIGGER … DEFERRABLE INITIALLY DEFERRED` on `employee_roles`
  (insert/update) and on `employees` (update of `manager_employee_id`).

Deferred is required: the import legitimately inserts an employee, links their manager and grants
their roles as separate statements inside one transaction.

**Acceptance Mapping** — AC4
**Spec Test Mapping** — UT03

**Done when** a transaction granting `HR` to an employee with no manager fails at `COMMIT`, and the
import's own transaction — which sets the manager before committing — succeeds.

---

## employee-organisation-mapping.T04 — Reference data and demo organisation

**Objective**

Provide the reference data the revised mapping needs, and a demo organisation that exercises every
approval route on one machine.

**Scope**

- Additional departments (`RND`, `CS`, `PROD`, `QA`), locations (`NOIDA`, `AHM`) and job positions
  (`SENIOR_MANAGER`, `HR_BUSINESS_PARTNER`, `HR_VICE_PRESIDENT`, `CHIEF_RESOURCING_OFFICER`,
  `QA_ENGINEER`, `PRODUCT_MANAGER`, `SUPPORT_ENGINEER`, `LEAD_ENGINEER`, `ACCOUNTANT`,
  `LEGAL_COUNSEL`).
- Demo fixtures: an organisation-level authority, an HR Vice President, two HR business partners in
  different locations of one department, a manager and an employee; the department HR and HRVP
  mappings; and the reporting lines migrations 007 and 009 left null.

The fixture migration runs inside an explicit transaction, because T03's trigger is evaluated at
commit.

**Acceptance Mapping** — AC1, AC5
**Spec Test Mapping** — verified by execution against live PostgreSQL

**Done when** every department holding a demo employee resolves an HR, and every HR or HRVP demo
user has a reporting manager.

---

# Phase 2 — Import

## employee-organisation-mapping.T05 — Canonical columns and parser

**Objective**

Carry the organisational mapping into the domain.

**Scope**

- Append `Assigned HR Employee ID`, `Assigned HRVP Employee ID`, `Portal Roles` and `Portal User ID` to the canonical
  header definition and the field mapping.
- `ParsedEmployeeRow` gains the three fields; a blank HRVP cell becomes `null`.
- `IMPORTABLE_ROLES`, `HR_ROLES` and `parsePortalRoles` (splits on `;` or `,`, upper-cases,
  de-duplicates, empty → `['EMPLOYEE']`).

**Acceptance Mapping** — AC6
**Spec Test Mapping** — UT01

**Done when** the three columns reach the domain, a blank HRVP is `null`, and a workbook missing any
of the thirteen columns is rejected with the missing column identified.

---

## employee-organisation-mapping.T06 — Row-level organisational validation

**Objective**

Reject a row that cannot describe a mapped employee, without touching the database.

**Scope**

- `Assigned HR Employee ID` required.
- Every declared portal role is in `IMPORTABLE_ROLES` → `ROLE_NOT_IMPORTABLE`.
- A row granting `HR` or `HRVP` supplies a Manager Employee ID →
  `HR_USER_REQUIRES_MANAGER`.

**Acceptance Mapping** — AC7, AC4
**Spec Test Mapping** — UT02, UT03

**Done when** a blank Assigned HR, a `SUPER_ADMIN` grant and an HR row without a manager are each
reported with their row and field, and a valid row produces no errors.

---

## employee-organisation-mapping.T07 — Reference resolution and relationship validation

**Objective**

Reject a workbook that describes an inconsistent organisation.

**Scope**

Resolution widened to every referenced employee **with their roles**, the HR mappings already
stored, and the ids of every importable role — still one batch of queries.

Validation added:

| Code | Rule |
|---|---|
| `UNKNOWN_HR` / `HR_ROLE_REQUIRED` | The Assigned HR resolves and holds `HR` or `HRVP` |
| `UNKNOWN_HRVP` / `HRVP_ROLE_REQUIRED` | The Assigned HRVP resolves and holds `HRVP` |
| `CONFLICTING_HR_ASSIGNMENT` | Rows of one department **and** location name one HR |
| `CONFLICTING_HRVP_ASSIGNMENT` | Rows of one department name one HRVP |
| `HR_ASSIGNMENT_CONFLICT` / `HRVP_ASSIGNMENT_CONFLICT` | No contradiction with a stored mapping |
| `CIRCULAR_MANAGEMENT` | The workbook's reporting lines contain no cycle |
| `UNKNOWN_ROLE` | Every declared role is configured in the portal |

An HR user declared elsewhere in the same workbook resolves, so row order does not matter.

**Acceptance Mapping** — AC7, AC8
**Spec Test Mapping** — UT04, UT05, UT06, UT09

**Done when** each rule is reported with its row and field, a relationally consistent workbook
produces no errors, and a different HR for the same department in **another** location is accepted.

---

## employee-organisation-mapping.T08 — Persistence of roles and the HR mapping

**Objective**

Persist the organisation the workbook describes, without duplicating the HR onto employee rows.

**Scope**

- Grant every declared portal role, not a single fixed `EMPLOYEE`.
- Upsert the HR mapping **once per distinct (department, location)** and the HRVP mapping once per
  department, into `department_hr_assignments`.
- Order inside the existing single transaction: employees, then manager links and role grants, then
  the mappings. `ON CONFLICT DO NOTHING` on the partial unique indexes.

**Acceptance Mapping** — AC2, AC5, AC9
**Spec Test Mapping** — UT07, UT08

**Done when** a row declaring `EMPLOYEE;MANAGER` receives both roles, two employees of one scope
produce exactly one HR mapping write, the employee `INSERT` contains no HR column, and any failure
rolls the whole import back.

---

## employee-organisation-mapping.T09 — Standard template

**Objective**

Make the workbook the portal hands out a workbook the portal accepts.

**Scope**

- Example rows forming a self-consistent organisation: an organisation-level authority, an HR Vice
  President, an HR business partner, a manager and an employee — fictional data only, no formulas,
  no macros.
- A `Column Rules` sheet documenting the conditional and organisational columns.
- Reference sheet extended with the new departments, locations and job positions.
- `autoFilter` derived from the header count rather than hard-coded.

**Acceptance Mapping** — AC13
**Spec Test Mapping** — UT10

**Done when** the generated template's example rows pass the **production** parser and validator with
no errors.

---

# Phase 3 — Employee Details

## employee-organisation-mapping.T10 — Employee mapping API

**Objective**

Expose the organisational mapping, authorised by relationship.

**Scope**

- `GET /api/v1/employees/me` — the signed-in employee's own mapping.
- `GET /api/v1/employees` — the employees the viewer is responsible for, predicate inlined in the
  query.
- `GET /api/v1/employees/:employeeCode` — one employee, refused unless a relationship exists.
  Registered last so it cannot shadow `/me`.
- Every response reports its `accessBasis`.
- The public identifier is `employee_code`; the internal UUID is never exposed.

The access decision itself is `employee-data-access-control.T03`.

**Acceptance Mapping** — AC1, AC11, AC12
**Spec Test Mapping** — UT11, and `employee-data-access-control.UT06`–`UT09`

**Done when** the complete mapping is returned for an authorised viewer with the correct basis, and
an inaccessible employee is indistinguishable from an unknown one.

---

## employee-organisation-mapping.T11 — Employee Details screen

**Objective**

Show the mapping, and the employees the viewer is responsible for.

**Scope**

- `EmployeeDetailsPage`: the viewer's own mapping, then the employees they are responsible for, each
  labelled with the relationship that entitles them, each openable.
- An unassigned relationship renders as "Not assigned".
- `HRVP` and `CRO` labels and role precedence; the `people` screen offered to every recognised
  portal role, placed last so each role still lands on its primary screen.
- A refusal from the API is reported, never worked around.

**Acceptance Mapping** — AC11, AC12
**Spec Test Mapping** — UT12, UT13, UT14, UT15

**Done when** the worked example renders every element of the mapping, a viewer responsible for
nobody is told so, and an API refusal produces a controlled message with no part of the record shown.

---

## employee-organisation-mapping.T12 — 500-record sample dataset

**Objective**

Publish a realistic, relationally consistent sample dataset, and keep it correct.

**Scope**

- `apps/api/scripts/generate-sample-employees.ts`, run by `npm run sample:employees -w apps/api`,
  writing `sample-data/employee-import-sample-500.xlsx`.
- Exactly 500 records: 2 organisation-level authorities, 2 HR Vice Presidents, 25 HR business
  partners (one per department and location scope), 12 department heads, 25 location managers, and
  the remainder individual contributors, across 12 departments, 9 locations and 18 job positions.
- HR users report to an HR Vice President rather than into the department's management line, so an
  HR approval is never a subordinate reviewing their own boss.
- The generator reads its own output back with the production parser and runs the production
  validator over it, failing on a single error.
- `src/sample-employees.test.ts` re-checks the committed artefact.

**Acceptance Mapping** — AC14
**Spec Test Mapping** — UT16

**Done when** the generator reports 500 records and zero validation errors, and the committed file
passes the same checks in the test suite.

---

# Traceability

| Task | Acceptance criteria | Tests |
|---|---|---|
| T01 | AC3, AC10 | UT05, `employee-data-access-control.UT17` |
| T02 | AC1, AC2 | UT11 |
| T03 | AC4 | UT03 |
| T04 | AC1, AC5 | live verification |
| T05 | AC6 | UT01 |
| T06 | AC4, AC7 | UT02, UT03 |
| T07 | AC7, AC8 | UT04, UT05, UT06, UT09 |
| T08 | AC2, AC5, AC9 | UT07, UT08 |
| T09 | AC13 | UT10 |
| T10 | AC1, AC11, AC12 | UT11 |
| T11 | AC11, AC12 | UT12–UT15 |
| T12 | AC14 | UT16 |

---

# Revision R2a — Portal Identity and Server-Side Search (2026-09-18)

Derived from `employee-organisation-mapping.spec.md` v1.1 and
`employee-organisation-mapping.plan.md` "Revision R2a".

## Additional Task Execution Rules

- A control whose option list grows with the organisation filters on the **server**. A control over
  bounded reference data may filter in the browser. Never download a growing list to filter it.
- A page size is capped by the service, not by the caller. An excessive `limit` is a `400`, never a
  silent clamp.
- A pre-sign-in endpoint may be searched only by values it already returns.
- Dates are formatted from the local date with `date-fns`, never `toISOString()`.

## employee-organisation-mapping.T13 — Portal identity for imported employees

**Objective**

Make an imported employee able to sign in.

**Scope**

- `Portal User ID` appended to the canonical column definition and carried by the parser.
- `resolvePortalUserId`: the supplied value, or the corporate email when the cell is blank.
- Row validation: shape (1–150 characters, no whitespace) and uniqueness within the workbook.
- Reference validation: not already held by another employee.
- Persistence: written to `employees.portal_user_id` in the existing single transaction.
- The sample generator supplies an explicit identifier for all 500 rows; the template leaves one
  example row blank so both paths are demonstrated.

**Acceptance Mapping** — AC15, and `employee-data-import.AC17`
**Spec Test Mapping** — UT27, UT28, UT29, UT30

**Done when** importing the 500-record workbook makes all 500 employees appear on the sign-in screen,
and a duplicate or already-held identifier rejects the whole upload.

## employee-organisation-mapping.T14 — Server-side employee directory search

**Objective**

Bound and search the directory without ever reading an employee the viewer may not see.

**Scope**

- `VISIBILITY_PREDICATE` and `SEARCH_PREDICATE` declared once and shared by the page query and the
  count query.
- `listVisibleFor(viewer, { search, limit })` and `countVisibleFor(viewer, search)`.
- Service trims the term, caps the page at `MAX_DIRECTORY_RESULTS`, and reports `total` and
  `truncated`.
- Route validates `q` and `limit` with Zod; an excessive `limit` is a `400`.

**Acceptance Mapping** — AC16
**Spec Test Mapping** — UT35, UT36, UT37, UT38, UT39

**Done when** an organisation-level authority receives a bounded page with an accurate total, and the
page and the count are provably built from the same predicates.

## employee-organisation-mapping.T15 — Searchable controls and the date picker

**Objective**

Make every organisational selection control searchable, and pick dates with the shadcn calendar.

**Scope**

- Vendor the shadcn `popover`, `command` and `calendar` primitives.
- Compose `Combobox` — local filtering by default, server-side when `onSearchChange` is supplied —
  and `DatePicker` — a text field beside a calendar popover.
- `useDebouncedValue` (250 ms) paces server-side search.
- Apply to: the sign-in portal user (server), the employee lookup (server), and the proposed
  department, location and role (local).
- Replace the native date input with `DatePicker`, with `minDate` set to today.
- Shared test helpers `chooseFromCombobox`, `searchCombobox` and `typeDate`.

**Acceptance Mapping** — AC18, and `employee-transfer-request.AC18`
**Spec Test Mapping** — UT22, UT24, and `portal-authentication.UT30`–`UT34`

**Done when** each control filters as the user types, the sign-in and directory controls query the
server, and the effective date can be both typed and picked.

## employee-organisation-mapping.T16 — Current details on the transfer form

**Objective**

Show the employee the assignment they are transferring from.

**Scope**

- `currentAssignment` on the options contract gains the employee''s name, ID, employment status and
  the names of their current location, department, role, reporting manager and assigned HR / HRVP,
  read in the query that already resolves the employee context.
- `CurrentDetailsPanel` renders them above the form; an unassigned relationship reads "Not assigned".

**Acceptance Mapping** — AC17, and `employee-transfer-request.AC17`
**Spec Test Mapping** — UT23, and `employee-transfer-request.UT23`

**Done when** the worked example''s current location, department, role, manager and HR are all
visible on the form before any selection is made.

## employee-organisation-mapping.T17 — Demo fixture scoping and the import path

**Objective**

Make the 500-record sample importable, without weakening the HR-assignment rule.

**Scope**

- Narrow migration 012 to the departments and locations its own employees occupy: location-scoped HR
  for six scopes, department-scoped HRVP for five departments.
- Add `SKIP_DEMO_ORGANISATION` to the compose migrate service, skipping migrations 007 and 012 while
  still applying 009 so a Super Administrator exists (BRD AS-015).
- Document both paths in the README.

**Acceptance Mapping** — AC5, AC8
**Done when** the sample workbook imports cleanly into a database brought up with
`SKIP_DEMO_ORGANISATION=true`, and still conflicts — correctly — when the demo organisation is
present.

# Traceability — R2a

| Task | Acceptance criteria | Tests |
|---|---|---|
| T13 | AC15, `employee-data-import.AC17` | UT27–UT30 |
| T14 | AC16 | UT35–UT39 |
| T15 | AC18, `employee-transfer-request.AC18` | UT22, UT24, `portal-authentication.UT30`–`UT34` |
| T16 | AC17, `employee-transfer-request.AC17` | UT23, `employee-transfer-request.UT23` |
| T17 | AC5, AC8 | live verification |

---

# Revision v1.2 — The Opened Record Is Brought Into View (retro-documented 2026-12-06)

Derived from `employee-organisation-mapping.spec.md` v1.2 (**Draft — pending Gate 1**).

## employee-organisation-mapping.T18 — Scroll the opened record into view

**Status:** Implemented ahead of Gate 1 (commit `293c562`). **Retro-documented**: written without a RED
test, contrary to the constitution's test-first rule (§4).

**Objective**

When a record is opened below a long list, bring it into view and move focus to it, without animation
for users who prefer reduced motion.

**Scope**

- `EmployeeDetailsPage` scrolls the opened record into view and focuses it.
- The scroll is not animated when `prefers-reduced-motion: reduce` is set.

- **Acceptance Mapping** — AC19
- **Spec Test Mapping** — UT40, UT41
- **Done when** `UT40` and `UT41` are GREEN. **Neither exists yet**, so the task is *Implemented, not Done*.
  A jsdom test must stub `scrollIntoView` and `matchMedia`, which the implementation already guards for.

# Traceability — v1.2

| Task | Acceptance criteria | Tests |
|---|---|---|
| T18 | AC19 | UT40, UT41 (not yet written) |
