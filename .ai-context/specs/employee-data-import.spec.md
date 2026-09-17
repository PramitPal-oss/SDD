# Spec: Employee Data Import

## Spec ID

`employee-data-import`

## Status

Approved v1.3 — access bound to the `SUPER_ADMIN` role 2026-09-17 (v1.2: downloadable template, 2026-08-27)

## Linked BRD

`.ai-context/BRD.md`

Related business context: Employee Internal Transfer Digital Journey.

---

## Intent

Provide an administrative employee-data import capability for the One-Point Employee Portal so that authorised administrators can load the employee and organisational data required by the Internal Transfer journey before employees use the transfer functionality.

The import will accept a structured Excel file containing employee information and organisational references, validate the uploaded records, reject invalid data without partially importing the file, and persist valid employee records for use by authentication/authorisation and the Internal Transfer workflow.

This capability supports the Internal Transfer journey; it is not an employee self-registration mechanism.

---

## Context

### Business Context

The Internal Transfer journey assumes that the portal can identify:

- the employee,
- the employee's current manager,
- the employee's current department/business unit,
- the employee's current location,
- the employee's current role/job position,
- and other organisational information required during transfer processing.

The assessment requirement starts from an employee using the existing One-Point Employee Portal and does not define an employee-registration journey.

For this assessment, employee/master data will therefore be provisioned through an administrative Excel import instead of employee self-registration.

### Builds On

- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/BRD.md`
- `.ai-context/specs/portal-authentication.spec.md` — supplies the authenticated identity and the
  `SUPER_ADMIN` role that holds `employee.import`

### Enables

- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-progress-tracking.spec.md`

---

# Functional Requirements

The system shall allow an authorised administrator to upload an Excel file containing employee records.

The employee import screen shall allow the same authorised administrator to download a standard `.xlsx` template containing the exact supported headers and one clearly fictional example row. The template shall not contain live employee data, credentials, tokens, formulas, macros, or executable content.

Each employee record shall contain sufficient information for the portal to establish the employee's identity and organisational context.

## Required Employee Fields

| Field | Required | Description |
|---|---|---|
| Employee ID | Yes | Organisation-assigned unique employee identifier |
| First Name | Yes | Employee first name |
| Last Name | Yes | Employee last name |
| Email | Yes | Employee corporate email address |
| Manager Employee ID | Conditional | Employee ID of the employee's reporting manager |
| Department / Business Unit | Yes | Employee's current organisational unit |
| Location | Yes | Employee's current work location |
| Role / Job Position | Yes | Employee's current role/job position |
| Employment Status | Yes | Current employment status |

`Manager Employee ID` may be empty only where the employee legitimately has no reporting manager according to organisational data.

---

# Import Behaviour

The administrator shall:

1. Select an Excel file.
2. Upload the file through the portal.
3. Have the file validated before employee records are persisted.
4. Receive a validation result.
5. Correct the source file and upload it again when validation fails.
6. Receive confirmation when the complete file has been imported successfully.

The import shall be treated as a single logical operation.

If validation errors exist in the uploaded file, employee records from that upload shall not be partially persisted.

---

# Validation Rules

The system shall validate at minimum:

- required columns are present,
- required values are populated,
- Employee ID is valid and unique within the uploaded file,
- corporate email is valid,
- email is unique within the uploaded file,
- referenced manager exists either in the existing employee dataset or in the uploaded dataset,
- department/business unit is valid,
- location is valid,
- role/job position is valid,
- employment status contains an allowed value.

Validation failures shall identify the affected row and field where possible so that the administrator can correct the source data.

---

# API Contract

## employee-data-import.API01 — `POST /api/v1/admin/employees/import`

Uploads an employee Excel file for validation and import.

### Request

Content type:

`multipart/form-data`

| Field | Type | Required | Description |
|---|---|---|---|
| file | `.xlsx` file | Yes | Employee import workbook |

### Success Response — `200 OK`

```json
{
  "success": true,
  "message": "Employee data imported successfully",
  "summary": {
    "totalRows": 100,
    "importedRows": 100,
    "failedRows": 0
  }
}
```

### Validation Failure — `422 Unprocessable Entity`

```json
{
  "success": false,
  "message": "Employee import validation failed",
  "summary": {
    "totalRows": 100,
    "importedRows": 0,
    "failedRows": 2
  },
  "errors": [
    {
      "row": 14,
      "field": "email",
      "code": "INVALID_EMAIL",
      "message": "Corporate email format is invalid"
    }
  ]
}
```

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 400 | File missing or unsupported file format | Validation error |
| 401 | User is not authenticated | Authentication error |
| 403 | Authenticated user is not authorised to import employee data | Authorisation error |
| 413 | File exceeds configured upload limit | File-size error |
| 422 | Employee data fails business validation | Row/field validation details returned |
| 500 | Unexpected import failure | Generic server error without exposing sensitive implementation details |

---

## employee-data-import.API02 — `GET /api/v1/admin/employees/import-template`

Downloads the standard employee import workbook.

### Request

No request body. Authentication and the `employee.import` permission are required.

### Success Response — `200 OK`

- Content type: `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet`
- Content disposition: attachment named `employee-import-template.xlsx`
- Workbook content: the mandatory API01 headers and one fictional example row.

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 401 | User is not authenticated | Authentication error |
| 403 | User lacks `employee.import` | Authorisation error |
| 500 | Template generation fails | Generic server error without internal details |

---

# Acceptance Criteria

## employee-data-import.AC1 — Authorised Employee Import

**Given** an authenticated user with employee-import permission  
**When** the user opens the employee import functionality  
**Then** the system shall allow the user to select and upload a supported employee Excel file.

---

## employee-data-import.AC2 — Access Restriction

**Given** an authenticated user without employee-import permission  
**When** the user attempts to access or invoke employee import  
**Then** the system shall deny the operation and shall not modify employee data.

The `employee.import` permission is held only by the `SUPER_ADMIN` role (BR-027, BUS-RULE-025).
Employee, Manager and HR users therefore hold no route to this capability, and the denial is
enforced by the backend regardless of what the interface presented.

---

## employee-data-import.AC3 — Mandatory Column Validation

**Given** an uploaded employee Excel file  
**When** one or more mandatory columns are missing  
**Then** the system shall reject the import and identify the missing columns.

---

## employee-data-import.AC4 — Mandatory Field Validation

**Given** an uploaded employee Excel file containing employee rows  
**When** a required employee value is missing  
**Then** the system shall reject the import and identify the affected row and field.

---

## employee-data-import.AC5 — Employee Identity Validation

**Given** an uploaded employee Excel file  
**When** duplicate Employee IDs or duplicate employee emails exist within the file  
**Then** the system shall reject the import and identify the conflicting records.

---

## employee-data-import.AC6 — Organisational Reference Validation

**Given** an uploaded employee record containing department, location, role and manager references  
**When** any required organisational reference cannot be resolved against allowed organisational data or the uploaded dataset  
**Then** the system shall reject the import and identify the invalid reference.

---

## employee-data-import.AC7 — Atomic Import

**Given** an uploaded file containing both valid and invalid employee rows  
**When** validation completes  
**Then** the system shall import zero employee records from that upload and return the validation failures.

---

## employee-data-import.AC8 — Successful Import

**Given** an authorised administrator uploads an Excel file where all employee records pass validation  
**When** import processing completes  
**Then** all employee records shall be persisted and the system shall return the number of successfully imported records.

---

## employee-data-import.AC9 — Imported Employee Availability

**Given** an employee has been successfully imported  
**When** portal functionality requests that employee's organisational information  
**Then** the employee's current department/business unit, location, role/job position and manager relationship shall be available for use by the Internal Transfer journey.

---

## employee-data-import.AC10 — Import Failure Safety

**Given** an unexpected technical failure occurs while processing an employee import  
**When** the import cannot complete successfully  
**Then** the system shall not leave a partially imported dataset and shall return a safe failure response without exposing secrets or sensitive implementation information.

---

## employee-data-import.AC11 — Download Standard Import Template

**Given** an authenticated user with employee-import permission

**When** the user selects the template-download action

**Then** the system shall download an `.xlsx` workbook containing the supported employee-import headers and fictional example data only.

**Given** a user without employee-import permission

**When** the user invokes the template endpoint

**Then** the system shall deny the request and return no workbook.

---

# Spec-Derived Unit Test Cases

| Test ID | Maps to AC | Scenario | Expected Result |
|---|---|---|---|
| employee-data-import.UT01 | AC1 | Authorised administrator uploads valid `.xlsx` file | Upload is accepted |
| employee-data-import.UT02 | AC2 | User without import permission invokes import API | Request rejected; employee data unchanged |
| employee-data-import.UT02a | AC2 | `EMPLOYEE`, `MANAGER` or `HR` session invokes the import API directly | `403`; employee data unchanged |
| employee-data-import.UT02b | AC2 | `SUPER_ADMIN` session invokes the import API | Request authorised |
| employee-data-import.UT03 | AC3 | Workbook does not contain Employee ID column | Import rejected with missing-column error |
| employee-data-import.UT04 | AC4 | Employee row has no corporate email | Import rejected with row and field information |
| employee-data-import.UT05 | AC5 | Two rows contain same Employee ID | Import rejected with duplicate error |
| employee-data-import.UT06 | AC5 | Two rows contain same email | Import rejected with duplicate error |
| employee-data-import.UT07 | AC6 | Employee references unknown department | Import rejected with invalid-reference error |
| employee-data-import.UT08 | AC6 | Manager ID cannot be resolved | Import rejected with invalid-manager error |
| employee-data-import.UT09 | AC7 | 99 valid rows and 1 invalid row uploaded | Zero rows imported |
| employee-data-import.UT10 | AC8 | 100 valid employee rows uploaded | 100 records persisted |
| employee-data-import.UT11 | AC9 | Successfully imported employee is retrieved | Organisational context is available |
| employee-data-import.UT12 | AC10 | Persistence fails during import | Transaction rolled back and safe error returned |
| employee-data-import.UT13 | AC11 | Authorised user downloads standard template | Valid `.xlsx` with exact headers and fictional example row is returned |

---

# Explicitly Out of Scope

The following are not part of this specification:

- employee self-registration,
- employee login/authentication implementation,
- password creation or password reset,
- external identity-provider provisioning,
- manual creation of individual employees through this feature,
- employee transfer request creation,
- manager transfer confirmation,
- HR transfer validation,
- Payroll fulfilment,
- IT fulfilment,
- Facilities fulfilment,
- employee transfer status tracking,
- modification of organisational master-data definitions through the employee import screen.

Those capabilities are existing platform responsibilities or are covered by separate feature specifications.

---

# Security Requirements

- Only authenticated and explicitly authorised users may perform employee imports.
- Employee import files shall be treated as untrusted input.
- File type and configured file-size limits shall be validated server-side.
- Uploaded content shall be validated before persistence.
- Import processing shall not execute workbook macros or embedded executable content.
- Employee data shall not be written to application logs unnecessarily.
- Secrets, credentials, authentication tokens and live employee data shall never be included in downloaded/uploaded templates, validation messages or logs.
- Validation responses shall expose only the information necessary to correct the uploaded file.
- Import operations shall be auditable without logging sensitive employee data.

---

# Non-Functional Constraints

The implementation shall comply with `.ai-context/constitution.md`.

In particular:

- test-first development is mandatory;
- no secrets or sensitive employee data may be exposed through logs;
- PostgreSQL remains the system of record;
- backend implementation shall follow the approved project architecture;
- frontend implementation shall follow the approved React/TypeScript architecture;
- no new datastore or major architectural component shall be introduced without the required architectural review/ADR;
- failure handling must prevent partial or inconsistent employee datasets.

---

# Dependencies

This feature depends on:

- an authenticated identity, from either the hosting portal's authentication adapter or portal
  session authentication (`.ai-context/specs/portal-authentication.spec.md`);
- portal authorisation/role model;
- organisational department/business-unit master data;
- location master data;
- role/job-position master data;
- PostgreSQL persistence;
- employee organisational-data model defined by the project architecture.

---

# Gate 1 Decisions

Approved for the initial implementation on 2026-08-27:

1. Access is granted by the dedicated `employee.import` portal permission; it is not inferred from a broad role name. Amended 2026-09-17: that permission is carried by the `SUPER_ADMIN` role through the persisted `role_permissions` mapping, replacing the previous `DEV_AUTH_PERMISSIONS` environment variable, which granted it to every actor.
2. A workbook may contain at most 10,000 employee rows. The value is server-configurable through `EMPLOYEE_IMPORT_MAX_ROWS`.
3. A workbook may be at most 10 MiB. The value is server-configurable through `EMPLOYEE_IMPORT_MAX_FILE_BYTES`.
4. An Employee ID already present in PostgreSQL rejects the complete import.
5. Existing employees are not updated by this feature, so no imported fields are updateable.
6. Allowed employment statuses are `ACTIVE`, `INACTIVE`, and `ON_LEAVE`.
7. Manager Employee ID is required for employees who report to a manager. A blank value explicitly represents a legitimate top-level employee. A supplied manager must resolve and an employee cannot manage themself.
8. A downloadable standard import template is included. It uses the exact supported headers and fictional example data only.

---

# Traceability

| Requirement Area | Acceptance Criteria |
|---|---|
| Administrative employee provisioning | AC1, AC2 |
| Input validation | AC3, AC4, AC5 |
| Organisational integrity | AC6 |
| Import consistency | AC7, AC10 |
| Employee persistence | AC8 |
| Internal Transfer dependency | AC9 |
| Standard import template | AC11 |
