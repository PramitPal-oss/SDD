# Test Cases: Employee Transfer Request

## Test Case Set ID

`employee-transfer-request`

## Derived From

- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/plans/employee-transfer-request.plan.md`
- `.ai-context/tasks/employee-transfer-request.tasks.md`

## Purpose

This file is the QA-expanded feature test-case artefact for the Employee Transfer Request feature.

It preserves the spec-derived unit-test IDs `employee-transfer-request.UT01` through `employee-transfer-request.UT13` and expands them with frontend, backend/API, validation, concurrency, security, persistence, and failure-path coverage.

Cross-feature approval, downstream fulfilment, status-tracking, notification, cancellation, and edit-after-submission scenarios are intentionally excluded and belong in `.ai-context/test_cases/_integration.md` or their owning feature test-case files.

## Execution Rules

- Test cases derive from the approved specification and its acceptance criteria.
- Behaviour-bearing tests must be written before implementation and observed in RED state before the implementation is added.
- Backend validation is authoritative even where the frontend performs equivalent validation.
- Employee identity must always come from authenticated server-side context.
- Do not invent unresolved business rules.
- Any case that depends on an unresolved business decision is marked `BLOCKED / DECISION REQUIRED`.
- API behaviour must match `employee-transfer-request.API01` and `employee-transfer-request.API02`.
- A failed submission must never leave a partially created transfer request.
- Sensitive employee/request information must not be exposed in logs or error responses.

---

# 1. Spec-Derived Test Cases

| Test ID                        | Level                     | Maps to AC | API          | Task               | Scenario                                                   | Preconditions / Input                                                                             | Expected Result                                                                                                                      |
| ------------------------------ | ------------------------- | ---------- | ------------ | ------------------ | ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| employee-transfer-request.UT01 | Frontend + API            | AC1        | API01, API02 | T02, T03, T10      | Authenticated eligible employee accesses transfer creation | Authenticated user resolves to a valid employee and is permitted to use the journey               | Transfer-request functionality is available; protected APIs accept the caller                                                        |
| employee-transfer-request.UT02 | Frontend + API            | AC2        | API01        | T03, T10           | Transfer form loads successfully                           | Authenticated permitted employee; reference data available                                        | Department/business-unit, location, and job-position options are returned and rendered                                               |
| employee-transfer-request.UT03 | Backend + Frontend        | AC3        | API02        | T05, T10           | Employee submits a past effective date                     | All other mandatory data valid; effective date < current date                                     | Submission is rejected; no transfer record is created; effective-date validation is shown                                            |
| employee-transfer-request.UT04 | Backend + Frontend        | AC4        | API02        | T04, T10, T11      | Valid request submitted without reason                     | Mandatory fields valid; `reason` omitted                                                          | Request is accepted; omission of reason does not cause validation failure                                                            |
| employee-transfer-request.UT05 | Backend + Frontend        | AC5        | API02        | T04, T09, T10, T11 | Department is missing                                      | `proposedDepartmentId` missing; other mandatory fields valid                                      | `400 VALIDATION_ERROR`; field-level department error; no transfer record created                                                     |
| employee-transfer-request.UT06 | Backend + Frontend        | AC5        | API02        | T04, T09, T10, T11 | Effective date is missing                                  | `effectiveDate` missing; other mandatory fields valid                                             | `400 VALIDATION_ERROR`; field-level effective-date error; no transfer record created                                                 |
| employee-transfer-request.UT07 | Backend/API               | AC6        | API02        | T06, T09, T12      | Submitted department ID does not exist                     | Nonexistent `proposedDepartmentId`; other fields valid                                            | Reference validation fails; request is not created                                                                                   |
| employee-transfer-request.UT08 | Backend/API               | AC7        | API02        | T07, T09           | Employee with active request submits another               | Employee has an existing request whose status is defined as active by the approved rule           | `409 ACTIVE_TRANSFER_EXISTS`; no second request is created                                                                           |
| employee-transfer-request.UT09 | Backend/API + Security    | AC8        | API02        | T02, T08, T09, T12 | Client attempts to supply/manipulate employee identity     | Authenticated as employee A; payload includes employee B identifier or equivalent ownership field | Client-supplied identity is ignored/rejected; authenticated employee remains authoritative; request cannot be created for employee B |
| employee-transfer-request.UT10 | Backend/API + Persistence | AC9        | API02        | T01, T08, T09      | Employee submits complete valid request                    | Authenticated employee; valid references; future date; no conflicting active request              | Exactly one uniquely identifiable request is committed and `201 Created` is returned                                                 |
| employee-transfer-request.UT11 | Backend/API + Persistence | AC10       | API02        | T01, T08, T09      | Valid request creation completes                           | Valid submission                                                                                  | Persisted request and API response show initial status `Submitted`                                                                   |
| employee-transfer-request.UT12 | Persistence               | AC11       | API02        | T01, T08           | Employee master data changes after submission              | Submit request, then change employee's current department/location/job position in master data    | Existing transfer request retains the organisational snapshot captured at submission time                                            |
| employee-transfer-request.UT13 | Backend/API + Persistence | AC12       | API02        | T01, T08, T09, T12 | Persistence fails during request creation                  | Force repository/database failure after transaction begins                                        | Transaction is rolled back; no partial request remains; safe generic failure response returned                                       |

---

# 2. API01 — Transfer Options Expanded Coverage

## employee-transfer-request.TC-API01-01 — Options success contract

- **Maps to:** AC1, AC2
- **API:** API01
- **Tasks:** T02, T03
- **Given:** an authenticated and permitted employee
- **When:** `GET /api/v1/internal-transfers/options` is called
- **Then:** response is `200 OK`
- **And:** response contains `departments`, `locations`, and `jobPositions`
- **And:** each returned option contains the contract fields `id` and `name`.

## employee-transfer-request.TC-API01-02 — Unauthenticated options request

- **Maps to:** AC1
- **API:** API01
- **Tasks:** T02, T03, T12
- **Given:** no authenticated user context
- **When:** API01 is called
- **Then:** response is `401`
- **And:** no reference data is returned.

## employee-transfer-request.TC-API01-03 — Unauthorised options request

- **Maps to:** AC1
- **API:** API01
- **Tasks:** T02, T03, T12
- **Given:** an authenticated user who is not permitted to use the journey
- **When:** API01 is called
- **Then:** response is `403`
- **And:** no reference data is returned.

## employee-transfer-request.TC-API01-04 — Reference-data retrieval failure

- **Maps to:** AC2
- **API:** API01
- **Tasks:** T03, T12
- **Given:** reference-data retrieval fails internally
- **When:** API01 is called
- **Then:** response is `500`
- **And:** the response is generic and does not expose stack traces, SQL, credentials, or internal details.

## employee-transfer-request.TC-API01-05 — Only available organisational options are returned

- **Maps to:** AC2
- **API:** API01
- **Tasks:** T03
- **Given:** master data contains values that are not available under existing approved master-data rules
- **When:** API01 is called
- **Then:** only values permitted/available under those existing rules are returned.
- **Note:** this test must use already-approved master-data availability rules; it must not invent new eligibility logic.

---

# 3. Mandatory Field and Payload Validation

## employee-transfer-request.TC-VAL-01 — Missing proposed location

- **Maps to:** AC5
- **API:** API02
- **Tasks:** T04, T09, T10, T11
- **Input:** omit `proposedLocationId`
- **Expected:** `400 VALIDATION_ERROR`, location-specific field error, no persistence.

## employee-transfer-request.TC-VAL-02 — Missing proposed job position

- **Maps to:** AC5
- **API:** API02
- **Tasks:** T04, T09, T10, T11
- **Input:** omit `proposedJobPositionId`
- **Expected:** `400 VALIDATION_ERROR`, job-position-specific field error, no persistence.

## employee-transfer-request.TC-VAL-03 — Multiple mandatory fields missing

- **Maps to:** AC5
- **API:** API02
- **Tasks:** T04, T09, T10, T11
- **Input:** omit department, location, job position, and effective date
- **Expected:** `400 VALIDATION_ERROR`; the response identifies the fields requiring correction; no persistence.

## employee-transfer-request.TC-VAL-04 — Malformed effective date

- **Maps to:** AC3, AC5
- **API:** API02
- **Tasks:** T04, T05, T09
- **Input:** invalid date representation
- **Expected:** controlled `400` validation failure; no persistence.

## employee-transfer-request.TC-VAL-05 — Effective date equals current date

- **Maps to:** AC3
- **API:** API02
- **Tasks:** T05, T09, T10
- **Input:** `effectiveDate` = current date
- **Expected:** rejected because the approved rule requires a future date; no persistence.

## employee-transfer-request.TC-VAL-06 — Valid future effective date

- **Maps to:** AC3
- **API:** API02
- **Tasks:** T05, T09, T10
- **Input:** valid date strictly after current date
- **Expected:** date validation passes.
- **Guard:** do not enforce any additional minimum lead time unless that business decision is approved.

## employee-transfer-request.TC-VAL-07 — Reason omitted

- **Maps to:** AC4
- **API:** API02
- **Tasks:** T04, T09, T10, T11
- **Input:** no `reason` property
- **Expected:** request remains valid if all mandatory fields are valid.

## employee-transfer-request.TC-VAL-08 — Reason supplied as normal text

- **Maps to:** AC4
- **API:** API02
- **Tasks:** T04, T09, T10, T11
- **Input:** ordinary employee-provided reason
- **Expected:** accepted and persisted as request data.

## employee-transfer-request.TC-VAL-09 — Unexpected employee ownership field

- **Maps to:** AC8
- **API:** API02
- **Tasks:** T02, T04, T09, T12
- **Input:** valid transfer payload plus `employeeId` belonging to another employee
- **Expected:** caller cannot change request ownership; authenticated server-side identity remains authoritative.

## employee-transfer-request.TC-VAL-10 — Unexpected/malformed input handled safely

- **Maps to:** AC5, AC12
- **API:** API02
- **Tasks:** T04, T09, T12
- **Input:** malformed or unsupported request fields
- **Expected:** controlled client error; no crash; no persistence; no internal details exposed.

---

# 4. Organisational Reference Validation

## employee-transfer-request.TC-REF-01 — Invalid department

- **Maps to:** AC6
- **API:** API02
- **Tasks:** T06, T09, T12
- **Expected:** `404` reference validation error according to API02; no request created.

## employee-transfer-request.TC-REF-02 — Invalid location

- **Maps to:** AC6
- **API:** API02
- **Tasks:** T06, T09, T12
- **Expected:** `404` reference validation error; no request created.

## employee-transfer-request.TC-REF-03 — Invalid job position

- **Maps to:** AC6
- **API:** API02
- **Tasks:** T06, T09, T12
- **Expected:** `404` reference validation error; no request created.

## employee-transfer-request.TC-REF-04 — Reference becomes invalid after form load

- **Maps to:** AC6
- **API:** API01, API02
- **Tasks:** T03, T06, T09, T12
- **Given:** a reference value was returned by API01
- **And:** that value becomes invalid/unavailable before submission
- **When:** the employee submits API02 using that stale identifier
- **Then:** backend revalidation rejects the submission
- **And:** no request is created.

## employee-transfer-request.TC-REF-05 — Valid references accepted

- **Maps to:** AC6, AC9
- **API:** API02
- **Tasks:** T06, T08, T09
- **Expected:** valid current reference identifiers pass server-side validation and request creation may proceed.

---

# 5. Authentication, Authorisation, and Employee Context

## employee-transfer-request.TC-AUTH-01 — Unauthenticated submission

- **Maps to:** AC1, AC8
- **API:** API02
- **Tasks:** T02, T09, T12
- **Expected:** `401`; no transfer request created.

## employee-transfer-request.TC-AUTH-02 — Authenticated account has no employee record

- **Maps to:** AC1, AC8
- **API:** API02
- **Tasks:** T02, T09
- **Given:** caller is authenticated but cannot be resolved to a valid employee record
- **Expected:** controlled denial/failure; no transfer request created.

## employee-transfer-request.TC-AUTH-03 — User not permitted / employee not authorised

- **Maps to:** AC1
- **API:** API01, API02
- **Tasks:** T02, T03, T09, T12
- **Expected:** `403` where the approved permission/eligibility rule says access is denied.
- **Guard:** exact eligibility conditions are a business decision and must not be invented in this test file.

## employee-transfer-request.TC-AUTH-04 — Payload identity differs from authenticated identity

- **Maps to:** AC8
- **API:** API02
- **Tasks:** T02, T08, T09, T12
- **Expected:** request cannot be associated with another employee through payload manipulation.

---

# 6. Duplicate and Concurrency Coverage

## employee-transfer-request.TC-DUP-01 — Existing active request conflict

- **Maps to:** AC7
- **API:** API02
- **Tasks:** T07, T09
- **Given:** an existing request is in a status confirmed by the approved workflow rule as `active`
- **When:** another request is submitted
- **Then:** `409 ACTIVE_TRANSFER_EXISTS`
- **And:** no second request is persisted.

## employee-transfer-request.TC-DUP-02 — Concurrent double submission

- **Maps to:** AC7, AC9, AC12
- **API:** API02
- **Tasks:** T07, T08, T09, T11
- **Given:** the same employee submits the same valid form through two near-simultaneous requests
- **When:** both reach the backend concurrently
- **Then:** the system must not produce two qualifying active transfer requests
- **And:** exactly one committed request remains where the approved active-request rule applies.
- **Guard:** the exact database/application mechanism is implementation-specific; the required observable outcome is no duplicate qualifying request.

## employee-transfer-request.TC-DUP-03 — Frontend repeated submit while request is in flight

- **Maps to:** AC9, AC12
- **API:** API02
- **Tasks:** T11
- **When:** the employee clicks Submit repeatedly while the first submission is pending
- **Then:** the UI disables/restricts repeated submit according to the plan
- **And:** it does not intentionally initiate multiple duplicate API requests.

---

# 7. Successful Creation and Persistence

## employee-transfer-request.TC-CREATE-01 — API02 success response contract

- **Maps to:** AC9, AC10
- **API:** API02
- **Tasks:** T08, T09
- **Expected status:** `201 Created`
- **Expected response fields:** `requestId`, `status`, `submittedAt`, `message`
- **Expected status value:** `Submitted`.

## employee-transfer-request.TC-CREATE-02 — Unique request identifier

- **Maps to:** AC9
- **API:** API02
- **Tasks:** T01, T08, T09
- **Given:** two valid requests that are legitimately allowed to exist for different employees
- **When:** both are created
- **Then:** each receives a distinct request identifier/reference.

## employee-transfer-request.TC-CREATE-03 — Current organisational snapshot captured

- **Maps to:** AC11
- **API:** API02
- **Tasks:** T01, T08
- **Expected persisted snapshot:** current department/business unit, current location, current job position, and current manager relationship where represented by the approved data model.

## employee-transfer-request.TC-CREATE-04 — Proposed transfer values captured

- **Maps to:** AC9, AC11
- **API:** API02
- **Tasks:** T01, T08
- **Expected:** proposed department, proposed location, proposed job position, effective date, and optional reason are persisted against the request.

## employee-transfer-request.TC-CREATE-05 — Submission timestamps captured

- **Maps to:** AC9, AC10
- **API:** API02
- **Tasks:** T01, T08
- **Expected:** submission lifecycle fields required by the plan, including `submitted_at`, are populated consistently.

## employee-transfer-request.TC-CREATE-06 — Exactly one committed record on success

- **Maps to:** AC9, AC12
- **API:** API02
- **Tasks:** T01, T08, T09
- **Expected:** one complete transfer request is committed; no duplicate or partial companion row is left by a single successful operation.

---

# 8. Snapshot Integrity

## employee-transfer-request.TC-SNAP-01 — Department master data changes after submission

- **Maps to:** AC11
- **Tasks:** T01, T08
- **Expected:** submitted request continues to represent the employee's original current department snapshot.

## employee-transfer-request.TC-SNAP-02 — Location master data changes after submission

- **Maps to:** AC11
- **Tasks:** T01, T08
- **Expected:** submitted request continues to represent the employee's original current location snapshot.

## employee-transfer-request.TC-SNAP-03 — Job-position master data changes after submission

- **Maps to:** AC11
- **Tasks:** T01, T08
- **Expected:** submitted request continues to represent the employee's original current job-position snapshot.

## employee-transfer-request.TC-SNAP-04 — Employee current assignment changes after submission

- **Maps to:** AC11
- **Tasks:** T01, T08
- **Expected:** the already-submitted request is not retrospectively rewritten from mutable employee master data.

---

# 9. Failure and Transaction Consistency

## employee-transfer-request.TC-FAIL-01 — Database insert failure

- **Maps to:** AC12
- **API:** API02
- **Tasks:** T08, T09, T12
- **Expected:** transaction rollback; `500` safe generic error; no partial request.

## employee-transfer-request.TC-FAIL-02 — Failure while capturing request data

- **Maps to:** AC12
- **API:** API02
- **Tasks:** T08, T12
- **Given:** an internal persistence operation fails before commit
- **Expected:** entire unit of work is rolled back; no workflow-ready partial request exists.

## employee-transfer-request.TC-FAIL-03 — Validation failure never persists request

- **Maps to:** AC5, AC6, AC12
- **API:** API02
- **Tasks:** T04, T06, T08, T09
- **Expected:** any mandatory-field or reference validation failure occurs before a successful commit; record count is unchanged.

## employee-transfer-request.TC-FAIL-04 — Safe unexpected server failure

- **Maps to:** AC12
- **API:** API02
- **Tasks:** T09, T12
- **Expected:** `500` with generic response; no stack trace, SQL text, credential, or sensitive payload content.

---

# 10. Frontend Component and Interaction Coverage

## employee-transfer-request.TC-FE-01 — Transfer form renders mandatory controls

- **Maps to:** AC1, AC2, AC3, AC4
- **Tasks:** T10
- **Expected UI controls:** department/business-unit selector, location selector, job-position selector, effective-date input, optional reason input, submit action.

## employee-transfer-request.TC-FE-02 — Options are populated from API01

- **Maps to:** AC2
- **API:** API01
- **Tasks:** T10
- **Expected:** selectors display the returned organisational reference options.

## employee-transfer-request.TC-FE-03 — Required field errors displayed

- **Maps to:** AC5
- **Tasks:** T10, T11
- **Expected:** missing mandatory fields are visibly identified; invalid form is not treated as successfully submitted.

## employee-transfer-request.TC-FE-04 — Past/today effective date rejected in UI

- **Maps to:** AC3
- **Tasks:** T10
- **Expected:** UI reflects the approved future-date rule.
- **Note:** backend must independently enforce the same rule.

## employee-transfer-request.TC-FE-05 — Reason is visibly optional

- **Maps to:** AC4
- **Tasks:** T10
- **Expected:** omission of reason does not block submission when mandatory values are valid.

## employee-transfer-request.TC-FE-06 — Successful submission confirmation

- **Maps to:** AC9, AC10
- **API:** API02
- **Tasks:** T11
- **Given:** API02 returns `201`
- **Expected:** UI displays controlled success confirmation using returned request information.

## employee-transfer-request.TC-FE-07 — API field validation displayed

- **Maps to:** AC5
- **API:** API02
- **Tasks:** T11
- **Given:** API02 returns `400 VALIDATION_ERROR`
- **Expected:** field-level validation errors are shown safely to the employee.

## employee-transfer-request.TC-FE-08 — Active request conflict displayed

- **Maps to:** AC7
- **API:** API02
- **Tasks:** T11
- **Given:** API02 returns `409 ACTIVE_TRANSFER_EXISTS`
- **Expected:** UI displays a safe active-request conflict message; it does not show a success state.

## employee-transfer-request.TC-FE-09 — Generic server failure displayed

- **Maps to:** AC12
- **API:** API02
- **Tasks:** T11
- **Given:** API02 returns `500`
- **Expected:** controlled generic failure is displayed; form state is preserved/recovered according to existing UX conventions.

## employee-transfer-request.TC-FE-10 — Employee identity is not selectable

- **Maps to:** AC8
- **Tasks:** T10
- **Expected:** transfer form does not expose an employee selector or ownership field that lets the caller choose another employee.

---

# 11. Security Coverage

## employee-transfer-request.TC-SEC-01 — Employee identity cannot be spoofed

- **Maps to:** AC8
- **API:** API02
- **Tasks:** T02, T09, T12
- **Expected:** authenticated server-side identity determines ownership regardless of manipulated client payload.

## employee-transfer-request.TC-SEC-02 — Organisational identifiers are revalidated server-side

- **Maps to:** AC6
- **API:** API02
- **Tasks:** T06, T12
- **Expected:** UI-provided identifiers are not blindly trusted.

## employee-transfer-request.TC-SEC-03 — Transfer reason treated as untrusted text

- **Maps to:** AC4, AC12
- **API:** API02
- **Tasks:** T04, T12
- **Input:** reason containing markup/script-like or SQL-like text
- **Expected:** input is handled as data, not executable instructions; request processing does not execute injected content.
- **Note:** exact sanitisation/encoding belongs to implementation conventions; this test asserts safe behaviour, not a new product rule.

## employee-transfer-request.TC-SEC-04 — Error responses do not leak internal details

- **Maps to:** AC12
- **API:** API01, API02
- **Tasks:** T03, T09, T12
- **Expected:** errors contain no stack trace, raw SQL, connection string, credentials, secret, or internal filesystem detail.

## employee-transfer-request.TC-SEC-05 — Sensitive request data not dumped to logs

- **Maps to:** AC8, AC12
- **Tasks:** T12
- **Given:** successful and failed submissions
- **Expected:** logs do not dump complete request payloads or unnecessarily expose sensitive employee/organisational information.
- **Allowed by plan:** operational identifiers such as transfer request ID, request number, actor user ID, status, and timestamp where appropriate.

## employee-transfer-request.TC-SEC-06 — Parameterised persistence path

- **Maps to:** AC12
- **Tasks:** T12
- **Given:** hostile string content in a text field such as reason
- **Expected:** persistence treats input as a parameter/value; no SQL command injection occurs.

---

# 12. API02 Exception Contract Matrix

| Case                               | HTTP | Expected Contract Behaviour                | Maps to  | Tasks              |
| ---------------------------------- | ---: | ------------------------------------------ | -------- | ------------------ |
| Missing/invalid mandatory input    |  400 | `VALIDATION_ERROR` with field-level errors | AC3, AC5 | T04, T05, T09      |
| Unauthenticated caller             |  401 | Authentication error                       | AC1, AC8 | T02, T09, T12      |
| Not eligible/authorised            |  403 | Authorisation error                        | AC1      | T02, T09, T12      |
| Organisational reference not found |  404 | Reference validation error                 | AC6      | T06, T09, T12      |
| Active transfer already exists     |  409 | `ACTIVE_TRANSFER_EXISTS`                   | AC7      | T07, T09, T11      |
| Unexpected creation failure        |  500 | Safe generic server error                  | AC12     | T08, T09, T11, T12 |

---

# 13. Decision-Dependent / Blocked Test Cases

These cases must not be given invented expected behaviour until the corresponding business decision is approved.

| Test ID                             | Open Decision                                                         | Status                                                     | What to add after approval                                                    |
| ----------------------------------- | --------------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------- |
| employee-transfer-request.TC-DEC-01 | Exact employee eligibility conditions                                 | BLOCKED / DECISION REQUIRED                                | Positive/negative eligibility cases and exact 403 behaviour                   |
| employee-transfer-request.TC-DEC-02 | Minimum lead time beyond “future date”                                | BLOCKED / DECISION REQUIRED                                | Boundary tests for minimum lead-time rule                                     |
| employee-transfer-request.TC-DEC-03 | Exact statuses considered `active`                                    | BLOCKED / DECISION REQUIRED                                | Parameterised duplicate-request tests for each active/non-active status       |
| employee-transfer-request.TC-DEC-04 | Same department with different location/role allowed?                 | BLOCKED / DECISION REQUIRED                                | Allowed/rejected same-department combinations                                 |
| employee-transfer-request.TC-DEC-05 | Same location with different department/role allowed?                 | BLOCKED / DECISION REQUIRED                                | Allowed/rejected same-location combinations                                   |
| employee-transfer-request.TC-DEC-06 | Department/location/job-position combination constraints              | BLOCKED / DECISION REQUIRED                                | Valid and invalid combination matrix                                          |
| employee-transfer-request.TC-DEC-07 | Cancellation after submission                                         | OUT OF SCOPE FOR THIS FEATURE                              | Move to owning cancellation/workflow spec if approved                         |
| employee-transfer-request.TC-DEC-08 | Editing after submission                                              | OUT OF SCOPE FOR THIS FEATURE                              | Move to owning edit/workflow spec if approved                                 |
| employee-transfer-request.TC-DEC-09 | Maximum transfer-reason length                                        | BLOCKED / DECISION REQUIRED                                | Min/max/boundary/over-limit reason tests                                      |
| employee-transfer-request.TC-DEC-10 | Behaviour when organisational reference data changes after submission | BLOCKED / DECISION REQUIRED beyond AC11 snapshot guarantee | Add post-submission reference-change behaviour once business rule is approved |

---

# 14. Acceptance-Criteria Coverage Matrix

| Acceptance Criterion | Covered By                                                                                                                                                |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| AC1                  | UT01, TC-API01-01, TC-API01-02, TC-API01-03, TC-AUTH-01, TC-AUTH-02, TC-AUTH-03, TC-FE-01                                                                 |
| AC2                  | UT02, TC-API01-01, TC-API01-04, TC-API01-05, TC-FE-01, TC-FE-02                                                                                           |
| AC3                  | UT03, TC-VAL-04, TC-VAL-05, TC-VAL-06, TC-FE-04                                                                                                           |
| AC4                  | UT04, TC-VAL-07, TC-VAL-08, TC-FE-01, TC-FE-05, TC-SEC-03                                                                                                 |
| AC5                  | UT05, UT06, TC-VAL-01, TC-VAL-02, TC-VAL-03, TC-VAL-04, TC-VAL-10, TC-FAIL-03, TC-FE-03, TC-FE-07                                                         |
| AC6                  | UT07, TC-REF-01, TC-REF-02, TC-REF-03, TC-REF-04, TC-REF-05, TC-FAIL-03, TC-SEC-02                                                                        |
| AC7                  | UT08, TC-DUP-01, TC-DUP-02, TC-FE-08                                                                                                                      |
| AC8                  | UT09, TC-VAL-09, TC-AUTH-01, TC-AUTH-02, TC-AUTH-04, TC-FE-10, TC-SEC-01, TC-SEC-05                                                                       |
| AC9                  | UT10, TC-REF-05, TC-DUP-02, TC-DUP-03, TC-CREATE-01, TC-CREATE-02, TC-CREATE-04, TC-CREATE-05, TC-CREATE-06, TC-FE-06                                     |
| AC10                 | UT11, TC-CREATE-01, TC-CREATE-05, TC-FE-06                                                                                                                |
| AC11                 | UT12, TC-CREATE-03, TC-CREATE-04, TC-SNAP-01, TC-SNAP-02, TC-SNAP-03, TC-SNAP-04                                                                          |
| AC12                 | UT13, TC-VAL-10, TC-DUP-02, TC-DUP-03, TC-CREATE-06, TC-FAIL-01, TC-FAIL-02, TC-FAIL-03, TC-FAIL-04, TC-FE-09, TC-SEC-03, TC-SEC-04, TC-SEC-05, TC-SEC-06 |

---

# 15. Task Coverage Matrix

| Task | Test Coverage                                                                                      |
| ---- | -------------------------------------------------------------------------------------------------- |
| T01  | UT10–UT13; TC-CREATE-02–TC-CREATE-06; TC-SNAP-01–TC-SNAP-04                                        |
| T02  | UT01, UT09; TC-API01-02, TC-API01-03; TC-AUTH-01–TC-AUTH-04; TC-SEC-01                             |
| T03  | UT01, UT02; TC-API01-01–TC-API01-05                                                                |
| T04  | UT04–UT06; TC-VAL-01–TC-VAL-04, TC-VAL-07–TC-VAL-10; TC-SEC-03                                     |
| T05  | UT03; TC-VAL-04–TC-VAL-06                                                                          |
| T06  | UT07; TC-REF-01–TC-REF-05; TC-SEC-02                                                               |
| T07  | UT08; TC-DUP-01, TC-DUP-02                                                                         |
| T08  | UT09–UT13; TC-DUP-02; TC-CREATE-01–TC-CREATE-06; TC-SNAP-01–TC-SNAP-04; TC-FAIL-01, TC-FAIL-02     |
| T09  | API02-related UTs; TC-VAL*, TC-REF*, TC-AUTH*, TC-DUP*, TC-CREATE*, TC-FAIL*, TC-SEC-01, TC-SEC-04 |
| T10  | UT01–UT06; TC-FE-01–TC-FE-05, TC-FE-10                                                             |
| T11  | TC-DUP-03; TC-FE-06–TC-FE-09                                                                       |
| T12  | UT07, UT09, UT13; TC-AUTH*, TC-REF-04, TC-FAIL*, TC-SEC-01–TC-SEC-06                               |
| T13  | Entire file                                                                                        |
| T14  | No behaviour test; verify architecture documentation against reviewed implementation               |
| T15  | Entire AC/API/task traceability matrix and Gate 2 evidence                                         |

---

# 16. Gate 2 Test Evidence Checklist

Before this feature is marked Gate-2-ready:

- [ ] `UT01`–`UT13` are preserved and implemented at the appropriate test level.
- [ ] Every acceptance criterion `AC1`–`AC12` has passing evidence.
- [ ] API01 success and `401` / `403` / `500` cases match the spec.
- [ ] API02 success and `400` / `401` / `403` / `404` / `409` / `500` cases match the spec.
- [ ] RED evidence exists before implementation for behaviour-bearing tasks.
- [ ] Backend validation is tested independently of frontend validation.
- [ ] Employee identity spoofing test passes.
- [ ] Invalid organisational references cannot create a request.
- [ ] Concurrent/repeated submission cannot create duplicate qualifying active requests.
- [ ] Database failure leaves no partial request.
- [ ] Initial persisted status is `Submitted`.
- [ ] Current organisational snapshot remains unchanged after employee master-data changes.
- [ ] Error responses expose no internal implementation details.
- [ ] Sensitive employee/request information is not dumped into logs.
- [ ] No test silently assumes an unresolved business decision.
- [ ] Cross-feature approval/downstream/status/notification scenarios are excluded from this file.
- [ ] Architecture and traceability artefacts are updated as required by T14/T15.

---

# 17. Out of Scope for This Test File

The following are not tested here:

- employee registration;
- employee-data import;
- authentication implementation itself;
- manager approval/confirmation behaviour;
- HR eligibility workflow beyond the transfer-request API's approved access rule;
- Payroll fulfilment;
- IT access provisioning/removal;
- Facilities activities;
- complete transfer workflow state transitions after `Submitted`;
- consolidated progress/status presentation;
- transfer completion;
- notifications;
- cancellation after submission;
- modification/editing of a submitted request;
- organisational master-data administration.

Those scenarios belong to their owning feature test-case artefacts or `.ai-context/test_cases/_integration.md`.

---

## Completion Condition

`employee-transfer-request.T13` is complete when:

1. `UT01`–`UT13` remain traceable to the specification;
2. frontend, backend/API, validation, security, concurrency, persistence, and failure-path coverage is present;
3. every `AC1`–`AC12` maps to one or more test cases;
4. API01/API02 exception contracts are covered;
5. unresolved decisions remain explicitly guarded instead of being invented;
6. the file can be used directly as Gate 2 traceability evidence.

---

# Revision R2 — Same-Assignment Prevention and Approval Routing (2026-09-18)

Derived from employee-transfer-request.spec.md v1.2.

## Spec-derived cases

| Test ID | Level | Maps to AC | Scenario | Expected |
|---|---|---|---|---|
| employee-transfer-request.UT14 | API | AC13 | Options endpoint loaded | The employee's currentAssignment is returned alongside the reference data |
| employee-transfer-request.UT15 | Service | AC13 | Proposed location, department and role all match the current assignment | 400 UNCHANGED_ASSIGNMENT; nothing created; all three fields named |
| employee-transfer-request.UT16 | Service | AC14 | Exactly one of location, department or role changes | Accepted |
| employee-transfer-request.UT17 | Service | AC15 | Employee holds EMPLOYEE, MANAGER, HR, HRVP | Route recorded as STANDARD, MANAGER_TRANSFER, HR_TRANSFER, HR_TRANSFER |
| employee-transfer-request.UT18 | Service | AC16 | The applicable route has no reachable approver | 409 APPROVER_UNAVAILABLE; nothing created |
| employee-transfer-request.UT19 | Frontend | AC13 | Form selection matches the current assignment | Submission disabled with an explanation; no request sent |
| employee-transfer-request.UT20 | Frontend | AC14 | One dimension is then changed | The warning clears and submission is enabled |
| employee-transfer-request.UT21 | Frontend | AC13 | The server refuses an unchanged assignment the form did not catch | The refusal is reported to the employee |

## Same-assignment prevention — layered coverage

The rule is enforced in three places, and each is tested where it lives.

## TC-SAME-01 — The form refuses before submitting

- **Maps to:** AC13
- Selecting the current location, department and role disables submission and explains why
- **And** the submit handler is never called, so the client cannot send it even by pressing Enter.

## TC-SAME-02 — The service refuses, whatever the form did

- **Maps to:** AC13
- A direct API call with all three dimensions unchanged returns 400 UNCHANGED_ASSIGNMENT
- **And** names all three fields, because changing any one corrects the request
- **And** the refusal happens before persistence is consulted: neither the reference lookup nor the
  active-request lookup is reached.

## TC-SAME-03 — The database refuses, whatever the service did

- **Maps to:** AC13
- A direct INSERT whose proposed values equal its current values is refused by
  	ransfer_request_assignment_must_change
- **Rationale:** the rule is a data-integrity invariant. A future importer, migration or fix script
  must not be able to create a transfer that changes nothing.

## TC-SAME-04 — A single changed dimension remains a valid transfer

- **Maps to:** AC14
- Parameterised over location only, department only and role only: each is accepted
- **And** v1.1 Gate 1 decisions 4 to 6 therefore still hold.

## TC-SAME-05 — The form behaves without a current assignment

- **Maps to:** AC13
- **Given** an options response that omits currentAssignment
- **Then** the client check simply cannot fire, the form still submits, and the server's refusal is
  what the employee sees
- **Rationale:** the client check is a convenience. Losing it must degrade to the server's rule, not
  to a crash.

## Approval routing coverage

## TC-ROUTE-01 — The route follows the subject, not the actor

- **Maps to:** AC15
- Parameterised over each role combination, including HR + MANAGER resolving to HR_TRANSFER
- **And** the route is taken from the employee being transferred, never from who submitted.

## TC-ROUTE-02 — The route is immutable after submission

- **Maps to:** AC15
- Granting the employee a further role after submission does not change the recorded route.

## TC-ROUTE-03 — Approvers are snapshotted

- **Maps to:** AC16
- The created request records the reporting manager, the assigned HR and the department HRVP as they
  stood at submission
- **And** re-mapping the department afterwards does not change them.

## TC-ROUTE-04 — Availability refusals

- **Maps to:** AC16
- No reporting manager on a route with a manager stage → 409 APPROVER_UNAVAILABLE
- No assigned HR or HRVP on a route with an HR stage → 409
- No organisation-level authority on an escalated route → 409
- Each refusal names what is missing, creates nothing, and leaves the employee's single
  active-request slot free.

## TC-ROUTE-05 — Self-HR falls back to the HRVP

- **Maps to:** AC16
- An employee who is their own department's assigned HR is **not** counted as a reachable HR
  approver for their own transfer
- **And** submission succeeds when that department has an HRVP
- **And** is refused when it does not.

## TC-ROUTE-06 — A manager transfer needs no manager

- **Maps to:** AC15, AC16
- A MANAGER_TRANSFER submits successfully even with no reporting manager, because its route has no
  manager stage
- **And** an HR_TRANSFER submits successfully with no assigned HR, for the same reason.

## Regression coverage that must stay green

- Identity comes from the session; a client-supplied employeeId is ignored (AC8).
- Payload validation, including the effective-date rule, runs before persistence (AC3, AC5).
- An invalid organisational reference produces 404 and creates nothing (AC6).
- A second request while one is active produces 409 ACTIVE_TRANSFER_EXISTS (AC7).
- A persistence failure leaves no partial request (AC12).
- The organisational snapshot is preserved (AC11).