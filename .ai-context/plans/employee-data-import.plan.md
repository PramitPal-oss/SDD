# Plan: Employee Data Import

## Plan ID

`employee-data-import`

## Status

Implemented — Gate 1 decisions resolved and automated RED/GREEN verification completed on 2026-08-27. Live PostgreSQL Gate 2 execution remains environment-dependent.

## Derived From

`.ai-context/specs/employee-data-import.spec.md`

## Related Context

- `.ai-context/BRD.md`
- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- Related downstream feature:
  - `.ai-context/specs/employee-transfer-request.spec.md`
  - `.ai-context/specs/transfer-approval-workflow.spec.md`

---

## 1. Technical Objective

Implement a controlled employee master-data import capability for the One-Point Employee Portal so that employees, their organisational assignments and their application roles are available before the Internal Transfer journey begins.

The feature will allow an authorised administrative/HR user to upload a structured employee data file through the portal. The backend will validate the uploaded records, reject invalid records, persist valid employee data, associate employees with the required organisational reference data, and make successfully imported employees available for authentication, authorisation and future internal-transfer processing.

Employee self-registration is not introduced by this feature.

---

## 2. Architecture Approach

The feature will be implemented inside the existing application architecture rather than introducing a separate employee-import service.

The logical flow is:

```text
Authorised Admin / HR User
          |
          v
One-Point Employee Portal
          |
          | Upload Employee File
          v
Employee Import API
          |
          v
File Validation Layer
          |
          +-----------------------------+
          |                             |
          v                             v
Structural Validation            Business Validation
(file/type/header)                (employee/reference data)
          |                             |
          +-------------+---------------+
                        |
                        v
                 Import Processor
                        |
           +------------+-------------+
           |                          |
           v                          v
     Employee Data              Import Result
     Persistence                / Error Summary
           |
           v
      PostgreSQL
```

The employee import functionality will remain part of the same backend application used by the Employee Internal Transfer journey.

No new microservice, datastore or messaging infrastructure is required for the initial assessment implementation.

---

## 3. Components Affected

### Frontend

A dedicated employee import interface will be added to the administrative area of the One-Point Employee Portal.

Responsibilities:

- download the authoritative standard `.xlsx` template;
- allow an authorised user to select an employee import file;
- validate basic file constraints before upload where possible;
- submit the file using `multipart/form-data`;
- display upload/progress state;
- display the import result;
- show validation errors in a readable form;
- prevent duplicate submission while the current import is processing.

Frontend validation is considered a usability enhancement only. The backend remains the source of truth for all validation.

### Backend

The backend will contain the following logical modules:

```text
EmployeeImportController
        |
        v
EmployeeImportService
        |
        +--> EmployeeFileParser
        |
        +--> EmployeeImportValidator
        |
        +--> EmployeeRepository
        |
        +--> ReferenceDataRepository
```

The backend also contains an `EmployeeImportTemplateService` that generates a data-only workbook from the same canonical header definition used by the parser. It does not query employee persistence.

Responsibilities are separated so that file parsing, business validation and persistence can be independently tested.

### Database

PostgreSQL remains the system of record.

Employee master data will be persisted in the same application database used by the transfer workflow so that transfer requests can reference stable employee identifiers instead of values copied from the uploaded spreadsheet.

---

## 4. Import File Handling

The client uploads the employee data file to the backend as `multipart/form-data`.

The backend will:

1. verify that a file was provided;
2. verify the supported file type;
3. verify the expected column/header structure;
4. parse the rows;
5. normalise supported textual values;
6. validate each row;
7. separate valid and invalid rows;
8. persist valid employee records according to the approved import behaviour;
9. return an import summary to the client.

The uploaded source file will be processed transiently.

The application will not retain the original uploaded employee file after processing unless a later business requirement explicitly introduces import-file retention.

---

## 5. Expected Employee Data

The import file represents employee/master organisational data required by the transfer journey.

At minimum, the implementation requires a stable employee identifier and sufficient data to establish the employee's current organisational context and system access.

Logical employee attributes include:

```text
Employee
├── employee_id
├── first_name
├── last_name
├── email
├── department / business_unit
├── location
├── job_role / position
├── manager
├── portal_role
└── employment_status
```

The exact physical spreadsheet column names and mandatory/optional fields remain governed by `employee-data-import.spec.md`.

The plan must not silently change the business contract defined by the approved spec.

---

## 6. Data Model

The employee import introduces or populates the employee master-data portion of the system.

### 6.1 Employee

Proposed logical structure:

```text
employees
---------
id
employee_code
first_name
last_name
email
department_id
location_id
job_position_id
manager_employee_id
employment_status
created_at
updated_at
```

Key decisions:

- `id` is the internal database identifier.
- `employee_code` is the stable organisation-provided employee identifier.
- `email` supports portal/user identity mapping.
- `manager_employee_id` is a self-reference to `employees.id`.
- department, location and job position are stored as foreign keys rather than free-text employee attributes.

### 6.2 Organisational Reference Data

The import process will resolve organisational values against controlled reference/master data.

Logical entities:

```text
departments
-----------
id
code
name
status

locations
---------
id
code
name
status

job_positions
-------------
id
code
name
status
```

The import process must not silently create new department, location or job-position master data from spelling variations in the uploaded file.

Unknown reference values are treated as validation failures unless the approved specification explicitly defines otherwise.

### 6.3 Portal Role / Access Mapping

Portal authorisation remains role-based.

Logical mapping:

```text
employee_roles
--------------
employee_id
role_id
```

with:

```text
roles
-----
id
code
name
```

Examples of journey-level roles include:

- Employee
- Manager
- HR

The exact authorisation model may reuse an existing application user/role structure if one already exists.

No duplicate authentication identity store should be introduced solely for this feature.

---

## 7. Relationships

The primary relationships are:

```text
Department 1 -------- * Employee
Location   1 -------- * Employee
JobPosition 1 ------- * Employee

Employee (Manager)
      1
      |
      *
Employee (Reportee)

Employee * -------- * Role
```

An employee therefore maintains a current organisational assignment that subsequent transfer requests can reference as the employee's source state.

A transfer request will later reference the employee using `employee.id`.

---

## 8. Database Constraints

The following database-level protections should be applied where compatible with the approved specification:

- `employee_code` must be unique.
- employee email should be unique where email is used as the portal identity.
- foreign keys must reference valid organisational records.
- manager references must point to a valid employee.
- mandatory employee attributes must be `NOT NULL`.
- timestamps are maintained for creation and update.
- an employee record should be deactivated rather than physically deleted where historical transfer records may reference that employee.

Database constraints supplement application validation; they do not replace it.

---

## 9. Indexing Strategy

The initial implementation should include indexes supporting frequent employee and workflow lookups.

Candidate indexes:

```text
UNIQUE INDEX employees(employee_code)
UNIQUE INDEX employees(email)

INDEX employees(department_id)
INDEX employees(location_id)
INDEX employees(job_position_id)
INDEX employees(manager_employee_id)
INDEX employees(employment_status)
```

Indexes should be validated against actual query patterns during implementation rather than added indiscriminately.

---

## 10. Import Validation Strategy

Validation occurs in layers.

### Layer 1 — File Validation

Validate:

- file presence;
- supported file format;
- readable file;
- expected headers;
- non-empty data set;
- configured maximum file/row limit.

### Layer 2 — Row Schema Validation

Validate:

- mandatory fields;
- valid text lengths;
- email format where applicable;
- supported employee status;
- supported role values;
- valid employee identifier format.

### Layer 3 — Business Validation

Validate:

- employee identifier uniqueness;
- email uniqueness;
- referenced department exists;
- referenced location exists;
- referenced job position exists;
- manager reference is valid where supplied;
- portal role exists;
- duplicate employee records within the same upload are rejected.

### Layer 4 — Persistence Validation

Database constraints provide the final protection against race conditions or unexpected duplicates.

---

## 11. Duplicate Handling

Duplicate detection must consider both:

1. duplicates inside the uploaded file; and
2. employees already present in the database.

The implementation must follow the behaviour defined by the approved spec for existing employees.

The plan does not assume that an existing employee should automatically be overwritten.

If the specification does not explicitly define whether existing employees are:

- rejected;
- updated; or
- skipped,

that is a business decision and must be resolved before implementation of that branch of the importer.

---

## 12. Import Processing Strategy

For the assessment implementation, import processing will be synchronous unless the approved specification or expected data volume requires otherwise.

The sequence is:

```text
Receive File
    ↓
Validate File
    ↓
Parse Rows
    ↓
Normalise Values
    ↓
Validate Rows
    ↓
Resolve Reference Data
    ↓
Persist Valid Records
    ↓
Generate Import Summary
    ↓
Return Response
```

A separate asynchronous queue is deliberately not introduced for the initial implementation because no requirement currently establishes a volume or processing-time need that justifies additional infrastructure.

If future import volumes make synchronous processing unsuitable, the design can evolve to an asynchronous import-job model through a separately reviewed plan/ADR.

---

## 13. Transaction Strategy

Persistence must prevent partially written employee records.

For each employee record, all dependent writes required to establish that employee are treated as one atomic unit.

Example:

```text
BEGIN

create/update employee
assign organisational references
assign portal role

COMMIT
```

If one of the required writes fails:

```text
ROLLBACK
```

The exact batch-level behaviour—whether one invalid row rejects the complete import or valid rows may still succeed—must follow the approved `employee-data-import.spec.md`.

The implementation must not invent a different partial-success policy at coding time.

---

## 14. API Integration

The import feature exposes an authenticated backend endpoint corresponding to the API contract defined in the feature specification.

Logical interaction:

```text
POST /api/employees/import
Content-Type: multipart/form-data
```

The endpoint delegates parsing and validation to the application/service layer rather than performing import logic directly in the controller.

The response should follow the contract defined by the spec and provide enough information for the portal to distinguish:

- successful import;
- validation failure;
- partial result, if the approved spec permits partial success;
- malformed file;
- unauthorised/forbidden request;
- unexpected processing failure.

The Plan does not redefine payload shapes or HTTP status codes already established in the approved spec.

Template download uses `GET /api/v1/admin/employees/import-template`, requires the same authentication and `employee.import` permission, and returns an attachment without accessing employee records.

---

## 15. Authentication and Authorisation

The import endpoint must use the portal's existing authentication mechanism.

Only the role or roles authorised by the approved specification may perform employee imports.

Example request path:

```text
Authenticated User
      ↓
Authentication Middleware
      ↓
Role / Permission Check
      ↓
Employee Import API
```

A normal employee must not gain employee-master-data administration privileges through this feature.

Frontend route hiding is not considered sufficient authorisation; the backend endpoint must enforce permissions independently.

---

## 16. Security Considerations

Employee import data may contain personally identifiable information.

Security controls include:

- authentication required for all import operations;
- server-side authorisation;
- no employee import endpoint exposed anonymously;
- uploaded files treated as untrusted input;
- validate extension/content before parsing;
- enforce file-size and row-count limits;
- reject unexpected columns where required by the specification;
- prevent spreadsheet content from being interpreted as executable input;
- parameterised database access only;
- no raw uploaded employee file written to application logs;
- no sensitive employee rows written to debug/error logs;
- no credentials, tokens or secrets stored in import files;
- downloaded templates contain fictional example values only and never query or embed live employee data;
- errors returned to the UI must not expose stack traces or database internals;
- temporary processing files, if required by the selected library, must be removed after processing.

Import audit information should contain operational metadata rather than copies of employee PII wherever possible.

---

## 17. Failure Handling

### Invalid File

Examples:

- unsupported file type;
- corrupt file;
- incorrect columns;
- missing required headers.

Result:

- import is not processed;
- client receives a controlled validation response.

### Invalid Employee Row

The importer identifies:

- row number;
- affected field;
- validation reason,

without exposing unnecessary internal implementation information.

### Invalid Reference Data

If an employee references a department, location, role or job position that cannot be resolved:

- that employee record must not be persisted as if the reference were valid;
- the error is returned according to the import-result contract.

### Duplicate Employee

Handled according to the approved duplicate policy.

### Database Failure

If persistence fails:

- affected transaction is rolled back;
- error is logged using safe operational metadata;
- the client receives a controlled server error;
- no partially persisted employee identity should remain.

### Unexpected Parser Failure

The application catches the failure, cleans temporary resources and returns the standard import failure response.

---

## 18. Observability and Audit

The application may log operational information such as:

```text
import_started
import_completed
import_failed
total_rows
successful_rows
failed_rows
processing_duration
initiated_by_user_id
```

Logs must not include the complete uploaded file or full employee records.

If an import audit table is required, the logical structure may be:

```text
employee_imports
----------------
id
initiated_by
file_name
total_rows
successful_rows
failed_rows
status
started_at
completed_at
```

`file_name` should be retained only if permitted by the project's data-handling rules.

Row-level PII is not required for the audit record.

---

## 19. Testing Approach

Implementation follows the project's test-first rule.

Tests are written from the approved spec-derived test cases before production implementation.

The sequence is:

```text
Spec AC / UT
     ↓
Generate Tests
     ↓
Run Tests → RED
     ↓
Implement Small Increment
     ↓
Run Tests → GREEN
     ↓
Refactor
```

Test coverage should include:

- authorised import;
- unauthorised/forbidden import;
- valid employee data;
- malformed file;
- missing required fields;
- duplicate employee identifier;
- duplicate email where applicable;
- unknown department;
- unknown location;
- unknown job position;
- invalid manager;
- invalid role;
- persistence rollback;
- unexpected parser/database failure;
- no sensitive employee data written to logs.

Expanded volume and integration scenarios belong in:

`.ai-context/test_cases/employee-data-import.test_cases.md`

---

## Rate-Limit Decision

Constitution §5 requires every new or changed endpoint to carry an explicit rate-limit decision in its plan.

**None** beyond the existing file-size and row limits. The payload is bounded, only the `SUPER_ADMIN` role may call it, and the import is synchronous and atomic, so there is no unbounded caller to limit.

Recorded as a decision, not an omission; the project-wide table is `.ai-context/api-contracts.md` §7. If a limiter is ever needed it would be shared and Redis-backed, which constitution §1 permits for rate limiting.

---

## 20. Constitution Check

- [x] Implementation remains test-first.
- [x] Tests are derived from the approved specification.
- [x] PostgreSQL remains the system of record.
- [x] No new datastore is introduced.
- [x] No new microservice is introduced.
- [x] Existing authentication and authorisation mechanisms are reused.
- [x] Employee PII must not be written to application logs.
- [x] Uploaded files are treated as untrusted input.
- [x] No secrets or credentials are stored in specs, plans, prompts or import data.
- [x] Architecture and data-model decisions are documented before implementation.
- [x] Implementation will proceed task-by-task rather than through a single mega-prompt.

---

## 21. Architecture Documentation Update

This plan introduces concrete employee/master-data relationships required by the Internal Transfer journey.

After plan review, `.ai-context/architecture.md` must be updated with the final approved version of:

- employee entity;
- department relationship;
- location relationship;
- job-position relationship;
- manager self-reference;
- employee-role mapping;
- database constraints;
- relevant indexes;
- employee import integration flow.

The architecture document should contain the consolidated system model rather than copying the entire feature plan.

---

## 22. ADR Assessment

### No ADR Required Initially

The current approach uses:

- the existing application;
- the existing PostgreSQL datastore;
- the existing authentication model;
- normal request/response processing.

These choices do not introduce a significant architectural deviation.

### Potential ADR Trigger

An ADR should be created if implementation requires a significant change such as:

- introducing asynchronous file processing through a queue;
- introducing object storage for uploaded employee files;
- introducing a new identity service;
- introducing another datastore;
- retaining source files for audit/compliance;
- supporting extremely large imports requiring a batch-processing architecture.

Those decisions should not be made implicitly inside implementation code.

---

## 23. Explicitly Deferred

The following are not introduced as part of this plan unless explicitly required by the approved spec:

- employee self-registration;
- employee self-service account creation;
- manual employee CRUD administration beyond the import capability;
- automatic creation of unknown departments;
- automatic creation of unknown locations;
- automatic creation of unknown job positions;
- employee termination/offboarding workflow;
- historical organisational-change management;
- transfer approval logic;
- transfer request creation;
- downstream Payroll/IT/Facilities orchestration;
- notification processing;
- external HRMS integration;
- asynchronous high-volume import infrastructure;
- long-term storage of uploaded employee files.

These concerns belong to separate features or future requirements.

---

## 24. Sequencing

1. Establish employee and organisational reference-data persistence required by the approved spec.
2. Add required database constraints and indexes.
3. Implement employee-import file parser.
4. Implement structural and row-level validation.
5. Implement organisational/reference-data resolution.
6. Implement employee duplicate-detection rules.
7. Implement transactional employee persistence and role assignment.
8. Implement the authenticated and authorised employee-import API.
9. Implement the authenticated and authorised template-download API.
10. Implement the frontend import UI, template download, and result/error presentation.
11. Add safe operational logging and import audit metadata where required.
12. Execute spec-derived RED → GREEN tests.
13. Run integration, security and failure-path validation.
14. Update `.ai-context/architecture.md` with the final approved data model and import flow.
15. Update `employee-data-import.tasks.md` with the template follow-on task.

---

## 25. Dependencies

The implementation depends on:

- approved `employee-data-import.spec.md`;
- project authentication mechanism;
- role/permission model;
- PostgreSQL availability;
- department/business-unit reference data;
- location reference data;
- job-position/role reference data;
- the agreed employee-import file template.

The downstream Internal Transfer features depend on successfully imported employee/master data being available.

---

---

# Revision R2 — Organisational Mapping Columns (2026-09-18)

Derived from .ai-context/specs/employee-data-import.spec.md v1.4 and
.ai-context/specs/employee-organisation-mapping.spec.md.

## What changed

The workbook carries three further columns — Assigned HR Employee ID,
Assigned HRVP Employee ID and Portal Roles — and the import validates the **relationships**
between rows, not only the rows themselves.

The import's own technical design is unchanged: one canonical column definition shared by parser,
validator and template; validation before any persistence; a single atomic transaction; bounded
in-memory upload; audit events carrying no employee data.

## Technical delta

| Area | Delta |
|---|---|
| Column definition | Three headers appended to the canonical list. Parser, validator and template pick them up from that one definition, so none of them can drift. |
| Parser | A blank HRVP cell becomes 
ull, matching the existing treatment of a blank manager. A blank Assigned HR stays an empty string and is caught by the validator, because it is an error rather than an absence. |
| Row validation | Assigned HR Employee ID required; portal roles checked against an allow-list; a row granting HR or HRVP must supply a manager. |
| Reference resolution | Widened from "managers" to "every referenced employee, with their roles", plus the HR mappings already stored and the ids of every importable role. Still one batch of queries. |
| Reference validation | Added: HR and HRVP resolution and role checks, HR-assignment consistency within the file and against the store, and reporting-cycle detection. |
| Persistence | Roles are granted per declared role rather than a single fixed EMPLOYEE. The Assigned HR is written once per department-and-location scope into department_hr_assignments, and never onto an employee row. |
| Template | Five example rows forming a self-consistent organisation, plus a Column Rules sheet. Still fictional data only, no formulas, no macros. |
| Limits | Unchanged: 10,000 rows, 10 MiB, both server-configurable. |

## Why the HR column does not become an employee column

The Assigned HR describes a department and location, not an employee. Writing it onto 500 employee
rows would let two rows of the same scope disagree, and would make re-mapping a department a bulk
update. The import therefore treats the column as a **declaration about a scope**: it validates that
every row of a scope declares the same HR, then writes that scope's mapping once. ADR-0003 D1.

## Ordering inside the transaction

```text
BEGIN
  insert every employee            employees first, so row order cannot affect resolution
  link managers, grant roles       per row
  upsert HR mapping                once per (department, location)
  upsert HRVP mapping              once per department
COMMIT                             deferred HR-mapping trigger evaluated here
```

The deferred constraint trigger introduced by employee-organisation-mapping is what makes this
ordering safe: "an HR user has a reporting manager" is checked once at commit, so employees, manager
links and role grants may be written in any order within the transaction.

## Failure handling delta

Every new rule is a 422 with row and field, and imports nothing — identical to the existing
validation failures. ON CONFLICT DO NOTHING on the HR-mapping upserts makes a re-run harmless; a
*contradicting* mapping was already rejected by validation, so DO NOTHING never silently discards
a real change.

## Sample dataset

A 500-record sample workbook is generated by 
pm run sample:employees -w apps/api, which reads its
own output back through the production parser and validator and fails on a single error. The
committed artefact is re-checked by src/sample-employees.test.ts on every run. Detail:
employee-organisation-mapping.plan.md §10.

## Testing delta

New RED-first coverage for each rule above, plus two integration tests that run the **generated
template** and the **committed sample dataset** through the real parser and validator rather than
re-stating the rules.