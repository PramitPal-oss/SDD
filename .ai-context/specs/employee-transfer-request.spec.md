# Spec: Employee Transfer Request

## Spec ID

`employee-transfer-request`

## Status

Approved v1.1 — Gate 1 decisions resolved 2026-09-16

## Linked BRD

`.ai-context/BRD.md`

Related business requirement: Employee Internal Transfer Digital Journey.

---

## Intent

Enable an authenticated employee to initiate an Internal Transfer Request from the One-Point Employee Portal by selecting a proposed department/business unit, location, and role/job position, providing an effective date and optional reason, and submitting the request for processing.

Once successfully submitted, the system shall create a uniquely identifiable transfer request associated with the employee and begin the Internal Transfer workflow.

---

## Context

The One-Point Employee Portal already provides employees access to organisational services.

The Internal Transfer journey introduces a single digital process so that an employee does not need to coordinate separately with Manager, HR, Payroll, IT and Facilities.

This specification covers only the employee's creation and submission of an Internal Transfer Request.

Approval processing, downstream fulfilment and consolidated progress tracking are covered by separate specifications.

### Builds On

- `.ai-context/constitution.md`
- `.ai-context/project_context.md`
- `.ai-context/architecture.md`
- `.ai-context/BRD.md`
- `.ai-context/specs/employee-data-import.spec.md`

### Related Specs

- `.ai-context/specs/transfer-approval-workflow.spec.md`
- `.ai-context/specs/transfer-downstream-fulfilment.spec.md`
- `.ai-context/specs/transfer-progress-tracking.spec.md`

---

# Functional Requirements

An authenticated employee shall be able to initiate an Internal Transfer Request from the One-Point Employee Portal.

The employee shall provide:

| Field | Required | Description |
|---|---|---|
| Proposed Department / Business Unit | Yes | Organisational unit to which the employee proposes to transfer |
| Proposed Location | Yes | Location to which the employee proposes to transfer |
| Proposed Role / Job Position | Yes | Proposed role/job position |
| Effective Date | Yes | Proposed date from which the transfer should become effective |
| Reason | No | Employee-provided reason for requesting the transfer |

The employee identity shall be determined from the authenticated portal session and shall not be manually selectable or supplied as another employee identity by the client.

---

# Transfer Request Submission

When the employee submits a valid transfer request, the system shall:

1. identify the authenticated employee;
2. validate the submitted transfer information;
3. validate that the employee is eligible to create a new transfer request;
4. create a unique transfer request;
5. associate the request with the employee;
6. record the employee's current organisational information;
7. record the proposed organisational information;
8. set the initial request status to `Submitted`;
9. record the submission timestamp;
10. make the request available to the subsequent approval workflow.

---

# Business Rules

## BR1 — Authenticated Employee

Only an authenticated employee may submit an Internal Transfer Request.

The employee represented by the request must be derived from the authenticated identity.

---

## BR2 — Required Transfer Information

The following information is mandatory:

- proposed department/business unit;
- proposed location;
- proposed role/job position;
- effective date.

Reason is optional.

---

## BR3 — Effective Date

The effective date must represent a future date at the time the request is submitted.

The exact minimum lead-time rule, if any, remains an open business decision.

---

## BR4 — Active Transfer Request

An employee shall not have more than one active Internal Transfer Request at the same time.

The exact statuses considered `active` shall be confirmed as part of the workflow specification.

---

## BR5 — Current Organisational Snapshot

The system shall preserve the employee's relevant organisational information as it existed when the transfer request was submitted.

At minimum this includes:

- current department/business unit;
- current location;
- current role/job position;
- current manager relationship where applicable.

This prevents later organisational-data changes from changing the historical meaning of an already-submitted request.

---

## BR6 — Proposed Organisational References

The selected proposed department/business unit, location and role/job position must correspond to valid organisational reference data available to the portal.

---

## BR7 — Initial Status

A successfully submitted request shall initially have the status:

`Submitted`

Subsequent state transitions are owned by the Transfer Approval Workflow specification.

---

# API Contract

## employee-transfer-request.API01 — `GET /api/v1/internal-transfers/options`

Returns the organisational reference data required to create an Internal Transfer Request.

### Success Response — `200 OK`

```json
{
  "departments": [
    {
      "id": "dept-001",
      "name": "Engineering"
    }
  ],
  "locations": [
    {
      "id": "loc-001",
      "name": "Bengaluru"
    }
  ],
  "jobPositions": [
    {
      "id": "role-001",
      "name": "Senior Software Engineer"
    }
  ]
}
```

### Exceptions

| Code | Condition | Response |
|---|---|---|
| 401 | User is not authenticated | Authentication error |
| 403 | User is not permitted to use the Internal Transfer journey | Authorisation error |
| 500 | Reference data cannot be retrieved | Safe generic server error |

---

## employee-transfer-request.API02 — `POST /api/v1/internal-transfers`

Creates an Internal Transfer Request for the authenticated employee.

### Request Payload

```json
{
  "proposedDepartmentId": "dept-002",
  "proposedLocationId": "loc-002",
  "proposedJobPositionId": "role-003",
  "effectiveDate": "2026-10-01",
  "reason": "Career growth opportunity"
}
```

`reason` is optional.

Employee ID is deliberately not accepted in the request payload.

### Success Response — `201 Created`

```json
{
  "requestId": "TRF-000001",
  "status": "Submitted",
  "submittedAt": "2026-08-24T11:00:00Z",
  "message": "Internal transfer request submitted successfully"
}
```

### Validation Failure — `400 Bad Request`

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Transfer request contains invalid data",
  "errors": [
    {
      "field": "effectiveDate",
      "message": "Effective date must be a future date"
    }
  ]
}
```

### Active Request Conflict — `409 Conflict`

```json
{
  "code": "ACTIVE_TRANSFER_EXISTS",
  "message": "An active internal transfer request already exists"
}
```

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 400 | Required data missing or invalid | Field-level validation errors |
| 401 | Employee is not authenticated | Authentication error |
| 403 | Employee is not eligible/authorised to initiate transfer | Authorisation error |
| 404 | Selected organisational reference does not exist | Reference validation error |
| 409 | Employee already has an active transfer request | Active-request conflict |
| 500 | Unexpected request-creation failure | Safe generic server error |

---

# Acceptance Criteria

## employee-transfer-request.AC1 — Access Transfer Request

**Given** an authenticated employee is permitted to use the Internal Transfer journey  
**When** the employee opens the Internal Transfer Request functionality  
**Then** the system shall allow the employee to begin creating a transfer request.

---

## employee-transfer-request.AC2 — Display Transfer Options

**Given** an authenticated employee is creating an Internal Transfer Request  
**When** the transfer form is loaded  
**Then** the employee shall be able to select a proposed department/business unit, proposed location and proposed role/job position from available organisational reference data.

---

## employee-transfer-request.AC3 — Capture Effective Date

**Given** an employee is creating an Internal Transfer Request  
**When** the employee provides an effective date  
**Then** the system shall require the effective date to be a valid future date according to the applicable business rule.

---

## employee-transfer-request.AC4 — Optional Transfer Reason

**Given** an employee is creating an Internal Transfer Request  
**When** the employee does not provide a transfer reason  
**Then** the employee shall still be permitted to submit the request provided all mandatory information is valid.

---

## employee-transfer-request.AC5 — Mandatory Field Validation

**Given** an employee is creating an Internal Transfer Request  
**When** the employee attempts to submit the request without one or more mandatory fields  
**Then** the system shall reject submission and identify the fields requiring correction.

---

## employee-transfer-request.AC6 — Organisational Reference Validation

**Given** an employee submits a transfer request  
**When** any proposed department/business unit, location or role/job-position reference is invalid or no longer available  
**Then** the system shall reject the request and shall not create a transfer record.

---

## employee-transfer-request.AC7 — Prevent Duplicate Active Transfer

**Given** an employee already has an active Internal Transfer Request  
**When** the employee attempts to submit another Internal Transfer Request  
**Then** the system shall reject the new request and inform the employee that an active request already exists.

---

## employee-transfer-request.AC8 — Employee Identity Protection

**Given** an authenticated employee submits an Internal Transfer Request  
**When** the request is processed  
**Then** the system shall associate the request with the authenticated employee and shall not allow the client to submit the request on behalf of another employee through manipulation of the request payload.

---

## employee-transfer-request.AC9 — Successful Submission

**Given** an authenticated employee has no existing active transfer request and has provided valid mandatory transfer information  
**When** the employee submits the request  
**Then** the system shall create exactly one uniquely identifiable Internal Transfer Request associated with that employee and return confirmation of successful submission.

---

## employee-transfer-request.AC10 — Initial Request Status

**Given** a valid Internal Transfer Request has been successfully created  
**When** creation completes  
**Then** the request shall have an initial status of `Submitted` and shall be available to the Transfer Approval Workflow.

---

## employee-transfer-request.AC11 — Preserve Submission Snapshot

**Given** an employee submits a valid Internal Transfer Request  
**When** the request is persisted  
**Then** the system shall preserve the employee's relevant current organisational information together with the proposed transfer information so that later changes to employee master data do not alter the originally submitted request.

---

## employee-transfer-request.AC12 — Submission Failure Consistency

**Given** a technical failure occurs while creating an Internal Transfer Request  
**When** request creation cannot complete  
**Then** the system shall not leave a partially created transfer request and shall return a safe failure response.

---

# Spec-Derived Unit Test Cases

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| employee-transfer-request.UT01 | AC1 | Authenticated eligible employee accesses transfer creation | Creation functionality is available |
| employee-transfer-request.UT02 | AC2 | Transfer form loads successfully | Department, location and job-position options are returned |
| employee-transfer-request.UT03 | AC3 | Employee submits a past effective date | Submission rejected |
| employee-transfer-request.UT04 | AC4 | Valid request submitted without reason | Request accepted |
| employee-transfer-request.UT05 | AC5 | Department is missing | Submission rejected with department validation |
| employee-transfer-request.UT06 | AC5 | Effective date is missing | Submission rejected with effective-date validation |
| employee-transfer-request.UT07 | AC6 | Submitted department ID does not exist | Request not created |
| employee-transfer-request.UT08 | AC7 | Employee with active request submits another | `409` returned and no new request created |
| employee-transfer-request.UT09 | AC8 | Client attempts to supply/manipulate employee identity | Authenticated identity remains authoritative |
| employee-transfer-request.UT10 | AC9 | Employee submits complete valid request | Exactly one request is created |
| employee-transfer-request.UT11 | AC10 | Valid request creation completes | Status is `Submitted` |
| employee-transfer-request.UT12 | AC11 | Employee master data changes after submission | Submitted request retains original organisational snapshot |
| employee-transfer-request.UT13 | AC12 | Persistence fails during request creation | No partial transfer request remains |

---

# Explicitly Out of Scope

This specification does not define:

- employee registration;
- employee-data import;
- authentication implementation;
- manager approval/confirmation behaviour;
- HR eligibility validation;
- Payroll fulfilment;
- IT access provisioning/removal;
- Facilities activities;
- transfer completion logic;
- consolidated progress/status presentation;
- transfer cancellation;
- modification of a submitted transfer request;
- transfer rejection behaviour unless defined by the approval-workflow specification;
- organisational master-data administration.

---

# Security Requirements

- Employee identity must come from the authenticated server-side identity context.
- The client must not be trusted to identify which employee is submitting the request.
- Submitted organisational identifiers must be validated server-side.
- Authorisation must be enforced server-side.
- Input must be validated before persistence.
- Transfer reasons and employee organisational information must not be unnecessarily written to application logs.
- Error responses must not expose database details, stack traces, credentials or other sensitive implementation information.
- Request creation shall be protected against accidental duplicate persistence caused by repeated processing where technically applicable.

---

# Non-Functional Constraints

Implementation shall comply with `.ai-context/constitution.md`.

In particular:

- tests shall be written before implementation;
- PostgreSQL remains the system of record;
- no new datastore shall be introduced without the required architectural decision;
- sensitive employee information shall not be exposed through logs;
- existing project authentication and authorisation mechanisms shall be reused;
- API and frontend implementation shall follow the existing project architecture and coding standards.

---

# Dependencies

This feature depends on:

- authenticated employee identity;
- employee organisational data;
- department/business-unit master data;
- location master data;
- role/job-position master data;
- manager relationship data;
- PostgreSQL;
- subsequent Transfer Approval Workflow processing.

---

# Gate 1 Decisions

Approved for implementation on 2026-09-16. Each decision records the business source it was derived from.

1. **Eligibility.** An employee may initiate a transfer only when `Employment Status = ACTIVE`. Derived from BRD §11.1 (Employment Status is mandatory master data) and AS-007.
2. **Effective-date lead time.** None. The effective date must be today or later, exactly as BUS-RULE-007 states. No minimum lead time is introduced.
3. **`Active` statuses.** A request blocks a new submission while its status is any of `SUBMITTED`, `PENDING_MANAGER_APPROVAL`, `PENDING_HR_APPROVAL`, `APPROVED`, `IN_PROGRESS`. `COMPLETED` and `REJECTED` are terminal and do not block. Derived from BUS-RULE-011 / AS-012.
4. **Same department, different location or role.** Allowed. No BRD rule prohibits it.
5. **Same location, different department or role.** Allowed. No BRD rule prohibits it.
6. **Combination constraints.** None. Any active department / location / job-position combination from organisational reference data is selectable. Organisation-structure administration is BRD-out-of-scope, so no constraint matrix is introduced.
7. **Cancellation after submission.** Not supported. BRD §15 lists the cancellation/withdrawal journey as out of scope.
8. **Editing after submission.** Not supported. BUS-RULE-012 states this explicitly.
9. **Transfer reason length.** Maximum 1000 characters. Chosen as a safe bounded input limit for untrusted free text; no business limit was specified.
10. **Reference data changing after submission.** The submitted request retains its organisational snapshot (AC11) and is unaffected. Proposed references are revalidated only at submission time.

### API contract reconciliation

The internal-transfer feature specifications were authored with two different base paths (`/api/v1/internal-transfers` here, `/api/internal-transfer/requests` in the approval, orchestration, status-tracking and completion specs). Gate 1 resolves this in favour of the portal's existing versioned convention already in production use by `employee-data-import` (`/api/v1/...`).

All Internal Transfer endpoints are therefore served under `/api/v1/internal-transfers`. API identifiers (`employee-transfer-request.API01` etc.) are unchanged; only the base path is normalised.

The public `requestId` used in API paths and payloads is the human-readable request reference (`TRF-000001`), matching the response examples in this specification. The internal UUID is never exposed.

---

# Traceability

| Business Requirement | Acceptance Criteria |
|---|---|
| Employee initiates Internal Transfer Request | AC1, AC9 |
| Select proposed department/business unit | AC2, AC5, AC6 |
| Select proposed location | AC2, AC5, AC6 |
| Select proposed role/job position | AC2, AC5, AC6 |
| Provide effective date | AC3, AC5 |
| Provide optional reason | AC4 |
| Submit request | AC9, AC10 |
| Employee identity and request integrity | AC8, AC11, AC12 |
| Prevent conflicting active journey | AC7 |