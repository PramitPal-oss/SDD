# Project Context — Employee Internal Transfer Digital Journey

## 1. Project Overview

The Employee Internal Transfer Digital Journey is a feature of the organisation's existing **One-Point Employee Portal**.

The portal already provides employees access to organisational services such as HR, payroll, IT, learning, and facilities.

The purpose of this project is to digitise and orchestrate the internal employee transfer journey so that an employee can initiate and track a transfer request from a single portal instead of coordinating separately with multiple organisational teams and systems.

The solution will provide a unified workflow covering transfer initiation, manager confirmation, HR validation and approval, organisational updates, required downstream activities, and final completion notification.

---

## 2. Business Problem

The existing internal transfer process requires coordination between multiple stakeholders and systems.

A typical transfer may involve:

1. Employee discusses the proposed transfer with the current manager.
2. Manager confirms the transfer.
3. HR validates the employee's eligibility.
4. Employee organisational information is updated.
5. Payroll may require updates.
6. IT may need to provision or remove system access.
7. Facilities may need to arrange services for the employee's new location.
8. Employee receives confirmation after the required activities are completed.

Because these activities are distributed across teams and systems, employees do not currently have a single digital view of the overall transfer progress.

The project will provide that unified journey through the One-Point Employee Portal.

---

## 3. Business Objective

Provide employees with a single digital journey through which they can:

- Initiate an internal transfer request.
- Select a proposed department/business unit.
- Select a proposed location.
- Select a proposed role/job position.
- Specify an effective date.
- Provide an optional transfer reason.
- Submit the transfer request.
- Track the current transfer status.
- View which stakeholder currently has a pending action.
- Receive confirmation when the transfer process is completed.

The portal will orchestrate the workflow between the employee, current manager, HR, organisational administration, and applicable downstream organisational services.

---

## 4. Primary Users and Stakeholders

### Employee

The employee is the initiator and primary beneficiary of the digital journey.

The employee can:

- Create a transfer request.
- Provide proposed transfer information.
- Submit the request.
- Track request status.
- View pending stakeholder actions.
- View the final outcome.

### Current Manager

The employee's current manager participates in the approval workflow and confirms the proposed transfer before it proceeds to HR.

### HR

HR validates the employee's eligibility and approves the transfer from the HR perspective.

### Organisational Administration

Responsible for applying the approved organisational changes to the employee's organisational information.

### Payroll

Participates when the approved transfer requires payroll-related changes.

### IT

Participates when the transfer requires provisioning, modification, or removal of system access.

### Facilities

Participates when the transfer requires location-related facilities arrangements.

---

## 5. High-Level Business Journey

The expected journey is:

**Employee Initiation → Manager Confirmation → HR Validation & Approval → Organisational Update → Downstream Fulfilment → Completion**

### Stage 1 — Employee Initiation

The authenticated employee creates an internal transfer request through the One-Point Employee Portal.

The employee provides:

- Proposed department/business unit.
- Proposed location.
- Proposed role/job position.
- Effective date.
- Optional reason.

The employee then submits the request.

### Stage 2 — Manager Confirmation

The submitted request is routed to the employee's current manager.

The manager reviews and confirms the transfer request.

### Stage 3 — HR Validation and Approval

After manager confirmation, HR validates transfer eligibility and approves the request.

### Stage 4 — Organisational Update

After HR approval, the employee's organisational information is updated according to the approved transfer.

### Stage 5 — Downstream Fulfilment

The portal coordinates required downstream activities.

Depending on the transfer, these may include:

- Payroll updates.
- IT access provisioning/removal.
- Facilities arrangements.

Not every transfer necessarily requires every downstream activity.

### Stage 6 — Completion

The transfer request is completed after all required activities have been successfully completed.

The employee can see the final status through the portal and receives completion confirmation.

---

## 6. Authentication and User Context

The project does **not** introduce a new employee registration or account-creation workflow.

Users are assumed to already exist within the organisation and authenticate through the existing One-Point Employee Portal authentication mechanism.

The application uses the authenticated user's identity to determine:

- Employee identity.
- Employee organisational information.
- Current manager relationship.
- Role-based permissions.
- Request ownership.
- Actions available to the user.

For assessment/demo purposes, controlled employee master data may be populated through a seed/import mechanism rather than implementing employee self-registration.

Authentication itself is therefore treated as an existing platform capability.

---

## 7. Core Domain Concepts

### Employee

Represents an existing organisational employee.

Relevant information includes:

- Employee identifier.
- Employee name.
- Current department/business unit.
- Current location.
- Current role/job position.
- Current manager.
- Portal role/permissions.

### Transfer Request

Represents the employee's requested organisational transfer.

Core information includes:

- Request identifier.
- Employee identifier.
- Current organisational information.
- Proposed department/business unit.
- Proposed location.
- Proposed role/job position.
- Effective date.
- Optional reason.
- Current workflow status.
- Pending stakeholder/action.
- Created and updated timestamps.

### Workflow Action

Represents an action performed by a stakeholder during the transfer journey.

Examples include:

- Manager confirmation.
- HR approval.
- Organisational update.
- Payroll fulfilment.
- IT fulfilment.
- Facilities fulfilment.

### Downstream Activity

Represents a fulfilment activity required after approval.

A downstream activity is created only when that service is applicable to the approved transfer.

---

## 8. System Responsibilities

The Employee Internal Transfer solution is responsible for:

- Capturing transfer requests.
- Validating submitted transfer data.
- Maintaining transfer workflow state.
- Enforcing role-based workflow actions.
- Recording stakeholder actions.
- Determining pending actions.
- Coordinating required downstream activities.
- Tracking downstream activity progress.
- Presenting a unified progress view.
- Maintaining an audit trail.
- Completing the request when required activities are complete.

---

## 9. External / Existing Capabilities

The solution depends on organisational capabilities outside the transfer module.

These include:

- Existing One-Point Employee Portal authentication.
- Employee/master organisational data.
- Department/business-unit data.
- Location data.
- Role/job-position data.
- Manager relationships.
- Payroll processes/system.
- IT provisioning processes/system.
- Facilities processes/system.

The transfer module should integrate with these capabilities through isolated service/integration boundaries rather than tightly coupling workflow logic to external systems.

---

## 10. Technology Context

The project follows the technology constraints established in `constitution.md`.

### Frontend

- React
- TypeScript
- React Router
- TanStack Query
- Axios

### Backend

- Node.js
- TypeScript
- Express
- Zod

### Data

- PostgreSQL as the system of record.
- Redis may be used only for transient concerns where justified.

### Communication

- REST APIs.
- JSON request/response contracts.

---

## 11. Architectural Direction

The solution follows a modular layered architecture.

The main logical areas are:

- Presentation layer.
- API/controller layer.
- Application/service layer.
- Domain/workflow layer.
- Persistence layer.
- Integration layer.

Transfer workflow rules remain inside the transfer domain/application layer rather than being distributed across controllers or UI components.

External organisational systems are accessed through dedicated adapters/services.

---

## 12. Security Context

The system must:

- Use the existing portal authentication context.
- Enforce authorization on the backend.
- Validate request ownership.
- Validate stakeholder permissions before workflow actions.
- Prevent users from acting on requests for which they are not authorised.
- Validate all external input.
- Avoid unnecessary PII in logs.
- Avoid secrets in source code or SDD artefacts.
- Maintain auditability of workflow actions.

The frontend may hide unavailable actions for usability, but frontend visibility is never treated as authorization.

---

## 13. Reliability Context

The transfer workflow spans multiple stakeholders and potentially multiple downstream services.

Therefore:

- Workflow state must be explicit and persisted.
- External integration failures must not corrupt the transfer state.
- Retryable downstream operations should be idempotent.
- Partial downstream failures must remain visible.
- Successful downstream operations should not be repeated unnecessarily.
- A transfer must not be marked complete until all required activities are complete.

---

## 14. Data Ownership

PostgreSQL is the authoritative datastore for transfer workflow information owned by this module.

The transfer module owns:

- Transfer request data.
- Transfer workflow state.
- Stakeholder action history.
- Required downstream activity tracking.
- Transfer audit information.

Existing employee and organisational master information remains owned by the appropriate organisational source/system.

The transfer module should reference or consume that information rather than becoming a second employee-master system.

---

## 15. Out of Scope

The following are outside the current assessment scope:

- Employee self-registration.
- Creation of new portal user accounts.
- Replacement of the organisation's authentication system.
- Building complete Payroll, IT, or Facilities systems.
- Workforce/bench allocation management.
- General employee lifecycle management.
- Organisation-wide employee-master management.
- Unrelated HR workflows.

The project focuses specifically on the **Employee Internal Transfer Digital Journey**.

---

## 16. SDD Working Context

Development follows INT's Specification-Driven Development/Delivery methodology.

The artefact chain is:

**BRD → Spec → Gate 1 → Plan → Tasks → Test First → Implementation → Gate 2 → Release**

Relevant repository context:

```text
.ai-context/
├── BRD.md
├── constitution.md
├── project_context.md
├── architecture.md
├── status.md
├── specs/
├── plans/
├── tasks/
├── test_cases/
├── decisions/
└── prompt_history.md
```

Feature implementation must be driven by approved specifications and independently identifiable acceptance criteria and tasks.

The project context provides orientation only. Feature-specific behaviour belongs in the relevant specification.