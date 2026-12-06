# Tasks: Employee Data Import

## Task ID

`employee-data-import`

## Derived From

`.ai-context/plans/employee-data-import.plan.md`

## Source Specification

`.ai-context/specs/employee-data-import.spec.md`

## Status

Implemented — Gate 1 decisions resolved and automated RED/GREEN verification completed on 2026-08-27. Live PostgreSQL Gate 2 execution remains environment-dependent.

---

## Task Board

Task state is tracked here, in the file (blueprint §21.1: *Not Started / In Progress / In Review / Merged*). `[x]` means implemented **and** its mapped tests are green.

- [x] **employee-data-import.T01 — Establish Employee and Organisational Persistence Model** — Acceptance: employee-data-import.AC8, employee-data-import.AC9
- [x] **employee-data-import.T02 — Implement Excel File Parsing and Structural Validation** — Acceptance: employee-data-import.AC1, employee-data-import.AC3
- [x] **employee-data-import.T03 — Implement Employee Row and Duplicate Validation** — Acceptance: employee-data-import.AC4, employee-data-import.AC5
- [x] **employee-data-import.T04 — Implement Organisational Reference Resolution** — Acceptance: employee-data-import.AC6, employee-data-import.AC9
- [x] **employee-data-import.T05 — Implement Atomic Employee Import Persistence** — Acceptance: employee-data-import.AC7, employee-data-import.AC8, employee-data-import.AC10
- [x] **employee-data-import.T06 — Implement Authenticated Employee Import API** — Acceptance: employee-data-import.AC1, employee-data-import.AC2, employee-data-import.AC3, employee-data-import.AC4, employee-data-import.AC5, employee-data-import.AC6, employee-data-import.AC7, employee-data-import.AC8, employee-data-import.AC10
- [x] **employee-data-import.T07 — Implement Employee Import Frontend** — Acceptance: employee-data-import.AC1, employee-data-import.AC2, employee-data-import.AC3, employee-data-import.AC4, employee-data-import.AC5, employee-data-import.AC6, employee-data-import.AC8
- [x] **employee-data-import.T08 — Implement Safe Import Audit and Operational Logging** — Acceptance: employee-data-import.AC10
- [x] **employee-data-import.T09 — Validate End-to-End Import and Update Architecture Documentation** — Acceptance: employee-data-import.AC1, employee-data-import.AC2, employee-data-import.AC3, employee-data-import.AC4, employee-data-import.AC5, employee-data-import.AC6, employee-data-import.AC7, employee-data-import.AC8, employee-data-import.AC9, employee-data-import.AC10
- [x] **employee-data-import.T10 — Implement Standard Excel Template Download** — Acceptance: employee-data-import.AC2, employee-data-import.AC11
- [x] **employee-data-import.T11 — Organisational columns in the workbook contract** — Acceptance: employee-data-import.AC12
- [x] **employee-data-import.T12 — Organisational reference validation** — Acceptance: employee-data-import.AC13
- [x] **employee-data-import.T13 — Relationship consistency validation** — Acceptance: employee-data-import.AC14
- [x] **employee-data-import.T14 — Portal role grants** — Acceptance: employee-data-import.AC15
- [x] **employee-data-import.T15 — Department HR mapping persistence** — Acceptance: employee-data-import.AC16
- [x] **employee-data-import.T16 — Template and sample dataset** — Acceptance: employee-data-import.AC11, employee-data-import.AC12, employee-data-import.AC16

---

## Task Execution Rules

- Tasks must be executed in sequence unless a dependency explicitly allows otherwise.
- Each implementation task must follow **RED → GREEN → Refactor**.
- Tests mapped to the task must be written and confirmed failing before implementation begins.
- Each task must be independently reviewable and verifiable.
- Implementation must not infer unresolved business behaviour.
- No task may introduce a new datastore, microservice, queue, identity store, or file-retention mechanism without architectural review.
- Employee PII, uploaded employee rows, credentials and secrets must not be written to application logs.

---

# Sequence

## employee-data-import.T01 — Establish Employee and Organisational Persistence Model

### Objective

Implement the database structures required to represent imported employees and their organisational context.

### Scope

Create or update persistence structures for:

- employees;
- departments/business units;
- locations;
- job positions;
- employee manager relationship;
- employee-to-role mapping.

Apply the approved:

- primary keys;
- foreign keys;
- uniqueness constraints;
- mandatory-field constraints;
- indexes.

The implementation must reuse existing organisational/reference tables where they already exist rather than creating duplicate master-data structures.

### Acceptance Mapping

- `employee-data-import.AC8`
- `employee-data-import.AC9`

### Test Mapping

- `employee-data-import.UT10`
- `employee-data-import.UT11`

### RED

Before implementation, create persistence tests proving that:

- an employee can reference a valid department;
- an employee can reference a valid location;
- an employee can reference a valid job position;
- manager self-reference is supported;
- required organisational references cannot point to invalid records;
- employee identifiers obey approved uniqueness rules.

Confirm the tests fail before implementing the persistence model.

### GREEN

Implement the minimum persistence changes required to make the tests pass.

### Verification

Task is complete when:

- employee organisational context can be persisted;
- valid foreign-key relationships are enforced;
- required uniqueness constraints are enforced;
- imported employee records can later be referenced using a stable internal employee ID;
- mapped tests pass.

### Dependencies

None.

---

## employee-data-import.T02 — Implement Excel File Parsing and Structural Validation

### Objective

Implement safe parsing of the supported `.xlsx` employee-import file and validate its basic structure before any employee data is persisted.

### Scope

Implement:

- file-presence validation;
- `.xlsx` file-type validation;
- workbook readability validation;
- mandatory-header validation;
- non-empty dataset validation;
- configured file-size validation;
- configured row-count validation;
- extraction of employee rows into an internal representation.

Uploaded files must be treated as untrusted input.

Macros or embedded executable content must never be executed.

### Acceptance Mapping

- `employee-data-import.AC1`
- `employee-data-import.AC3`

### API Mapping

- `employee-data-import.API01`

### Test Mapping

- `employee-data-import.UT01`
- `employee-data-import.UT03`

### RED

Create tests for:

- valid `.xlsx` input;
- missing file;
- unsupported file format;
- unreadable/corrupt workbook;
- missing mandatory header;
- empty workbook;
- configured upload-size violation;
- configured row-limit violation.

Confirm the tests fail.

### GREEN

Implement the parser and structural-validation layer until the tests pass.

### Verification

Task is complete when:

- valid workbook rows can be parsed;
- malformed or unsupported files are rejected before business processing;
- missing required columns are identified;
- parsing does not persist employee records;
- parser errors are returned in a controlled form;
- mapped tests pass.

### Dependencies

- `employee-data-import.T01`

### Blocked Decision

Final file-size and row-count limits depend on the corresponding open business decisions in the specification.

---

## employee-data-import.T03 — Implement Employee Row and Duplicate Validation

### Objective

Validate individual employee records and detect conflicting identities before persistence.

### Scope

Validate:

- mandatory employee values;
- Employee ID format;
- corporate email format;
- employment-status value;
- duplicate Employee IDs within the uploaded file;
- duplicate emails within the uploaded file;
- text-length and supported-value constraints where applicable.

No record may be persisted during this validation stage.

### Acceptance Mapping

- `employee-data-import.AC4`
- `employee-data-import.AC5`

### Test Mapping

- `employee-data-import.UT04`
- `employee-data-import.UT05`
- `employee-data-import.UT06`

### RED

Create tests covering:

- missing required employee field;
- missing email;
- invalid email;
- duplicate Employee ID;
- duplicate email;
- unsupported employment status.

Confirm the tests fail.

### GREEN

Implement row-level and duplicate validation until the tests pass.

### Verification

Task is complete when:

- each invalid row identifies its row number where available;
- validation identifies the affected field;
- duplicate records are detected before persistence;
- validation returns deterministic error codes/messages;
- mapped tests pass.

### Dependencies

- `employee-data-import.T02`

### Blocked Decisions

Implementation of some validation rules depends on confirmation of:

- allowed `Employment Status` values;
- exact mandatory/optional manager rules.

---

## employee-data-import.T04 — Implement Organisational Reference Resolution

### Objective

Resolve employee organisational references against controlled master data and the uploaded employee dataset.

### Scope

Resolve:

- department/business unit;
- location;
- role/job position;
- manager employee reference.

Unknown organisational values must not be silently created.

Manager resolution must support a manager who:

- already exists in the employee dataset; or
- is validly present elsewhere in the same uploaded workbook.

### Acceptance Mapping

- `employee-data-import.AC6`
- `employee-data-import.AC9`

### Test Mapping

- `employee-data-import.UT07`
- `employee-data-import.UT08`
- `employee-data-import.UT11`

### RED

Create tests covering:

- known department;
- unknown department;
- known location;
- unknown location;
- known job position;
- unknown job position;
- valid manager already persisted;
- valid manager included in uploaded dataset;
- unresolved manager;
- valid role;
- invalid role.

Confirm the tests fail.

### GREEN

Implement reference-data resolution until the tests pass.

### Verification

Task is complete when:

- reference values resolve to stable database identifiers;
- unknown reference values cause validation failure;
- no master data is automatically created from spreadsheet values;
- manager relationships can be resolved safely;
- mapped tests pass.

### Dependencies

- `employee-data-import.T01`
- `employee-data-import.T03`

---

## employee-data-import.T05 — Implement Atomic Employee Import Persistence

### Objective

Persist a completely valid employee-import dataset atomically so that failed imports cannot leave partially imported employee data.

### Scope

Implement transactional persistence for:

- employee records;
- organisational assignments;
- manager relationships;
- employee role assignments.

The complete upload must behave as one logical import operation.

If any validation or persistence error prevents successful completion, the complete import must leave zero partial records from that upload.

### Acceptance Mapping

- `employee-data-import.AC7`
- `employee-data-import.AC8`
- `employee-data-import.AC10`

### Test Mapping

- `employee-data-import.UT09`
- `employee-data-import.UT10`
- `employee-data-import.UT12`

### RED

Create tests proving:

- 99 valid rows + 1 invalid row results in zero imported rows;
- a completely valid dataset persists all records;
- persistence failure triggers rollback;
- dependent role/relationship writes participate in the transaction;
- partially persisted employee identities cannot remain after failure.

Confirm the tests fail.

### GREEN

Implement transactional persistence until all mapped tests pass.

### Verification

Task is complete when:

- complete valid imports commit;
- invalid imports persist zero employee rows;
- technical persistence failures rollback the operation;
- employee and dependent relationship records remain consistent;
- mapped tests pass.

### Dependencies

- `employee-data-import.T03`
- `employee-data-import.T04`

### Blocked Decision

Behaviour for an Employee ID that already exists in the database must not be implemented until the business confirms whether existing employees are:

- rejected;
- updated; or
- otherwise handled.

If updates are permitted, the list of fields allowed to change must also be approved.

---

## employee-data-import.T06 — Implement Authenticated Employee Import API

### Objective

Expose the employee-import workflow through the API contract defined by the approved specification.

### API

`employee-data-import.API01`

`POST /api/v1/admin/employees/import`

Content type:

`multipart/form-data`

### Scope

Implement:

- authentication enforcement;
- employee-import permission enforcement;
- upload request handling;
- delegation to the import service;
- success response;
- validation-error response;
- file-error response;
- safe unexpected-error response.

The controller must not contain spreadsheet parsing, business validation, or persistence logic.

### Acceptance Mapping

- `employee-data-import.AC1`
- `employee-data-import.AC2`
- `employee-data-import.AC3`
- `employee-data-import.AC4`
- `employee-data-import.AC5`
- `employee-data-import.AC6`
- `employee-data-import.AC7`
- `employee-data-import.AC8`
- `employee-data-import.AC10`

### Test Mapping

- `employee-data-import.UT01`
- `employee-data-import.UT02`
- `employee-data-import.UT03`
- `employee-data-import.UT04`
- `employee-data-import.UT05`
- `employee-data-import.UT06`
- `employee-data-import.UT07`
- `employee-data-import.UT08`
- `employee-data-import.UT09`
- `employee-data-import.UT10`
- `employee-data-import.UT12`

### RED

Create API tests covering:

- authorised upload;
- unauthenticated request;
- authenticated but forbidden request;
- missing file;
- invalid workbook;
- business-validation failure;
- successful import;
- unexpected processing failure.

Confirm tests fail.

### GREEN

Implement the endpoint and application wiring until the API tests pass.

### Verification

Task is complete when:

- unauthenticated requests cannot invoke import;
- unauthorised users receive `403`;
- invalid employee data receives the specified validation response;
- valid imports return the specified success summary;
- unexpected failures return a controlled `500`;
- stack traces/database internals are not exposed;
- mapped API tests pass.

### Dependencies

- `employee-data-import.T02`
- `employee-data-import.T03`
- `employee-data-import.T04`
- `employee-data-import.T05`

### Blocked Decision

The exact administrative role or permission allowed to invoke this endpoint must be confirmed before final implementation.

---

## employee-data-import.T07 — Implement Employee Import Frontend

### Objective

Provide the authorised administrative user with a portal interface for uploading employee data and understanding the import result.

### Scope

Implement:

- employee-import administrative route/page;
- `.xlsx` file selection;
- basic client-side file validation;
- `multipart/form-data` submission;
- upload/processing state;
- duplicate-submit prevention;
- successful-import summary;
- validation-error presentation;
- generic processing-failure presentation;
- access-aware UI visibility.

Backend authorisation remains authoritative.

### Acceptance Mapping

- `employee-data-import.AC1`
- `employee-data-import.AC2`
- `employee-data-import.AC3`
- `employee-data-import.AC4`
- `employee-data-import.AC5`
- `employee-data-import.AC6`
- `employee-data-import.AC8`

### Test Mapping

Uses frontend tests derived from the corresponding acceptance criteria and API behaviour.

### RED

Create frontend tests covering:

- authorised user sees import UI;
- unsupported file cannot be submitted where client validation applies;
- submit enters processing state;
- duplicate submission is prevented;
- success summary is displayed;
- row/field validation errors are displayed;
- generic server failure is displayed safely.

Confirm tests fail.

### GREEN

Implement the UI until the tests pass.

### Verification

Task is complete when:

- authorised administrators can select and submit an employee workbook;
- processing state is visible;
- accidental duplicate submissions are prevented;
- validation failures can be understood and corrected;
- successful import count is shown;
- frontend does not expose implementation-sensitive failure details;
- frontend tests pass.

### Dependencies

- `employee-data-import.T06`

The standard template-download action is implemented by follow-on task `employee-data-import.T10`.

---

## employee-data-import.T08 — Implement Safe Import Audit and Operational Logging

### Objective

Provide operational observability for employee imports without exposing employee PII.

### Scope

Record only safe operational metadata where required, such as:

- import started;
- import completed;
- import failed;
- total row count;
- successful row count;
- failed row count;
- processing duration;
- initiating user identifier;
- import status.

Do not log:

- complete uploaded workbook;
- employee rows;
- full employee names unnecessarily;
- employee email addresses unnecessarily;
- secrets;
- credentials;
- authentication tokens.

If an import-audit table is required, it must retain operational metadata rather than copies of employee data.

### Acceptance Mapping

- `employee-data-import.AC10`

### Test Mapping

Security/failure-path tests derived from `AC10` and the specification's Security Requirements.

### RED

Create tests or log-capture assertions proving:

- successful imports generate safe operational events;
- failed imports generate safe failure events;
- raw employee records are absent from logs;
- validation failures do not leak sensitive implementation information.

Confirm tests fail where applicable.

### GREEN

Implement safe logging/audit behaviour until the checks pass.

### Verification

Task is complete when:

- import operations are operationally traceable;
- employee PII is not unnecessarily logged;
- uploaded file contents are never logged;
- error handling remains safe;
- security checks pass.

### Dependencies

- `employee-data-import.T06`

---

## employee-data-import.T09 — Validate End-to-End Import and Update Architecture Documentation

### Objective

Verify the completed Employee Data Import capability against the specification and record the final approved architecture.

### Scope

Run integration and failure-path validation covering the complete flow:

```text
Authorised Administrator
        ↓
Frontend Import
        ↓
Import API
        ↓
File Parsing
        ↓
Validation
        ↓
Reference Resolution
        ↓
Atomic Persistence
        ↓
Employee Organisational Context Available
```

Update:

`.ai-context/architecture.md`

with the final approved:

- employee entity;
- department relationship;
- location relationship;
- job-position relationship;
- manager self-reference;
- employee-role mapping;
- constraints;
- indexes;
- employee-import integration flow.

Do not copy the complete feature plan into `architecture.md`; document the consolidated system model.

### Acceptance Mapping

- `employee-data-import.AC1`
- `employee-data-import.AC2`
- `employee-data-import.AC3`
- `employee-data-import.AC4`
- `employee-data-import.AC5`
- `employee-data-import.AC6`
- `employee-data-import.AC7`
- `employee-data-import.AC8`
- `employee-data-import.AC9`
- `employee-data-import.AC10`

### Test Mapping

- `employee-data-import.UT01` through `employee-data-import.UT12`

### Verification

Task is complete when:

- all spec-derived tests are GREEN;
- authorised import succeeds;
- unauthorised import fails;
- malformed input fails safely;
- organisational-reference integrity is maintained;
- mixed valid/invalid uploads persist zero records;
- technical failures rollback;
- imported employee organisational context can be retrieved;
- security requirements are satisfied;
- no sensitive employee information appears in logs;
- `.ai-context/architecture.md` reflects the implemented model;
- every `AC1–AC10` has verifiable evidence.

### Dependencies

- `employee-data-import.T01`
- `employee-data-import.T02`
- `employee-data-import.T03`
- `employee-data-import.T04`
- `employee-data-import.T05`
- `employee-data-import.T06`
- `employee-data-import.T07`
- `employee-data-import.T08`

---

## employee-data-import.T10 — Implement Standard Excel Template Download

### Objective

Allow an authorised employee-data administrator to download an authoritative `.xlsx` workbook that demonstrates the supported import structure.

### Scope

Implement:

- a canonical employee-import header definition shared by parsing and template generation;
- a data-only workbook with the exact supported headers;
- one clearly fictional example row;
- `GET /api/v1/admin/employees/import-template`;
- authentication and `employee.import` permission enforcement;
- attachment content type and filename headers;
- an access-aware frontend download action;
- controlled frontend failure feedback.

The generator must not query employee persistence or place live employee data, credentials, tokens, formulas, macros, or executable content in the workbook.

### Acceptance Mapping

- `employee-data-import.AC2`
- `employee-data-import.AC11`

### API Mapping

- `employee-data-import.API02`

### Test Mapping

- `employee-data-import.UT13`

### RED

Create tests proving:

- the template endpoint requires authentication and permission;
- an authorised request receives an `.xlsx` attachment;
- the workbook contains the exact supported headers and fictional example data only;
- the frontend invokes the download once and presents a safe failure message.

Confirm the tests fail before implementation.

### GREEN

Implement the template generator, protected endpoint, API client, and frontend action until the mapped tests pass.

### Verification

Task is complete when:

- authorised users can download `employee-import-template.xlsx`;
- unauthorised users receive no workbook;
- the workbook contains the exact import headers;
- no live employee data is accessed or embedded;
- backend and frontend tests pass.

### Dependencies

- `employee-data-import.T02`
- `employee-data-import.T06`
- `employee-data-import.T07`

---

# Task-to-Acceptance-Criteria Traceability

| Task                       | Acceptance Criteria |
| -------------------------- | ------------------- |
| `employee-data-import.T01` | AC8, AC9            |
| `employee-data-import.T02` | AC1, AC3            |
| `employee-data-import.T03` | AC4, AC5            |
| `employee-data-import.T04` | AC6, AC9            |
| `employee-data-import.T05` | AC7, AC8, AC10      |
| `employee-data-import.T06` | AC1–AC8, AC10       |
| `employee-data-import.T07` | AC1–AC6, AC8        |
| `employee-data-import.T08` | AC10                |
| `employee-data-import.T09` | AC1–AC10            |
| `employee-data-import.T10` | AC2, AC11            |

---

# Implementation Order

```text
T01  Persistence Model
 ↓
T02  File Parser / Structural Validation
 ↓
T03  Employee Row Validation
 ↓
T04  Organisational Reference Resolution
 ↓
T05  Atomic Persistence
 ↓
T06  Import API
 ↓
T07  Frontend Import UI
 ↓
T08  Audit / Safe Logging
 ↓
T09  End-to-End Validation + Architecture Update
 ↓
T10  Standard Excel Template Download
```

---

# Gate 1 Decisions

The following decisions were approved for the initial implementation on 2026-08-27:

1. Permission: `employee.import`.
2. Row limit: 10,000, server-configurable.
3. File limit: 10 MiB, server-configurable.
4. Existing Employee ID: reject the complete import.
5. Updates: not supported.
6. Employment Status: `ACTIVE`, `INACTIVE`, `ON_LEAVE`.
7. Manager: blank denotes a legitimate top-level employee; supplied references must resolve and cannot be self-references.
8. Downloadable template: required, with exact headers and fictional example data only.

## Implementation Evidence

- RED: parser, validator, service, API, transaction, and frontend tests initially failed because their feature modules did not exist.
- GREEN: 18 backend tests and 5 frontend tests pass, including API02/UT13 template generation, authorization, attachment, and UI behavior.
- Strict TypeScript checking passes for both workspaces.
- The PostgreSQL migration defines master-data foreign keys, identity uniqueness, manager self-reference, role mapping, and lookup indexes.
- Transaction rollback is covered with a mocked PostgreSQL client. A live database Gate 2 run was not possible because Docker Desktop was not running in the implementation environment.

---

# Completion Condition

The `employee-data-import` task set is complete when:

- all tasks `T01–T10` are complete;
- all acceptance criteria `AC1–AC11` are verified;
- all spec-derived tests `UT01–UT13` are GREEN;
- security and failure-path validation passes;
- architecture documentation reflects the implemented employee/master-data model;
- no unresolved business decision has been silently inferred during implementation.

---

# Revision R2 — Organisational Mapping Columns (2026-09-18)

Derived from employee-data-import.spec.md v1.4 and employee-organisation-mapping.spec.md.

The implementation work is carried out under employee-organisation-mapping.tasks.md T05 to T09 and
T12, because the rules being added are organisational-mapping rules that this feature carries rather
than import rules of its own. The tasks below record the import-side scope and the mapping.

## employee-data-import.T11 — Organisational columns in the workbook contract

Extend the canonical column definition with Assigned HR Employee ID,
Assigned HRVP Employee ID and Portal Roles, and carry them through the parser. A blank HRVP cell
becomes 
ull; a blank Assigned HR stays an error.

- **Acceptance Mapping** — employee-data-import.AC12
- **Spec Test Mapping** — employee-data-import.UT14
- **Realised by** — employee-organisation-mapping.T05

## employee-data-import.T12 — Organisational reference validation

Validate that a referenced Assigned HR and HRVP resolve and hold the required role, and that a row
granting HR or HRVP supplies a Reporting Manager.

- **Acceptance Mapping** — employee-data-import.AC13
- **Spec Test Mapping** — employee-data-import.UT15, UT16
- **Realised by** — employee-organisation-mapping.T06, T07

## employee-data-import.T13 — Relationship consistency validation

Validate that rows of one department and location name one Assigned HR, rows of one department name
one HRVP, no row contradicts a stored mapping, and the reporting lines contain no cycle.

- **Acceptance Mapping** — employee-data-import.AC14
- **Spec Test Mapping** — employee-data-import.UT17, UT18
- **Realised by** — employee-organisation-mapping.T07

## employee-data-import.T14 — Portal role grants

Grant every declared role rather than a fixed EMPLOYEE; treat a blank cell as EMPLOYEE; refuse
SUPER_ADMIN.

- **Acceptance Mapping** — employee-data-import.AC15
- **Spec Test Mapping** — employee-data-import.UT19, UT20
- **Realised by** — employee-organisation-mapping.T06, T08

## employee-data-import.T15 — Department HR mapping persistence

Write the HR mapping once per department-and-location scope and the HRVP mapping once per
department, inside the existing single transaction. Write no HR column onto an employee row.

- **Acceptance Mapping** — employee-data-import.AC16
- **Spec Test Mapping** — employee-data-import.UT21
- **Realised by** — employee-organisation-mapping.T08

## employee-data-import.T16 — Template and sample dataset

Regenerate the standard template as a self-consistent example organisation with a column-rules
sheet, and publish the 500-record sample dataset. Both are verified against the **production**
parser and validator.

- **Acceptance Mapping** — employee-data-import.AC11, AC12, AC16
- **Spec Test Mapping** — employee-data-import.UT22, UT23
- **Realised by** — employee-organisation-mapping.T09, T12

## Unchanged by R2

Access control (employee.import on SUPER_ADMIN only), the bounded in-memory upload, the file and
row limits, atomicity, the failure-safety guarantees, and the audit-event shape. No task above
alters them, and the existing tests for each remain green.