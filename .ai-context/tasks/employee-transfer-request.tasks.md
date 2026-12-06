# Tasks: Employee Transfer Request

## Task Set ID

`employee-transfer-request`

## Status

Implemented — T01–T22 complete (T01–T15 verified against live PostgreSQL on 2026-09-16; T16–T22 are the R2 tasks of 2026-09-18).

## Derived From

- `.ai-context/specs/employee-transfer-request.spec.md`
- `.ai-context/plans/employee-transfer-request.plan.md`

## Execution Rules

- Execute one task at a time.
- Follow Red → Green for every behaviour-bearing task.
- Write the mapped test(s) first and confirm they fail for the expected reason before implementation.
- Do not implement approval, downstream fulfilment, progress tracking, notifications, cancellation, or edit-after-submission behaviour in this task set.
- Do not invent unresolved business rules. Any implementation blocked by an open business decision must stop and surface the decision.
- Employee identity must always come from the authenticated server-side context.
- Backend validation remains authoritative even when equivalent frontend validation exists.
- Update task checkboxes only after implementation, tests, and self-review for that task are complete.

---

## Sequence

### Phase 1 — Persistence Foundation

- [x] **employee-transfer-request.T01 — Add transfer-request persistence model and migration**
  - **Scope**
    - Create the `employee_transfer_requests` persistence model/table.
    - Include the approved fields for employee identity, current organisational snapshot, proposed organisational references, effective date, optional reason, status, request number, and timestamps.
    - Add required foreign-key relationships to employee, department/business unit, location, and job-position master data.
    - Add uniqueness for `request_number`.
    - Add candidate indexes required by the reviewed plan.
  - **Acceptance:** `employee-transfer-request.AC9`, `employee-transfer-request.AC10`, `employee-transfer-request.AC11`, `employee-transfer-request.AC12`
  - **Tests:** persistence/model tests supporting `employee-transfer-request.UT10`, `UT11`, `UT12`, `UT13`
  - **Red first:** tests must demonstrate missing schema/constraints before the migration/model is implemented.
  - **Done when:** migration applies successfully, rolls back safely, relationships/constraints are verified, and tests are Green.
  - **Depends on:** employee/master-data schema from `employee-data-import`.

---

### Phase 2 — Authentication and Employee Context

- [x] **employee-transfer-request.T02 — Implement authenticated employee-context resolution**
  - **Scope**
    - Resolve the authenticated portal user to the employee record.
    - Reject unauthenticated access.
    - Reject transfer creation when the authenticated account does not resolve to a valid employee.
    - Never accept client-supplied employee ownership as authoritative.
  - **Acceptance:** `employee-transfer-request.AC1`, `employee-transfer-request.AC8`
  - **API:** `employee-transfer-request.API01`, `employee-transfer-request.API02`
  - **Tests:** `employee-transfer-request.UT01`, `employee-transfer-request.UT09`
  - **Red first:** add backend tests proving unauthenticated requests and employee-identity spoof attempts fail.
  - **Done when:** employee identity is resolved server-side and all mapped tests are Green.
  - **Depends on:** T01 only where persistence integration is required.

---

### Phase 3 — Transfer Options

- [x] **employee-transfer-request.T03 — Implement transfer-options backend API**
  - **Scope**
    - Implement `GET /api/v1/internal-transfers/options`.
    - Return department/business-unit, location, and job-position reference data required by the form.
    - Return only allowed/available values according to existing master-data rules.
    - Enforce authentication and authorisation.
    - Return safe error responses for reference-data failures.
  - **Acceptance:** `employee-transfer-request.AC1`, `employee-transfer-request.AC2`
  - **API:** `employee-transfer-request.API01`
  - **Tests:** `employee-transfer-request.UT01`, `employee-transfer-request.UT02`
  - **Red first:** API/service tests must fail before endpoint implementation.
  - **Done when:** API contract, auth behaviour, success shape, and failure handling match the spec and tests are Green.
  - **Depends on:** T02 and existing organisational reference data.

---

### Phase 4 — Request Validation

- [x] **employee-transfer-request.T04 — Implement request payload and mandatory-field validation**
  - **Scope**
    - Validate proposed department/business unit.
    - Validate proposed location.
    - Validate proposed job position.
    - Validate effective date presence.
    - Allow omitted reason.
    - Reject malformed/unexpected input safely.
    - Keep backend validation authoritative.
  - **Acceptance:** `employee-transfer-request.AC4`, `employee-transfer-request.AC5`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** `employee-transfer-request.UT04`, `employee-transfer-request.UT05`, `employee-transfer-request.UT06`
  - **Red first:** add failing tests for missing mandatory fields and valid request without reason.
  - **Done when:** validation errors match the API contract and mapped tests are Green.
  - **Depends on:** T02.

- [x] **employee-transfer-request.T05 — Implement future effective-date validation**
  - **Scope**
    - Enforce that `effectiveDate` is a valid future date at submission time.
    - Do not invent a minimum lead-time rule.
    - Isolate the date rule so a future approved lead-time decision can be added without rewriting request creation.
  - **Acceptance:** `employee-transfer-request.AC3`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** `employee-transfer-request.UT03`
  - **Red first:** past/today-invalid scenarios must fail before implementation according to the approved interpretation.
  - **Done when:** the current spec-defined future-date rule is enforced and tests are Green.
  - **Depends on:** T04.
  - **Decision guard:** stop if Gate 1 changes the effective-date rule.

- [x] **employee-transfer-request.T06 — Implement organisational reference validation**
  - **Scope**
    - Revalidate proposed department/business unit at submission time.
    - Revalidate proposed location at submission time.
    - Revalidate proposed job position at submission time.
    - Reject nonexistent or no-longer-valid references.
    - Ensure no transfer request is persisted when reference validation fails.
  - **Acceptance:** `employee-transfer-request.AC6`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** `employee-transfer-request.UT07` plus equivalent invalid-location and invalid-job-position cases in the expanded feature test suite.
  - **Red first:** service/API tests for invalid references must fail before implementation.
  - **Done when:** all three reference types are validated server-side and failure leaves no transfer record.
  - **Depends on:** T04 and existing master-data repositories.

---

### Phase 5 — Active Request Rule

- [x] **employee-transfer-request.T07 — Implement duplicate active-transfer protection**
  - **Scope**
    - Detect an existing active Internal Transfer Request for the authenticated employee.
    - Return `409 ACTIVE_TRANSFER_EXISTS`.
    - Ensure no second request is persisted.
    - Add repository/query support required for the check.
    - Handle concurrent submissions safely at backend/database level where applicable.
  - **Acceptance:** `employee-transfer-request.AC7`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** `employee-transfer-request.UT08`
  - **Red first:** add failing duplicate-request and concurrent-submission tests before implementation.
  - **Done when:** duplicate qualifying requests cannot be created and tests are Green.
  - **Depends on:** T01, T02.
  - **Decision guard:** exact statuses counted as `active` must be approved before this task is
    implemented. **Resolved:** spec decisions 3, 18 and 19 — every status except `COMPLETED` and
    `REJECTED` blocks, including `PENDING_CRO_APPROVAL`.
  - **Regression guard:** the blocking set must stay defined by exclusion. Any task that adds a
    workflow status (for example T-ESC in the approval workflow, which added
    `PENDING_CRO_APPROVAL`) must confirm the new status blocks a second submission, or state why it
    is terminal. A status list maintained by hand is the failure mode this guard exists to catch.

---

### Phase 6 — Transactional Request Creation

- [x] **employee-transfer-request.T08 — Implement transactional transfer-request creation service**
  - **Scope**
    - Resolve the authenticated employee.
    - Load the employee's current organisational assignment.
    - Capture the current department/business unit, location, job position, and manager relationship where represented by the approved data model.
    - Persist proposed organisational references.
    - Persist effective date and optional reason.
    - Generate a unique request identifier/reference.
    - Set initial status to `Submitted`.
    - Set `submitted_at`.
    - Commit exactly one complete request.
    - Roll back on persistence failure.
  - **Acceptance:** `employee-transfer-request.AC8`, `employee-transfer-request.AC9`, `employee-transfer-request.AC10`, `employee-transfer-request.AC11`, `employee-transfer-request.AC12`
  - **Tests:** `employee-transfer-request.UT09`, `UT10`, `UT11`, `UT12`, `UT13`
  - **Red first:** service/transaction tests must cover success, snapshot preservation, exactly-once creation, and rollback failure before implementation.
  - **Done when:** a valid request produces one committed `Submitted` record with preserved current/proposed state and failure produces no partial record.
  - **Depends on:** T01, T02, T04, T05, T06, T07.

- [x] **employee-transfer-request.T09 — Implement POST transfer-request API**
  - **Scope**
    - Implement `POST /api/v1/internal-transfers`.
    - Match the request payload, `201 Created` response, validation response, conflict response, and exception mapping in `employee-transfer-request.API02`.
    - Do not accept `employeeId` as request ownership.
    - Map domain/business errors to safe HTTP responses.
    - Do not expose stack traces, SQL/database details, credentials, or sensitive payload content.
  - **Acceptance:** `employee-transfer-request.AC5`, `AC6`, `AC7`, `AC8`, `AC9`, `AC10`, `AC12`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** mapped API tests for `UT05`–`UT11` and `UT13`
  - **Red first:** controller/integration contract tests must fail before endpoint implementation.
  - **Done when:** the endpoint matches the spec contract exactly and all mapped API tests are Green.
  - **Depends on:** T08.

---

### Phase 7 — Frontend Transfer Form

- [x] **employee-transfer-request.T10 — Implement Internal Transfer Request form UI**
  - **Scope**
    - Add the employee-facing transfer-request screen.
    - Load options from `employee-transfer-request.API01`.
    - Provide selectors for department/business unit, location, and job position.
    - Provide effective-date input.
    - Provide optional reason input.
    - Show required-field validation.
    - Do not expose/select another employee identity.
    - Follow existing application components, accessibility, styling, and form conventions.
  - **Acceptance:** `employee-transfer-request.AC1`, `AC2`, `AC3`, `AC4`, `AC5`
  - **API:** `employee-transfer-request.API01`
  - **Tests:** frontend component tests corresponding to `UT01`–`UT06`
  - **Red first:** React/component tests for rendering, option loading, required fields, date validation, and optional reason must fail before UI implementation.
  - **Done when:** form behaviour satisfies mapped ACs and frontend tests are Green.
  - **Depends on:** T03.

- [x] **employee-transfer-request.T11 — Implement frontend submission and response handling**
  - **Scope**
    - Submit valid form data to `employee-transfer-request.API02`.
    - Disable/restrict repeated submit while a request is in flight.
    - Display successful submission confirmation with returned request information.
    - Display field-level validation errors.
    - Display active-request conflict safely.
    - Display generic controlled server failures.
    - Preserve/recover appropriate form state on failed submission according to existing UX conventions.
  - **Acceptance:** `employee-transfer-request.AC4`, `AC5`, `AC7`, `AC9`, `AC10`, `AC12`
  - **API:** `employee-transfer-request.API02`
  - **Tests:** frontend integration tests covering successful submission, validation errors, `409`, `500`, and double-submit prevention.
  - **Red first:** add failing frontend submission tests before implementation.
  - **Done when:** success/error/duplicate-submit behaviours are verified and all mapped frontend tests are Green.
  - **Depends on:** T09, T10.

---

### Phase 8 — Security and Failure-Path Verification

- [x] **employee-transfer-request.T12 — Verify security, manipulation, and failure paths**
  - **Scope**
    - Verify unauthenticated access is rejected.
    - Verify unauthorised access is rejected where applicable.
    - Verify employee identity spoofing is impossible through payload manipulation.
    - Verify organisational IDs are revalidated server-side.
    - Verify transfer reason is treated as untrusted text.
    - Verify parameterised persistence/data-access patterns.
    - Verify safe API errors.
    - Verify sensitive employee/request information is not dumped into logs.
    - Verify database failure rolls back request creation.
  - **Acceptance:** `employee-transfer-request.AC6`, `AC8`, `AC12`
  - **Tests:** `employee-transfer-request.UT07`, `UT09`, `UT13` plus expanded negative/security cases.
  - **Red first:** add any missing security/failure tests before applying fixes.
  - **Done when:** security checklist items relevant to this feature pass and no mapped failure path leaves inconsistent state.
  - **Depends on:** T09, T11.

---

### Phase 9 — Expanded Feature Test Cases

- [x] **employee-transfer-request.T13 — Complete expanded feature test-case artefact**
  - **Scope**
    - Create/update `.ai-context/test_cases/employee-transfer-request.test_cases.md`.
    - Preserve the spec-derived `UT01`–`UT13` IDs.
    - Expand coverage for frontend, backend, negative, validation, concurrency, security, and failure scenarios.
    - Keep cross-feature workflow tests out of this file; place those later in `.ai-context/test_cases/_integration.md`.
    - Map every test case back to its AC/API/task where applicable.
  - **Acceptance:** `employee-transfer-request.AC1`–`employee-transfer-request.AC12`
  - **Tests:** `employee-transfer-request.UT01`–`employee-transfer-request.UT13`
  - **Done when:** every AC has test coverage and the test-case artefact can be used for Gate 2 traceability.
  - **Depends on:** may be started before implementation; must be complete before Gate 2.

---

### Phase 10 — Architecture and Traceability

- [x] **employee-transfer-request.T14 — Update architecture documentation**
  - **Scope**
    - Update `.ai-context/architecture.md` with the approved `employee_transfer_requests` model.
    - Document employee-to-transfer relationship.
    - Document current and proposed organisational references.
    - Document request identifier strategy.
    - Document initial `Submitted` state only.
    - Document approved foreign keys, constraints, and indexes.
    - Document request-submission flow and relevant integration points.
    - Do not define the complete approval/workflow state machine here yet.
  - **Acceptance:** supports architectural traceability for `AC9`, `AC10`, `AC11`, `AC12`
  - **Done when:** architecture documentation matches the implemented/reviewed design and contains no deferred workflow decisions.
  - **Depends on:** T01, T08, reviewed implementation decisions.

- [x] **employee-transfer-request.T15 — Run feature-level traceability and Gate 2 readiness check**
  - **Scope**
    - Verify every AC (`AC1`–`AC12`) maps to implemented behaviour and passing tests.
    - Verify `API01` and `API02` match the approved specification.
    - Verify test-first evidence exists for behaviour-bearing implementation tasks.
    - Verify no deferred approval/downstream/status/notification behaviour was introduced.
    - Verify security requirements and constitution checks.
    - Verify architecture documentation is current.
    - Prepare evidence needed for Gate 2 review.
  - **Acceptance:** `employee-transfer-request.AC1`–`employee-transfer-request.AC12`
  - **Tests:** `employee-transfer-request.UT01`–`employee-transfer-request.UT13` plus expanded feature tests
  - **Done when:** the feature is traceable from Spec → Plan → Task → Test → Implementation and is ready for Gate 2.
  - **Depends on:** T01–T14.

---

## Task-to-Acceptance-Criteria Traceability

| Task | Acceptance Criteria |
|---|---|
| T01 | AC9, AC10, AC11, AC12 |
| T02 | AC1, AC8 |
| T03 | AC1, AC2 |
| T04 | AC4, AC5 |
| T05 | AC3 |
| T06 | AC6 |
| T07 | AC7 |
| T08 | AC8, AC9, AC10, AC11, AC12 |
| T09 | AC5, AC6, AC7, AC8, AC9, AC10, AC12 |
| T10 | AC1, AC2, AC3, AC4, AC5 |
| T11 | AC4, AC5, AC7, AC9, AC10, AC12 |
| T12 | AC6, AC8, AC12 |
| T13 | AC1–AC12 |
| T14 | AC9, AC10, AC11, AC12 |
| T15 | AC1–AC12 |

---

## Task-to-API Traceability

| API | Tasks |
|---|---|
| `employee-transfer-request.API01` | T02, T03, T10 |
| `employee-transfer-request.API02` | T02, T04, T05, T06, T07, T08, T09, T11, T12 |

---

## Open-Decision Guards

The following items from the specification must not be silently decided by an implementation agent:

1. Employee eligibility conditions.
2. Minimum effective-date lead time, if any.
3. Exact statuses considered `active`.
4. Whether same-department / different-location-or-role transfers are allowed.
5. Whether same-location / different-department-or-role transfers are allowed.
6. Department/location/job-position combination constraints.
7. Cancellation after submission.
8. Editing after submission.
9. Maximum transfer-reason length.
10. Behaviour when organisational reference data changes after submission.

Tasks affected by an unresolved decision must remain **Not Started** or be marked **Blocked** until the corresponding business decision is approved.

---

# Revision R2 — Same-Assignment Prevention and Approval Routing (2026-09-18)

Derived from employee-transfer-request.spec.md v1.2 and
employee-transfer-request.plan.md "Revision R2".

> **Renumbered 2026-12-06.** R2 originally numbered its first two tasks `T14` and `T15`, which collided with the
> original `T14` (architecture documentation) and `T15` (traceability). Task IDs are stable and never reused
> (blueprint §9), so the R2 tasks are now `T21` and `T22`. `T16`–`T20` were already unique and are unchanged.

## employee-transfer-request.T21 — Employee context carries the full organisational mapping

**Objective**

Read the employee's complete organisational mapping, including Assigned HR and HRVP and their own
portal roles, in one query.

**Scope**

`findEmployeeByPortalUserId` reads employee_org_assignments and aggregates the employee's roles in
the same statement. EmployeeContext gains hrEmployeeId, hrvpEmployeeId and 
oles.

- **Acceptance Mapping** — AC15, AC16
- **Spec Test Mapping** — UT17
- **Done when** one round trip yields the department, location, job position, manager, Assigned HR,
  HRVP and roles.

## employee-transfer-request.T22 — Current assignment on the options contract

**Objective**

Let the form apply the same-assignment rule before submission.

**Scope**

GET /options returns currentAssignment { departmentId, locationId, jobPositionId }. It exposes
only the employee's own assignment and carries no authorisation weight.

- **Acceptance Mapping** — AC13
- **Spec Test Mapping** — UT14

## employee-transfer-request.T16 — Same-assignment prevention, server side

**Objective**

Refuse a request that changes nothing.

**Scope**

Immediately after payload parsing and before any reference lookup, refuse with
400 UNCHANGED_ASSIGNMENT when the proposed department, location **and** job position all match the
employee's current assignment. Name all three fields, because changing any one corrects the request.

- **Acceptance Mapping** — AC13, AC14
- **Spec Test Mapping** — UT15, UT16
- **Done when** the unchanged case is refused before persistence is consulted, and each
  single-dimension change is accepted.

## employee-transfer-request.T17 — Same-assignment prevention, database

**Objective**

Make the rule a data-integrity invariant, not only an input rule.

**Scope**

transfer_request_assignment_must_change on employee_transfer_requests, added NOT VALID so an
existing demo row is not rewritten while every new and updated row is checked.

- **Acceptance Mapping** — AC13
- **Done when** an INSERT whose proposed values equal its current values is refused by PostgreSQL.

## employee-transfer-request.T18 — Same-assignment prevention, form

**Objective**

Tell the employee before they submit.

**Scope**

Derive the unchanged state from currentAssignment, show an explanation, and disable submission.
Clear it as soon as one dimension changes. Behave correctly when currentAssignment is absent: the
client check simply cannot fire, and the server's refusal is reported.

- **Acceptance Mapping** — AC13, AC14
- **Spec Test Mapping** — UT19, UT20, UT21

## employee-transfer-request.T19 — Approval route determination and approver snapshot

**Objective**

Fix the approval chain and its approvers at submission.

**Scope**

- Classify the route with `routeForSubjectRoles` from the **subject's** roles, imported from
  `transfer-approval` so the classification and the stage table stay together.
- Persist `approval_route`, current_hr_employee_id and current_hrvp_employee_id alongside the
  existing manager snapshot.
- Report `approvalRoute` on the creation response.

- **Acceptance Mapping** — AC15, AC16
- **Spec Test Mapping** — UT17
- **Done when** each role combination records the expected route, including HR+MANAGER resolving to
  HR_TRANSFER, and a later role grant does not re-route an existing request.

## employee-transfer-request.T20 — Approver availability at submission

**Objective**

Refuse a request whose route has no reachable approver, rather than stalling it.

**Scope**

Refuse with 409 APPROVER_UNAVAILABLE when a route with a manager stage has no Reporting Manager, a
route with an HR stage has no Assigned HR or HRVP other than the employee themselves, or an
escalated route has no organisation-level authority. Name what is missing and nothing more.

- **Acceptance Mapping** — AC16
- **Spec Test Mapping** — UT18
- **Done when** each missing approver is refused, an employee who is their own department's HR falls
  back to the HRVP, and the employee's single active-request slot is left free.

## Unchanged by R2

Identity from the session, payload validation, reference revalidation at submission, the
one-active-request rule and the atomic insert. Their tests remain green.