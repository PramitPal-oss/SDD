# Plan: Employee Organisation Mapping

## Plan ID

`employee-organisation-mapping`

## Status

Implemented — T01–T17 complete (T01–T12 RED/GREEN evidence captured 2026-09-18; T13–T17 are the v1.1 tasks). T18 (v1.2 Draft) is implemented ahead of Gate 1.

## Derived From

`.ai-context/specs/employee-organisation-mapping.spec.md`

## Related Context

- `.ai-context/BRD.md` (R2: BR-029 to BR-031, BR-035, BR-036)
- `.ai-context/constitution.md`
- `.ai-context/architecture.md`
- `.ai-context/data-model.md`
- `.ai-context/decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md`
- `.ai-context/specs/employee-data-access-control.spec.md`
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`

---

## 1. Technical Objective

Give every employee a complete organisational mapping, hold the Assigned HR / HRVP as a relationship
that cannot contradict itself, expose the mapping through an Employee Details surface, and establish
it through the employee import.

Concretely:

- add a department → HR / HRVP mapping, location aware, with the uniqueness the mapping needs;
- resolve an employee's Assigned HR from that mapping in one place;
- guarantee at the database level that an HR user is themselves mapped into the organisation;
- extend the employee import with the three organisational columns and their relationship
  validation;
- add the employee-mapping API and the Employee Details screen;
- add the `HRVP` and `CRO` roles and their permissions;
- publish a 500-record sample dataset that the import itself validates.

---

## 2. Architecture Approach

Implemented inside the existing API and web applications against PostgreSQL. No new service,
datastore, queue or broker, so constitution §1 and §2 need no further decision. The one
architectural decision — where the Assigned HR lives — is ADR-0003 D1.

```text
              ┌──────────────────────────────────────────────┐
              │ Employee Details screen (web)                │
              └───────────────────┬──────────────────────────┘
                                  │ GET /api/v1/employees[/me|/:code]
                                  ▼
              ┌──────────────────────────────────────────────┐
              │ employee-directory route  →  service         │
              │        service → resolveAccessBasis()        │
              │        service → repository                  │
              └───────────────────┬──────────────────────────┘
                                  ▼
              ┌──────────────────────────────────────────────┐
              │ employee_org_assignments  (view)             │
              │   employees + reference data + manager       │
              │   + resolve_org_hr(...)  ← department_hr_    │
              │                             assignments      │
              └──────────────────────────────────────────────┘
```

The same view is read by the transfer-request service (to snapshot approvers), by transfer status
tracking and by completion confirmation. The resolution is written once.

---

## 3. Components Affected

### Database

| Object | Change |
|---|---|
| `department_hr_assignments` | New table: `(department_id, location_id?, assignment_type, hr_employee_id)` |
| `department_hr_scoped_unique` | New partial unique index: one HR and one HRVP per department **and** location |
| `department_hr_default_unique` | New partial unique index: one department-wide HR and HRVP per department |
| `resolve_org_hr(...)` | New `STABLE` SQL function; location-specific mapping wins over department-wide |
| `employee_org_assignments` | New view: the one place the mapping is read from |
| `enforce_hr_user_org_mapping` | New deferred constraint trigger on `employee_roles` and `employees` |
| `roles`, `role_permissions` | `HRVP` and `CRO` with their permissions |
| Reference data | Additional departments, locations and job positions |

`employees` gains **no** column. That is the point of the design.

### Backend

```text
features/employee-directory/
├── employee-directory.routes.ts       API01–API03
├── employee-directory.service.ts      resolve viewer, decide access, shape the response
├── employee-directory.repository.ts   the view, and the scoped list query
├── employee-directory.access.ts       resolveAccessBasis — owned by employee-data-access-control
├── employee-directory.errors.ts
└── employee-directory.types.ts

features/employee-import/
├── employee-import.columns.ts         + 3 headers (canonical definition)
├── employee-import.types.ts           + IMPORTABLE_ROLES, HR_ROLES, parsePortalRoles, richer refs
├── employee-file.parser.ts            blank HRVP → null
├── employee-import.validator.ts       + organisational and relationship rules
├── employee-import.repository.ts      + multi-role grants, + HR mapping upsert per scope
└── employee-import.template.ts        + self-consistent example organisation, column-rules sheet
```

### Frontend

```text
features/employee-directory/
├── employeeDirectoryApi.ts
└── EmployeeDetailsPage.tsx    own mapping + the employees the viewer is responsible for
features/auth/roles.ts         + HRVP, CRO labels and precedence; + the 'people' screen
```

### Tooling

`apps/api/scripts/generate-sample-employees.ts`, run by `npm run sample:employees -w apps/api`,
writes `sample-data/employee-import-sample-500.xlsx`.

---

## 4. Why the mapping is a table and not a column

Considered and rejected: an `hr_employee_id` column on `employees`.

| | Column on `employees` | `department_hr_assignments` |
|---|---|---|
| "Who is Pramit's HR?" | whatever that row says | one answer, indexed |
| Two employees of one department disagreeing | possible | impossible |
| Re-mapping a department's HR | bulk update of every employee | one row |
| Location-specific HR for a large department | another column, or convention | a second row |
| Cost | none on read | one indexed lookup on read |

The read cost is bounded to the single view, so the trade is a lookup against an invariant. ADR-0003
D1 records the decision.

---

## 5. Resolution Strategy

```text
resolve_org_hr(department, location, type)
   │
   ├── a row for (department, location, type)?   → that HR          (location specific wins)
   ├── else a row for (department, NULL, type)?  → that HR          (department default)
   └── else                                       NULL              (no mapping)
```

`ORDER BY (location_id IS NOT NULL) DESC LIMIT 1` expresses the precedence in one query. The
function is `STABLE`, so PostgreSQL may cache it within a statement.

HRVP is always resolved at department scope: `resolve_org_hr(department, NULL, 'HRVP')`.

---

## 6. "An HR user has a reporting manager" — why a deferred trigger

Department and location are already `NOT NULL` on `employees`. The remaining part of BUS-RULE-029
spans `employees` and `employee_roles`, so no single-table constraint can express it.

An immediate trigger would break the import, which legitimately inserts an employee, links their
manager and grants their roles as three separate statements in one transaction. A
`DEFERRABLE INITIALLY DEFERRED` constraint trigger is evaluated once at `COMMIT`, so the order
inside the transaction stops mattering while the invariant still holds at every commit boundary.

The trigger checks only the employee the triggering row touched, so the cost stays constant per row
rather than scanning the join for each of 500 rows.

Trade-off accepted: a trigger is easy to overlook. It is documented in `data-model.md` §6 and in
ADR-0003, and it is exercised by the import's own transaction rather than only by a unit test.

---

## 7. Import Extension Strategy

### Column definition

`EMPLOYEE_IMPORT_HEADERS` stays the single canonical definition, used by the parser, the validator
**and** the downloadable template. A workbook the portal hands out therefore cannot disagree with
the workbook the portal accepts — and `employee-organisation-mapping.UT10` proves it by running the
generated template through the real parser and validator.

### Validation layering

```text
validateEmployeeRows(rows)          per row, no I/O
   required fields, formats, duplicates within the file,
   portal-role allow-list, HR-user-needs-a-manager

        ↓  (only if clean, so one DB round trip is avoided on a malformed file)

resolveReferences(rows)             one batch of queries
   departments, locations, positions, referenced employees + their roles,
   existing identities, existing HR mappings, role ids

        ↓

validateReferences(rows, refs)      cross-row and cross-store
   unknown/invalid references, HR role required, HRVP role required,
   HR assignment consistency within the file and against the store,
   reporting-line cycles
```

Both passes return every error, not the first, so an administrator can fix a workbook in one pass.

### Reporting-cycle detection

A walk up the manager chain per row, bounded by the set of codes already seen. Managers that resolve
to employees **already in PostgreSQL** end the walk, because their own chains were validated when
they were imported. That keeps the check O(rows × depth) without needing a graph library.

### Persistence

One transaction, in this order:

```text
BEGIN
  insert every employee                      (so row order cannot affect resolution)
  for each row: link manager, grant roles
  for each distinct (department, location):  upsert the HR mapping
  for each distinct department:               upsert the HRVP mapping
COMMIT   ← deferred HR-mapping trigger evaluated here
```

The HR mapping is written **once per scope**, not once per employee. `ON CONFLICT DO NOTHING` on the
partial unique indexes makes a re-run harmless; a *contradicting* mapping was already rejected by
`validateReferences`, so `DO NOTHING` never silently discards a real change.

### Portal roles

`parsePortalRoles` splits on `;` or `,`, upper-cases, de-duplicates, and returns `['EMPLOYEE']` for
an empty cell — which preserves the R1 behaviour for workbooks that do not use the column.

`SUPER_ADMIN` is absent from `IMPORTABLE_ROLES`, so a workbook cannot widen the set of people who
may import workbooks.

---

## 8. Employee Details API Strategy

| Endpoint | Query shape |
|---|---|
| `GET /api/v1/employees/me` | one lookup on `portal_user_id` against the view |
| `GET /api/v1/employees/:employeeCode` | one lookup on `employee_code`, then the access decision |
| `GET /api/v1/employees` | one query with the visibility predicate inlined |

For the single-employee read, the profile and the relation facts are loaded together and the
decision is taken in the service before anything is returned. For the list, the predicate is inlined
so an unauthorised row is never materialised; the basis for each returned row is then derived by
`resolveAccessBasis`, so the predicate and the function cannot drift apart unnoticed.

No N+1: the Assigned HR, HRVP and manager names are joined in the view's own query.

---

## 9. Frontend Strategy

`EmployeeDetailsPage` renders two things: the viewer's own mapping, and the employees the viewer is
responsible for, each labelled with the relationship that entitles them.

The screen is offered to every recognised portal role, because every one of them has at least their
own record. That is a navigation decision, not an authorisation decision: opening a record the
viewer is not entitled to is refused by the API, and the screen reports the refusal rather than
working around it (`employee-organisation-mapping.AC12`).

An unassigned relationship renders as "Not assigned" rather than blank, so a gap in master data is
visible instead of looking like a rendering fault.

---

## 10. Sample Dataset Strategy

The generator builds the organisation top-down, then fills individual contributors round-robin until
the count is exactly 500:

```text
Chief Resourcing Officer × 2        organisation-level authority
  ├── HR Vice President × 2         one per half of the departments
  │     └── HR Business Partner × 25    one per department + location scope
  └── Department Head × 12
        └── Location Manager × 25       one per department + location scope
              └── individual contributors × 434
```

HR users report to an HR Vice President rather than into the department's own management line, so an
HR approval is never a subordinate reviewing their own boss.

The generator then **reads its own output back with the production parser and runs the production
validator over it**, and fails if there is a single error. A committed sample file that the import
would reject therefore cannot be produced, and `src/sample-employees.test.ts` re-checks the
committed artefact on every test run.

---

## 11. Transaction Boundaries

| Operation | Boundary |
|---|---|
| Employee import | One transaction covering employees, managers, roles and HR mappings. Any failure imports nothing. |
| Employee Details reads | Read-only, no transaction needed. |
| Demo fixtures (migration 012) | Explicit `BEGIN`/`COMMIT`, because the deferred trigger is evaluated at commit and the fixtures set managers and grant roles in separate statements. |

---

## 12. Indexing

| Index | Supports |
|---|---|
| `department_hr_scoped_unique` | The uniqueness invariant, and the location-specific resolution lookup |
| `department_hr_default_unique` | The uniqueness invariant, and the department-wide fallback lookup |
| `department_hr_employee_idx` | "Which employees is this HR responsible for?" — the scoped list query |
| `department_hr_department_idx` | Department-scoped resolution |
| existing `employees_manager_idx` | The `MANAGER` visibility predicate and the reporting-chain walk |
| existing `employees_portal_user_idx` | Viewer resolution and the `SELF` basis |

No index is added speculatively: each supports either an invariant or a query this feature issues.

---

## 13. Failure Handling

| Failure | Behaviour |
|---|---|
| Referenced HR, HRVP or manager unresolvable | `422` with row and field; nothing persisted |
| Contradictory HR mapping in the workbook or against the store | `422` with the conflicting rows; nothing persisted |
| Reporting-line cycle | `422`; nothing persisted |
| A row grants HR with no manager | `422` from the validator, and the deferred trigger as a backstop |
| Employee has no resolvable Assigned HR at transfer time | `409 APPROVER_UNAVAILABLE` at submission (`employee-transfer-request` BR10) |
| Employee Details read for an unrelated employee | `404`, identical to a non-existent employee |
| Database unreachable | Safe generic `500`; no SQL, table name or employee data in the body |

---

## 14. Security Considerations

- Every read is authorised against the employee's own relationships
  (`employee-data-access-control.spec.md`). No endpoint of this feature is reachable on the strength
  of holding a role.
- The `CRO` role receives read permissions only. No write permission is granted anywhere, and the
  role holds neither `employee.import` nor `transfer.orchestrate`.
- The import cannot grant `SUPER_ADMIN`.
- The internal employee UUID is never exposed; `employee_code` is the public identifier.
- A refusal does not disclose whether the employee exists.
- Employee names, emails and organisational values are not written to application logs. Import audit
  events carry the technical user id, counts, duration and a failure classification only.
- All SQL is parameterised. The only interpolated identifier in the feature is a table name from a
  fixed tuple, never from input.

---

## 15. Observability

Import audit events are unchanged in shape: `employee_import_started`, `_completed`, `_failed` with
`initiatedBy`, row counts, duration and a safe failure classification. The added columns introduce
no new employee data into those events.

Employee Details reads are not logged per request. The access basis on each response is the
reviewable record of the decision (`employee-data-access-control` FR8); a persisted access log is a
separate requirement and is not implemented.

---

## 16. Testing Approach

Test-first, RED → GREEN, per constitution §4.

| Area | Level | Tool |
|---|---|---|
| Organisational columns reach the domain | Parser | Jest, real `.xlsx` via ExcelJS |
| Row and relationship validation | Unit | Jest, no I/O |
| Multi-role grants; HR mapping written per scope | Repository | Jest with a stubbed `Pool` asserting the SQL issued |
| Unresolvable references stop the upload | Service | Jest |
| Template examples pass the real validation | Integration | Jest, parser + validator over the generated workbook |
| API01–API03 contract and refusals | API | Jest + Supertest |
| Employee Details screen | Frontend | Vitest + React Testing Library |
| The committed 500-record dataset | Integration | Jest over the real file |

The template and sample-dataset tests deliberately use the **production** parser and validator
rather than re-stating the rules, so a rule change cannot leave either artefact behind.

---

## 17. Constitution Check

- [x] PostgreSQL remains the system of record.
- [x] No new datastore, service or broker introduced.
- [x] No new global state-management library.
- [x] Zod continues to validate externally supplied payloads; workbook validation stays in the
      import's own validator, which predates this plan.
- [x] Backend authorisation on every read; no reliance on hidden UI.
- [x] Parameterised SQL throughout.
- [x] No employee PII in logs.
- [x] Test-first with RED evidence before implementation.
- [x] Rate limiting: the employee-mapping endpoints are read-only, authenticated and bounded (one
      employee, or the viewer's own scope). No per-endpoint rate limit is introduced; the decision is
      recorded here as constitution §5 requires.
- [x] Architecture and data model documentation updated; ADR-0003 recorded.

---

## 18. ADR Assessment

ADR required and written: `ADR-0003-organisation-mapping-and-escalated-approvals.md`. Holding the
Assigned HR as a relationship, and making one shared function the authority on employee-data access,
are decisions with project-wide consequences that would be expensive to reverse.

No further ADR is needed for this plan: nothing here introduces a datastore, a service, a broker or
a change to the authentication architecture.

---

## 19. Explicitly Deferred

- Organisation-structure administration of any kind (BRD §15).
- More than one HR per department and location (BRD §17.4 OD-005).
- Skip-level manager access (OD-002).
- A persisted employee-data access log.
- Field-level redaction within a record the viewer is entitled to.
- Updating an employee's mapping other than as a consequence of an approved transfer.

---

## 20. Sequencing

1. Migration: roles, permissions, `department_hr_assignments`, indexes.
2. Migration: `resolve_org_hr`, `employee_org_assignments`.
3. Migration: the deferred HR-mapping constraint trigger.
4. Migration: additional reference data; demo organisation fixtures.
5. Canonical column definition extended; parser updated.
6. Row validation: required Assigned HR, portal-role allow-list, HR-needs-a-manager.
7. Reference resolution widened: referenced employees with their roles, existing HR mappings, role
   ids.
8. Reference validation: HR/HRVP resolution and roles, assignment consistency, reporting cycles.
9. Persistence: multi-role grants, HR mapping per scope.
10. Template: self-consistent example organisation and the column-rules sheet.
11. Employee-mapping API and the access decision (with `employee-data-access-control`).
12. Employee Details screen and navigation.
13. Sample dataset generator, self-verifying, and the committed artefact's test.
14. Architecture, data model and ADR documentation.

---

# Revision R2a — Portal Identity and Server-Side Search (2026-09-18)

Three defects found by importing the 500-record workbook into a live database and then using the
portal as an imported employee. None were visible to the unit suite, because a unit fixture supplies
an empty employee table and an empty set of stored HR assignments.

## 1. Imported employees had no portal identity

**Symptom.** After importing 500 employees, the sign-in screen still offered only the ten seeded
demo users.

**Cause.** The import''s `INSERT INTO employees` never listed `portal_user_id`. The sign-in query
offers only employees that have one (`WHERE e.portal_user_id IS NOT NULL`), so every imported
employee was excluded. The import produced 500 employees that no user could act as.

**Fix.** A `Portal User ID` column, resolved by `resolvePortalUserId`: the supplied value, or the
corporate email when the cell is blank. Validated for shape, for uniqueness within the workbook, and
against identities already held.

**Why derive rather than require.** BRD §11.1 already requires the identifier as master data, but
requiring the column would reject every workbook written against the previous template for no
business reason. The email is already required and already unique, so a derived identifier inherits
both properties. Whether the organisation wants to own the identifier explicitly is open decision
OD-007.

## 2. The employee directory was unbounded

**Symptom.** An organisation-level authority listing employees received all 501 rows in one response.

**Cause.** `listVisibleFor` applied the visibility predicate and no bound.

**Fix.** `q` and `limit` applied in the same statement as the visibility predicate, capped at 50, with
`countVisibleFor` reporting the total so the screen can say the list is truncated.

**Why one statement.** Filtering after retrieval would read employees the viewer may not see;
filtering in a second query would let the page and the count describe different sets. The predicate
is declared once as `VISIBILITY_PREDICATE` and `SEARCH_PREDICATE` and shared by both.

## 3. The transfer form did not show the employee anything

**Symptom.** The form said "your current role details are taken from your employee record" and
displayed none of them.

**Fix.** `currentAssignment` on the options contract gained the employee''s name, ID, employment
status and the **names** of their current location, department, role, reporting manager and assigned
HR / HRVP, read from `employee_org_assignments` in the query that already resolved the employee
context — so no extra round trip. A `CurrentDetailsPanel` renders them above the form.

## Interface work

| Concern | Decision |
|---|---|
| Searchable selects | Vendored the shadcn `Command` and `Popover` primitives and composed a `Combobox` (ADR-0002: primitives are vendored, not restyled per screen) |
| Local vs server filtering | `Combobox` supports both. Bounded reference data — a dozen departments, locations, roles — filters in the browser, because a round trip per keystroke would cost more than it saves. Lists that grow with the organisation — portal users, employees — filter on the server |
| Date entry | shadcn `Calendar` in a `Popover`, **paired with a text field**. A calendar alone cannot reasonably reach a date years away, and the field is what makes the control usable by keyboard and drivable by a test |
| Date formatting | `date-fns` on the local date, never `toISOString()`, which converts to UTC and can shift the chosen day — the same defect `lib/dates.ts` already guards on the backend |
| Debouncing | `useDebouncedValue`, 250 ms. A request per keystroke would put one query per character on the database and race its own responses |

## Dependencies added

`cmdk`, `@radix-ui/react-popover`, `react-day-picker`, `date-fns` — the documented dependencies of
the shadcn Combobox and Calendar, consistent with ADR-0002. Constitution §5 requires AI-suggested
dependencies to be reviewed: they introduced no new advisories, and the four pre-existing ones
(`multer`, `exceljs`, `qs`, `uuid`, `vitest`) are unchanged.

## Security note — the pre-sign-in search

`GET /api/v1/auth/accounts` is reachable before sign-in, so its search matches **only** the display
name and the portal user identifier: the two values it already returns. Searching by employee code
or email would let an unauthenticated caller confirm that value exists without ever seeing it
returned, which is the same data-minimisation concern as `portal-authentication.AC2`.

The first implementation did search `employee_code`, and the existing repository test caught it by
asserting that column never appears in the statement. That test was written to protect the
projection; it protected the predicate too.

## Testing delta

RED-first coverage for: portal identity resolution, shape, in-file and stored uniqueness, and
persistence; account and directory search trimming, bounding, capping and total reporting; the
searched-columns restriction on the pre-sign-in endpoint; the shared predicate between page and
count; the current-details panel; combobox filtering; and the calendar.