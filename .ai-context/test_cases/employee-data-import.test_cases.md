# Test Cases: Employee Data Import

## Derived From

- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`
- `.ai-context/tasks/employee-data-import.tasks.md`

## Test Strategy

The Employee Data Import feature follows mandatory **RED → GREEN** test-first development.

For each behaviour-bearing task:

1. Write the corresponding test first.
2. Run the test and confirm that it fails for the expected missing behaviour.
3. Implement only the required behaviour.
4. Run the test again and confirm that it passes.
5. Refactor only while keeping the test suite GREEN.

---

# 1. Backend Unit Test Cases

## BE-UT01 — Accept Valid Excel Import

**Traceability**

- Spec Test: `employee-data-import.UT01`
- Acceptance: `employee-data-import.AC1`

**Scenario**

An authenticated and authorised administrator uploads a structurally valid `.xlsx` employee file.

**Given**

- user is authenticated;
- user has employee-import permission;
- uploaded file is `.xlsx`;
- workbook contains all mandatory columns;
- all rows contain valid employee and organisational data.

**When**

The employee import service processes the file.

**Then**

- the file is accepted;
- validation succeeds;
- import processing proceeds;
- no validation error is returned.

---

## BE-UT02 — Reject Unauthorised Import

**Traceability**

- Spec Test: `employee-data-import.UT02`
- Acceptance: `employee-data-import.AC2`

**Scenario**

An authenticated user without employee-import permission attempts an import.

**Given**

- user is authenticated;
- user does not have employee-import permission.

**When**

The import endpoint/service is invoked.

**Then**

- access is denied;
- employee-import processing is not started;
- no employee records are persisted.

---

## BE-UT03 — Reject Missing Employee ID Column

**Traceability**

- Spec Test: `employee-data-import.UT03`
- Acceptance: `employee-data-import.AC3`

**Scenario**

Uploaded workbook does not contain the required Employee ID column.

**Given**

A valid `.xlsx` workbook is uploaded without the Employee ID column.

**When**

Workbook structure is validated.

**Then**

- validation fails;
- import does not start;
- response identifies the missing Employee ID column;
- no employee record is persisted.

---

## BE-UT04 — Reject Missing Required Employee Field

**Traceability**

- Spec Test: `employee-data-import.UT04`
- Acceptance: `employee-data-import.AC4`

**Scenario**

A row contains no corporate email.

**Given**

The workbook structure is valid but one employee row has an empty required corporate-email field.

**When**

Row-level validation executes.

**Then**

- validation fails;
- affected row is identified;
- affected field is identified;
- no employee records are persisted.

The same validation pattern should cover other confirmed mandatory fields such as first name, last name and employment status.

---

## BE-UT05 — Detect Duplicate Employee ID Inside Workbook

**Traceability**

- Spec Test: `employee-data-import.UT05`
- Acceptance: `employee-data-import.AC5`

**Scenario**

Two rows contain the same Employee ID.

**Given**

An otherwise valid workbook contains duplicate Employee IDs.

**When**

Duplicate validation executes.

**Then**

- duplicate Employee ID is detected;
- import is rejected;
- conflicting Employee ID is identified safely;
- no employee records are persisted.

---

## BE-UT06 — Detect Duplicate Corporate Email Inside Workbook

**Traceability**

- Spec Test: `employee-data-import.UT06`
- Acceptance: `employee-data-import.AC5`

**Scenario**

Two employee rows contain the same corporate email.

**When**

Duplicate validation executes.

**Then**

- duplicate email is detected;
- import is rejected;
- conflicting rows are identified;
- no employee records are persisted.

---

## BE-UT07 — Reject Unknown Department

**Traceability**

- Spec Test: `employee-data-import.UT07`
- Acceptance: `employee-data-import.AC6`

**Scenario**

Employee refers to a department/business unit that does not exist.

**Given**

The employee row references an unknown department identifier.

**When**

Organisational-reference validation executes.

**Then**

- department resolution fails;
- row is marked invalid;
- import is rejected;
- unknown department is not automatically created.

---

## BE-UT08 — Reject Unresolved Manager

**Traceability**

- Spec Test: `employee-data-import.UT08`
- Acceptance: `employee-data-import.AC6`

**Scenario**

Employee contains a Manager Employee ID that cannot be resolved.

**When**

Manager relationship validation executes.

**Then**

- manager resolution fails;
- validation identifies the invalid manager reference;
- import is rejected;
- no partial employee data is persisted.

> Exact manager-null/mandatory rules remain subject to the approved business decision.

---

## BE-UT09 — Roll Back Whole Import When One Row Is Invalid

**Traceability**

- Spec Test: `employee-data-import.UT09`
- Acceptance: `employee-data-import.AC7`

**Scenario**

Workbook contains 100 rows: 99 valid and 1 invalid.

**When**

The workbook is imported.

**Then**

- invalid row is detected;
- complete import operation fails;
- all database writes are rolled back;
- persisted employee count from this import is `0`.

---

## BE-UT10 — Persist All Valid Employees

**Traceability**

- Spec Test: `employee-data-import.UT10`
- Acceptance: `employee-data-import.AC8`

**Scenario**

Workbook contains 100 completely valid employee records.

**When**

Import succeeds.

**Then**

- exactly 100 employees are persisted;
- employee identifiers are preserved correctly;
- organisational relationships are persisted correctly;
- transaction commits successfully.

---

## BE-UT11 — Persist Organisational Context

**Traceability**

- Spec Test: `employee-data-import.UT11`
- Acceptance: `employee-data-import.AC9`

**Scenario**

A successfully imported employee is retrieved after import.

**When**

The employee is queried from persistence.

**Then**

the employee has the required organisational context, including applicable:

- department/business unit;
- location;
- role/job position;
- manager relationship.

This ensures downstream Internal Transfer functionality can consume the imported employee record.

---

## BE-UT12 — Roll Back on Persistence Failure

**Traceability**

- Spec Test: `employee-data-import.UT12`
- Acceptance: `employee-data-import.AC10`

**Scenario**

Database persistence fails after import processing has started.

**Given**

A valid workbook has passed validation.

**When**

A database operation fails while employee records are being persisted.

**Then**

- transaction is rolled back;
- no partially imported employee dataset remains;
- controlled error is returned;
- raw database error is not exposed to the client.

---

# 2. Additional Backend Unit Tests

## BE-UT13 — Missing File

**Maps To**

`employee-data-import.API01`

**Expected**

- request rejected;
- `400` response;
- parser not invoked;
- persistence not invoked.

---

## BE-UT14 — Unsupported File Type

**Scenario**

A `.csv`, `.pdf`, `.exe`, or other unsupported file is submitted.

**Expected**

- request rejected;
- `400` response;
- uploaded content is not processed as an Excel workbook;
- persistence is not invoked.

---

## BE-UT15 — Configured File-Size Limit Exceeded

**Expected**

- request rejected according to API contract;
- expected status is `413`;
- parser does not process the file;
- no persistence occurs.

Do not hardcode an unapproved maximum file-size value in the test.

---

## BE-UT16 — Unauthenticated Request

**Expected**

- request rejected with `401`;
- import service is not invoked;
- employee data remains unchanged.

---

## BE-UT17 — Unknown Location

**Maps To**

`employee-data-import.AC6`

**Expected**

- reference validation fails;
- import rejected;
- unknown location is not automatically created.

---

## BE-UT18 — Unknown Job Position

**Maps To**

`employee-data-import.AC6`

**Expected**

- role/job-position lookup fails;
- import rejected;
- unknown job position is not automatically created.

---

## BE-UT19 — Manager Exists Within Same Uploaded Dataset

**Maps To**

`employee-data-import.AC6`

**Scenario**

Employee B identifies Employee A as manager and both employees are contained in the same valid import workbook.

**Expected**

- manager reference resolves according to the approved import strategy;
- relationship can be established;
- valid dataset is not rejected merely because the manager was not previously stored.

---

## BE-UT20 — Multiple Validation Errors Are Reported Safely

**Scenario**

Workbook contains multiple invalid rows.

**Expected**

- all reportable validation errors are collected;
- errors include useful row/field information;
- no employee data is persisted;
- response contains no unnecessary sensitive employee information.

---

## BE-UT21 — Parser Failure

**Scenario**

Workbook parser throws an unexpected parsing exception.

**Expected**

- controlled error response;
- no partial persistence;
- internal stack trace is not returned to the client.

---

## BE-UT22 — Workbook Macro Is Never Executed

**Security Test**

**Scenario**

Uploaded workbook contains macro or embedded executable content.

**Expected**

- workbook content is treated as untrusted;
- macro/executable content is never executed;
- only approved workbook data is parsed.

---

## BE-UT23 — No Sensitive Data in Logs

**Security Test**

**Scenario**

Import succeeds or fails.

**Expected**

Logs must not unnecessarily contain:

- employee personal data;
- authentication tokens;
- credentials;
- workbook contents;
- secrets.

Operational metadata may be logged only according to the approved logging strategy.

---

# 3. Frontend Unit Test Cases

Recommended test stack:

```text
Jest
React Testing Library
```

Use mocked API/network boundaries for component-level tests.

---

## FE-UT01 — Render Employee Import Screen for Authorised User

**Maps To**

- `employee-data-import.AC1`
- `employee-data-import.UT01`

**Given**

The current user has permission to import employee data.

**When**

The Employee Data Import page renders.

**Then**

the user can see the supported import controls, including the file-selection/upload action defined by the implemented UI.

---

## FE-UT02 — Prevent Unauthorised Import Action

**Maps To**

- `employee-data-import.AC2`
- `employee-data-import.UT02`

**Given**

The current user does not have employee-import permission.

**When**

The import feature is evaluated/rendered.

**Then**

the user cannot successfully perform an employee import.

The exact choice between hiding the page, hiding the action, disabling the action, or route-level denial should follow the project's approved authorisation/UI pattern rather than being invented by this test.

---

## FE-UT03 — Accept `.xlsx` File Selection

**Maps To**

`employee-data-import.AC1`

**Given**

The import screen is rendered.

**When**

The user selects a valid `.xlsx` file.

**Then**

- selected file is accepted by the frontend;
- selected-file state is updated;
- upload action can proceed.

---

## FE-UT04 — Reject Unsupported Client-Side File Selection

**Maps To**

`employee-data-import.API01`

**Scenario**

User selects an unsupported file type.

**Expected**

- frontend does not submit the invalid file when client-side validation is part of the approved UI;
- user receives a controlled validation message.

Backend validation remains authoritative even if this frontend check exists.

---

## FE-UT05 — Submit Selected Workbook

**Maps To**

`employee-data-import.AC1`

**Given**

A valid file is selected.

**When**

User initiates upload.

**Then**

- employee-import API is called once;
- selected file is included in the request;
- duplicate accidental calls are prevented according to the UI implementation.

---

## FE-UT06 — Show Upload/Processing State

**Scenario**

Import API request is still pending.

**Expected**

- user receives visible processing/loading feedback;
- repeated submission is prevented where appropriate;
- page does not incorrectly show success before API completion.

---

## FE-UT07 — Display Successful Import Count

**Maps To**

`employee-data-import.AC8`

**Given**

Backend responds with a successful import result containing an imported count.

**When**

Request completes.

**Then**

the UI displays the successful imported-record count.

Example behavioural assertion:

```text
100 employees imported successfully
```

The exact wording should follow the approved UI/design convention.

---

## FE-UT08 — Display Row-Level Validation Error

**Maps To**

- `employee-data-import.AC3`
- `employee-data-import.AC4`

**Given**

Backend returns a validation error containing row/field information.

**When**

The frontend handles the response.

**Then**

the UI displays useful information identifying the invalid row and/or field without exposing technical backend details.

---

## FE-UT09 — Display Duplicate Employee Validation Error

**Maps To**

`employee-data-import.AC5`

**Given**

Backend reports duplicate Employee ID or email.

**Then**

the frontend presents a controlled validation message that allows the administrator to understand the conflict.

---

## FE-UT10 — Display Organisational Reference Error

**Maps To**

`employee-data-import.AC6`

**Given**

Backend reports invalid:

- department/business unit;
- location;
- job position; or
- manager reference.

**Then**

the frontend presents the validation information in a usable form.

---

## FE-UT11 — Do Not Show Partial Success for Atomic Import Failure

**Maps To**

`employee-data-import.AC7`

**Given**

One or more rows are invalid and backend rejects the entire import.

**Then**

frontend must not display a message implying that some employee rows were successfully imported.

---

## FE-UT12 — Handle Server Failure Safely

**Maps To**

`employee-data-import.AC10`

**Given**

Import API returns an unexpected server error.

**Then**

- controlled failure message is displayed;
- loading indicator is cleared;
- application remains usable;
- stack trace/database details are not displayed.

---

## FE-UT13 — Handle Authentication Failure

**Given**

Import API responds with `401`.

**Then**

frontend follows the existing application's authentication/session handling behaviour and does not present the operation as successful.

---

## FE-UT14 — Handle Authorisation Failure

**Given**

Import API responds with an authorisation failure.

**Then**

- import is not shown as successful;
- controlled access-denied behaviour is used;
- sensitive technical details are not shown.

---

## FE-UT15 — Clear Loading State After Success

**Given**

Import request is pending.

**When**

API succeeds.

**Then**

- loading state becomes false;
- success state is displayed;
- submit control returns to the appropriate state.

---

## FE-UT16 — Clear Loading State After Failure

**Given**

Import request is pending.

**When**

API fails.

**Then**

- loading state becomes false;
- controlled error state is displayed;
- user is not left with a permanently disabled/loading screen.

---

## FE-UT17 — Prevent API Call Without Selected File

**Scenario**

User attempts to start an import without selecting a workbook.

**Expected**

- import API is not called;
- user receives appropriate client-side feedback if supported by the UI.

---

# 4. Persistence / Repository Unit Tests

These tests belong to the backend and should be written before implementing the persistence-oriented tasks.

## DB-UT01 — Employee Record Can Be Persisted

Verify a valid employee can be persisted with all required fields.

## DB-UT02 — Employee ID Uniqueness

Verify the approved employee identifier uniqueness constraint.

Do not define existing-record update/reject behaviour beyond the approved Gate 1 decision.

## DB-UT03 — Corporate Email Uniqueness

Verify duplicate corporate email cannot silently produce inconsistent employee identities.

## DB-UT04 — Department Relationship

Verify an employee can reference an existing department/business unit.

## DB-UT05 — Location Relationship

Verify an employee can reference an existing location.

## DB-UT06 — Job Position Relationship

Verify an employee can reference an existing role/job position.

## DB-UT07 — Manager Relationship

Verify an employee can reference another valid employee as manager where applicable.

## DB-UT08 — Transaction Rollback

Verify a failure during multi-record persistence leaves zero partially-created records from the failed import transaction.

---

# 5. Service Unit Tests

Mock repositories and external boundaries.

## SERVICE-UT01 — Parser Called for Valid File

Valid workbook reaches the parser.

## SERVICE-UT02 — Validation Runs Before Persistence

Repository `create/save` must not be invoked before workbook validation completes successfully.

## SERVICE-UT03 — Reference Resolution Runs Before Persistence

All required organisational references must resolve before employee records are committed.

## SERVICE-UT04 — Persistence Called After Complete Validation

For a valid workbook, persistence receives the validated employee dataset.

## SERVICE-UT05 — Persistence Not Called After Validation Failure

Any blocking validation failure prevents persistence.

## SERVICE-UT06 — Transaction Covers Complete Import

The complete import persistence operation runs as one transactional unit as required by the specification.

---

# 6. Test Traceability Summary

## TEMPLATE-UT01 — Generate Standard Workbook

**Traceability**

- Spec Test: `employee-data-import.UT13`
- Acceptance: `employee-data-import.AC11`

**Expected**

- generated content is a readable `.xlsx` workbook;
- the first worksheet contains the exact mandatory import headers;
- the example row is clearly fictional;
- no employee repository is queried;
- no formulas, macros, credentials, tokens, or live employee data are present.

## API-UT-TEMPLATE — Protect Template Download

**Expected**

- unauthenticated request returns `401`;
- authenticated request without `employee.import` returns `403`;
- authorised request returns `200` with the approved XLSX content type and attachment filename.

## FE-UT18 — Download Standard Template

**Expected**

- authorised user sees the template-download action;
- one click invokes the download API once;
- returned workbook is saved as `employee-import-template.xlsx`;
- download failure displays a controlled message and leaves the page usable.

---

| Spec Test | Backend | Frontend                                                                 |
| --------- | ------- | ------------------------------------------------------------------------ |
| `UT01`    | BE-UT01 | FE-UT01, FE-UT03, FE-UT05                                                |
| `UT02`    | BE-UT02 | FE-UT02, FE-UT14                                                         |
| `UT03`    | BE-UT03 | FE-UT08                                                                  |
| `UT04`    | BE-UT04 | FE-UT08                                                                  |
| `UT05`    | BE-UT05 | FE-UT09                                                                  |
| `UT06`    | BE-UT06 | FE-UT09                                                                  |
| `UT07`    | BE-UT07 | FE-UT10                                                                  |
| `UT08`    | BE-UT08 | FE-UT10                                                                  |
| `UT09`    | BE-UT09 | FE-UT11                                                                  |
| `UT10`    | BE-UT10 | FE-UT07                                                                  |
| `UT11`    | BE-UT11 | Indirect — imported organisational context is consumed by later features |
| `UT12`    | BE-UT12 | FE-UT12                                                                  |
| `UT13`    | TEMPLATE-UT01, API-UT-TEMPLATE | FE-UT18                                      |

---

# 7. Approved Decision Baselines

Tests use the approved Gate 1 behavior: `employee.import`, configurable 10,000-row and 10 MiB limits, rejection of existing identities, no update path, `ACTIVE|INACTIVE|ON_LEAVE`, nullable top-level manager, and an authorised fictional-data-only template download.

---

# 8. RED Evidence Required

For SDD evidence, preserve proof that representative tests failed before implementation.

Example:

```text
employee-data-import.Txx

RED
Test: rejects workbook missing Employee ID column
Result: FAIL
Reason: workbook structural validator not implemented

GREEN
Test: rejects workbook missing Employee ID column
Result: PASS
Implementation: structural validation added
```

Do not intentionally make every test fail by introducing artificial defects. The RED result should occur naturally because the required behaviour has not yet been implemented.

---

# Revision R2 — Organisational Mapping Columns (2026-09-18)

Derived from employee-data-import.spec.md v1.4.

The organisational rules the import now enforces are specified and verified once, in
employee-organisation-mapping.test_cases.md. The table below maps this feature's new acceptance
criteria onto those cases so the traceability chain stays complete from either direction.

| Test ID | Maps to AC | Scenario | Expected | Realised by |
|---|---|---|---|---|
| employee-data-import.UT14 | AC12 | Workbook omits Assigned HR Employee ID | Rejected with the missing column named | employee-organisation-mapping.UT01, TC-IMP-01 |
| employee-data-import.UT15 | AC13 | Assigned HR unresolvable, or holds no HR role | Rejected; nothing persisted | employee-organisation-mapping.UT04, UT09 |
| employee-data-import.UT16 | AC13 | Row grants HR with no Manager Employee ID | HR_USER_REQUIRES_MANAGER | employee-organisation-mapping.UT03 |
| employee-data-import.UT17 | AC14 | Two rows of one department and location name different HR users | CONFLICTING_HR_ASSIGNMENT | employee-organisation-mapping.UT05, TC-IMP-05 |
| employee-data-import.UT18 | AC14 | Reporting lines form a cycle | CIRCULAR_MANAGEMENT | employee-organisation-mapping.UT06, TC-IMP-07 |
| employee-data-import.UT19 | AC15 | Row declares EMPLOYEE;MANAGER | Both roles granted | employee-organisation-mapping.UT07 |
| employee-data-import.UT20 | AC15 | Row declares SUPER_ADMIN | ROLE_NOT_IMPORTABLE | employee-organisation-mapping.UT07, TC-IMP-02 |
| employee-data-import.UT21 | AC16 | Two employees share a department and location | One HR mapping write for the scope; no HR column on the employee rows | employee-organisation-mapping.UT08, TC-IMP-09 |
| employee-data-import.UT22 | AC11, AC12 | Downloaded template parsed and validated by the real import | No validation errors | employee-organisation-mapping.UT10, TC-IMP-10 |
| employee-data-import.UT23 | AC8, AC16 | The 500-record sample workbook validated | Exactly 500 rows, no validation errors | employee-organisation-mapping.UT16, TC-DATA-* |

## Regression coverage that must stay green

R2 adds columns and relationship rules; it changes none of the guarantees below. Each already has
coverage in this file, and each must remain green:

- employee.import is held only by SUPER_ADMIN; EMPLOYEE, MANAGER, HR, HRVP and CRO
  sessions all receive 403 from the import and template endpoints (AC2).
- Missing columns, missing values, duplicate identities and invalid employment statuses are reported
  with row and field (AC3–AC5).
- A workbook with one invalid row among many valid ones imports **zero** rows (AC7).
- A technical failure mid-import leaves no partial dataset, rolls back, and returns a safe error
  (AC10).
- File-type, file-size and row limits are enforced server-side and are unchanged by the three added
  columns.
- Audit events carry no workbook content and no employee PII.

## Revised expectations

Two existing expectations change shape rather than substance, and their tests were updated with the
implementation:

| Was | Now | Why |
|---|---|---|
| Every imported employee receives the EMPLOYEE role | Every imported employee receives the roles the Portal Roles column declares; a blank cell still yields EMPLOYEE | AC15. The blank-cell behaviour is what preserves R1 |
| The workbook has nine columns | The workbook has twelve | AC12 |