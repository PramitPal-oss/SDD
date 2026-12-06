# Spec: Employee Transfer Request

## Spec ID

`employee-transfer-request`

## Status

Approved v1.3 — the employee's current details added to the options contract 2026-09-18
(v1.2: same-assignment prevention and approval-route determination, 2026-09-18;
v1.1: Gate 1 decisions resolved, 2026-09-16)

**Lifecycle state (blueprint §21.1):** In QA — all tasks in `.ai-context/tasks/employee-transfer-request.tasks.md` are implemented and the automated suites were green on 2026-12-06. Gate 2 evidence is not yet recorded, so the spec is not yet *Ready for Release*.

### v1.3 revision summary

`currentAssignment` on API01 gained the employee's own name, employee ID, employment status and the
**names** of their current location, department, role, reporting manager and assigned HR / HRVP.

v1.2 returned identifiers only, which was enough to refuse an unchanged request but not enough to
*show* the employee anything. The form said "your current role details are taken from your employee
record" without displaying them, leaving the employee to select a destination with no view of where
they were starting. BR-030 requires the mapping to be visible wherever employee details are
applicable. AC17 and AC18 cover this.

Nothing about submission, validation or routing changes.

### v1.2 revision summary

BRD R2 adds two things to request submission:

1. **BR-032 / BUS-RULE-027** — a request whose proposed Location, Department **and** Role are all
   unchanged is not a transfer and must be refused. Business rule BR8, acceptance criteria AC13 and
   AC14, and a `currentAssignment` addition to API01 cover this.
2. **BUS-RULE-031** — the approval route is determined from the transferring employee's own roles
   and is fixed at submission, together with a snapshot of the approvers that route will ask.
   Business rules BR9 and BR10, and acceptance criteria AC15 and AC16, cover this.

Gate 1 decisions 4 to 6 of v1.1 — same department with a different location or role is allowed, and
no combination constraints — **stand unchanged**. Only the case where all three dimensions are
unchanged is refused (BRD §17.2 CR-007).

Nothing else about request creation changes.

## Linked BRD

`.ai-context/BRD.md#BRD-005`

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
- `.ai-context/specs/transfer-downstream-orchestration.spec.md`
- `.ai-context/specs/transfer-status-tracking.spec.md`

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

## BR8 — The Assignment Must Change — v1.2

A transfer request must change at least one of:

- proposed location,
- proposed department / business unit,
- proposed role / job position.

A request in which all three are identical to the employee's current assignment shall be refused.

Changing any single one of the three remains a valid transfer request; v1.1 Gate 1 decisions 4 to 6
are unaffected.

The rule shall be enforced:

1. by the submission interface, so the employee is told before submitting;
2. by the server, so the interface is not the control;
3. by a database constraint, so no other writer can create a transfer that changes nothing.

Derived from BR-032 and BUS-RULE-027.

---

## BR9 — Approval Route Determination — v1.2

The approval route of a request shall be determined from the organisational roles of the **employee
being transferred**, never from who is acting, and shall be fixed when the request is created.

| The employee holds | Route |
|---|---|
| `HR` or `HRVP` | `HR_TRANSFER` |
| `MANAGER` (and not HR) | `MANAGER_TRANSFER` |
| neither | `STANDARD` |

The stages of each route are owned by `transfer-approval-workflow.spec.md`.

A role granted to the employee after submission shall not re-route an in-flight request.

Derived from BR-033 and BUS-RULE-031.

---

## BR10 — Approver Snapshot and Availability — v1.2

The request shall record, at submission, the approvers its route will ask:

- the employee's Reporting Manager (already recorded by BR5);
- the employee's Assigned HR;
- the HR Vice President of the employee's department.

**Rationale.** The department HR mapping is mutable by design. Without the snapshot, re-mapping a
department's HR would move every in-flight request to a different approver and the approval history
would no longer explain why a particular person was asked. This is the same reasoning as BR5.

Where the applicable route has no reachable approver — no Reporting Manager for a route with a
manager stage, no Assigned HR or HRVP for a route with an HR stage, or no organisation-level
authority for an escalated route — the request shall be **refused at submission** rather than
created and left awaiting an approver who does not exist.

An employee who is their own department's Assigned HR is not a reachable HR approver for their own
transfer, because an employee never approves their own request; the HRVP is then the reachable
approver (BRD AS-018).

Derived from BRD AS-017 and §17.3 PDD-010.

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
  ],
  "currentAssignment": {
    "departmentId": "dept-001",
    "locationId": "loc-001",
    "jobPositionId": "role-001",
    "employeeId": "E005",
    "employeeName": "Pramit Pal",
    "departmentName": "Research & Development",
    "locationName": "Kolkata",
    "jobPositionName": "Software Engineer",
    "reportingManagerName": "Aditya Saha",
    "assignedHrName": "Ankita Dutta",
    "assignedHrvpName": "Sanjana Ghosh",
    "employmentStatus": "ACTIVE"
  }
}
```

`currentAssignment` — added in v1.2 — serves two purposes.

The **identifiers** let the form tell the employee that an unchanged selection is not a transfer
before they submit it (BR8). That is a convenience for the interface and never the control: the
server applies BR8 again on submission, and a database constraint after that.

The **names and relationships** — added in v1.3 — let the form show the employee the details they
are transferring *from*: their current location, department and role, their reporting manager and
their assigned HR / HRVP. BR-030 requires the organisational mapping to be visible wherever employee
details are applicable, and the transfer form is the place it matters most.

All of it describes the signed-in employee's own record, which they are entitled to see under
`employee-data-access-control` AC1, so no additional authorisation applies.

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
  "approvalRoute": "STANDARD",
  "submittedAt": "2026-08-24T11:00:00Z",
  "message": "Internal transfer request submitted successfully"
}
```

`approvalRoute` — added in v1.2 — is the route determined by BR9: `STANDARD`, `MANAGER_TRANSFER` or
`HR_TRANSFER`. It is reported so the employee can see which approval chain their request entered.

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

### Unchanged Assignment — `400 Bad Request` — v1.2

```json
{
  "code": "UNCHANGED_ASSIGNMENT",
  "message": "A transfer must change at least one of location, department or role or job position",
  "errors": [
    { "field": "proposedDepartmentId", "message": "A transfer must change at least one of location, department or role or job position" },
    { "field": "proposedLocationId", "message": "A transfer must change at least one of location, department or role or job position" },
    { "field": "proposedJobPositionId", "message": "A transfer must change at least one of location, department or role or job position" }
  ]
}
```

All three fields are named because any one of them is sufficient to correct the request.

### Active Request Conflict — `409 Conflict`

```json
{
  "code": "ACTIVE_TRANSFER_EXISTS",
  "message": "An active internal transfer request already exists"
}
```

### No Reachable Approver — `409 Conflict` — v1.2

```json
{
  "code": "APPROVER_UNAVAILABLE",
  "message": "Your organisational mapping is incomplete: no assigned HR is assigned. Contact employee data administration."
}
```

Returned when the route determined by BR9 has no reachable approver (BR10). The message names what
is missing so the employee knows who to contact, and nothing more.

### Exceptions

| Code | Condition | Expected Response |
|---|---|---|
| 400 | Required data missing or invalid | Field-level validation errors |
| 400 | Proposed location, department and role are all unchanged | `UNCHANGED_ASSIGNMENT` with all three fields named |
| 401 | Employee is not authenticated | Authentication error |
| 403 | The portal identity maps to no employee record | `EMPLOYEE_CONTEXT_REQUIRED` — "You are not permitted to use the Internal Transfer journey" |
| 403 | `Employment Status` is not `ACTIVE` (Gate 1 decision 1) | `EMPLOYEE_NOT_ELIGIBLE` — "You are not currently eligible to initiate an internal transfer" |
| 404 | Selected organisational reference does not exist | Reference validation error |
| 409 | Employee already has an active transfer request | Active-request conflict |
| 409 | The applicable approval route has no reachable approver | `APPROVER_UNAVAILABLE` |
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

## employee-transfer-request.AC13 — Prevent Same-Assignment Transfer — v1.2

**Given** an employee whose current assignment is a particular location, department and role
**When** the employee submits a request whose proposed location, department and role are all
identical to that assignment
**Then** the system shall reject the request
**And** shall not create a transfer record
**And** shall identify every field the employee may change to correct it.

---

## employee-transfer-request.AC14 — A Single Changed Dimension Is a Valid Transfer — v1.2

**Given** an employee submitting a transfer request
**When** the proposed location, or the proposed department, or the proposed role differs from the
current assignment while the other two are unchanged
**Then** the system shall accept the request.

This preserves v1.1 Gate 1 decisions 4 to 6.

---

## employee-transfer-request.AC15 — Approval Route Recorded at Submission — v1.2

**Given** an employee submitting a valid transfer request
**When** the request is created
**Then** the system shall record the approval route determined from that employee's own
organisational roles
**And** the route shall not change if the employee's roles change afterwards.

---

## employee-transfer-request.AC16 — Approver Snapshot and Availability — v1.2

**Given** an employee submitting a valid transfer request
**When** the request is created
**Then** the system shall record the Reporting Manager, the Assigned HR and the department HR Vice
President as they stood at submission.

**Given** an employee whose applicable route has no reachable approver
**When** the employee submits a request
**Then** the system shall refuse the submission
**And** shall not create a transfer record, so the employee's single active-request slot remains
free.

---

## employee-transfer-request.AC17 — Current details visible on the form — v1.3

**Given** an authenticated employee opening the Internal Transfer Request form
**When** the form loads
**Then** the employee shall see their own Employee ID, name and employment status
**And** their current Location, Department / Business Unit and Role / Designation
**And** their Reporting Manager and Assigned HR / HRVP
**And** a relationship that is not assigned shall be stated rather than rendered blank.

Derived from BR-029 and BR-030. This is the assignment the employee is choosing to change **from**,
so showing it is what makes the proposed selection meaningful.

---

## employee-transfer-request.AC18 — Every selection control is searchable — v1.3

**Given** the Internal Transfer Request form
**When** the employee types into the proposed department, location or role control
**Then** the control shall filter to matching entries.

**Given** the effective-date control
**When** the employee opens it
**Then** a calendar shall be presented
**And** a date may also be typed, so a date far from today does not require navigating months.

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
| employee-transfer-request.UT14 | AC13 | API01 is loaded | The employee's current assignment is returned alongside the options |
| employee-transfer-request.UT15 | AC13 | Location, department and role all match the current assignment | `400 UNCHANGED_ASSIGNMENT`; nothing created; all three fields named |
| employee-transfer-request.UT16 | AC14 | Exactly one of location, department or role changes | Request accepted |
| employee-transfer-request.UT17 | AC15 | Employee holding `EMPLOYEE`, `MANAGER`, `HR`, `HRVP` submits | Route recorded as `STANDARD`, `MANAGER_TRANSFER`, `HR_TRANSFER`, `HR_TRANSFER` respectively |
| employee-transfer-request.UT18 | AC16 | The applicable route has no reachable manager, HR or organisation-level authority | `409 APPROVER_UNAVAILABLE`; nothing created |
| employee-transfer-request.UT19 | AC13 | Form selection matches the current assignment | Submission disabled with an explanation; no request sent |
| employee-transfer-request.UT20 | AC14 | The employee then changes one dimension in the form | The warning clears and submission is enabled |
| employee-transfer-request.UT21 | AC13 | The server refuses an unchanged assignment the form did not catch | The refusal is reported to the employee |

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
3. **`Active` statuses.** A request blocks a new submission while its status is any of `SUBMITTED`, `PENDING_MANAGER_APPROVAL`, `PENDING_HR_APPROVAL`, `APPROVED`, `IN_PROGRESS`. `COMPLETED` and `REJECTED` are terminal and do not block. Derived from BUS-RULE-011 / AS-012. *(The enumeration is extended by decision 18: `PENDING_CRO_APPROVAL` did not exist when this was approved.)*
4. **Same department, different location or role.** Allowed. No BRD rule prohibits it.
5. **Same location, different department or role.** Allowed. No BRD rule prohibits it.
6. **Combination constraints.** None. Any active department / location / job-position combination from organisational reference data is selectable. Organisation-structure administration is BRD-out-of-scope, so no constraint matrix is introduced.
7. **Cancellation after submission.** Not supported. BRD §15 lists the cancellation/withdrawal journey as out of scope.
8. **Editing after submission.** Not supported. BUS-RULE-012 states this explicitly.
9. **Transfer reason length.** Maximum 1000 characters. Chosen as a safe bounded input limit for untrusted free text; no business limit was specified.
10. **Reference data changing after submission.** The submitted request retains its organisational snapshot (AC11) and is unaffected. Proposed references are revalidated only at submission time.

Added 2026-09-18 for v1.2:

11. **Same-assignment prevention scope.** All three of location, department and role must be
    unchanged for the request to be refused. Decisions 4 to 6 above are unaffected: changing any one
    dimension is a valid transfer. Derived from BR-032 / BUS-RULE-027, and reconciled with decisions
    4 to 6 in BRD §17.2 CR-007.
12. **Where the same-assignment rule is enforced.** All three of interface, server and database.
    The rule is a data-integrity invariant, not only an input rule: a future importer, migration or
    fix script must not be able to create a transfer that changes nothing (ADR-0003 D5).
13. **`UNCHANGED_ASSIGNMENT` is a `400`, not a `409`.** It is a property of the submitted payload
    relative to the employee's own record, which is what `400` means here. `409` is reserved for a
    conflict with existing state, as it is for `ACTIVE_TRANSFER_EXISTS`.
14. **Route determination is by subject, not actor.** Derived from BUS-RULE-031. The employee cannot
    influence their own route beyond the roles they already hold, and cannot influence their
    approvers at all.
15. **Route is immutable after submission.** A role granted later does not re-route an in-flight
    request, for the same reason the organisational snapshot exists (AC11).
16. **A route with no reachable approver is refused at submission** with `409 APPROVER_UNAVAILABLE`
    (BR10, BRD §17.3 PDD-010). Accepting it would consume the employee's one active-request slot
    and stall invisibly.
17. **`currentAssignment` on API01.** Added so the form can apply BR8 before submission. It exposes
    only identifiers the employee is already entitled to see — their own assignment — and is not an
    authorisation-bearing field.
18. **`PENDING_CRO_APPROVAL` blocks a new submission.** Decision 3 enumerated the blocking statuses
    before the escalated routes existed, so it does not name the organisation-level approval stage
    that ADR-0003 D3 introduced. A request awaiting that stage is in flight exactly as one awaiting
    a manager or HR stage is, so it blocks under BUS-RULE-011. The complete blocking set is
    `SUBMITTED`, `PENDING_MANAGER_APPROVAL`, `PENDING_HR_APPROVAL`, `PENDING_CRO_APPROVAL`,
    `APPROVED`, `IN_PROGRESS`.
19. **The blocking set is defined by exclusion, not by enumeration.** `COMPLETED` and `REJECTED` are
    the only terminal statuses; every other status blocks. Stating the rule this way is what keeps a
    later workflow stage from silently falling outside it, as `PENDING_CRO_APPROVAL` did between
    v1.1 and v1.2. The database index (`status NOT IN ('COMPLETED','REJECTED')`) already expresses
    the rule in this form; decision 18's list is the same set written out.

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
| BR-032 Same-assignment prevention (R2) | AC13, AC14 |
| BR-033 Role-dependent approval routes (R2) | AC15 |
| BUS-RULE-027 Assignment must change (R2) | AC13, AC14 |
| BUS-RULE-031 Route fixed at submission (R2) | AC15, AC16 |
| BRD AS-017 An escalated route has a reachable approver (R2) | AC16 |