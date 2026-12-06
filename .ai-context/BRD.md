# Business Requirements Document

## Programme: Employee Internal Transfer Digital Journey

## Revision History

| Revision | Date | Change |
|---|---|---|
| R1 | 2026-08-27 | Initial Internal Transfer journey, employee data import, portal sign-in. |
| **R2** | **2026-09-18** | **Employee organisational mapping (Location, Department, Role, Reporting Manager, Assigned HR/HRVP); department → HR mapping; organisation-level authority (CRO); role-dependent approval routes for Manager and HR transfers; same-assignment transfer prevention; relationship-based employee data access. See §17.** |
| **R3** | **2026-12-06** | **Demo environment reset (BR-037); the BRD register entry added in the blueprint §7 format; two interface behaviours recorded as acceptance criteria. Changes no previously approved business rule. See §18.** |

Revision R2 changes previously specified behaviour in two places. Both conflicts, and the proposed
resolution for each, are recorded in §17 and in
`decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md`. Where R2 needed a decision the
business has not made — most importantly the identity of the organisation-level approver — that
decision is labelled a **proposed design decision** and is listed in §17.3, not presented as an
existing business requirement.

---

## Register Entry

Format per the INT SDD blueprint §7: one numbered entry per business need, each feeding **one** specification, which links back as `.ai-context/BRD.md#BRD-NNN`. The `BR-xxx` requirements in §8 are the detail each entry groups. **Sponsor** and **Priority** are not stated in the source requirement for any entry — to be confirmed by the business.

### BRD-001: Employee Data Import

**Raised by:** The assessment brief (employee master data must exist before any journey); R2 added organisational columns.
**Business need:** Load the employee master data, with organisational relationships, so every other journey has people to act on.
**Requirements:** BR-022, BR-027, BR-036 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** ADR-0001 (the Super Administrator performs the import); Gate 1 decisions in the spec.
**Open at BRD stage:** Sponsor and priority not stated in the source.
**Specification:** `.ai-context/specs/employee-data-import.spec.md`

### BRD-002: Portal Sign-In and Role-Based Access

**Raised by:** Needed to demonstrate role-based journeys without the hosting portal's identity provider.
**Business need:** Let a seeded portal user sign in, hold a session, sign out, and see only what their role allows.
**Requirements:** BR-019, BR-023, BR-024, BR-025, BR-026, BR-027, BR-028 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** ADR-0001, ADR-0002.
**Open at BRD stage:** Demo mechanism only; the hosting portal's adapter replaces it in production.
**Specification:** `.ai-context/specs/portal-authentication.spec.md`

### BRD-003: Employee Organisational Mapping

**Raised by:** Revision R2.
**Business need:** Know each employee's location, department, role, manager and Assigned HR/HRVP, and show them.
**Requirements:** BR-029, BR-030, BR-031 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** ADR-0003.
**Open at BRD stage:** Identity of the organisation-level approver is a proposed design decision (§17.3).
**Specification:** `.ai-context/specs/employee-organisation-mapping.spec.md`

### BRD-004: Employee Data Access Control

**Raised by:** Revision R2.
**Business need:** Decide, in one place, which user may see which employee's data, and keep organisation-wide read separate from write.
**Requirements:** BR-034, BR-035 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** ADR-0003 D4.
**Open at BRD stage:** None recorded.
**Specification:** `.ai-context/specs/employee-data-access-control.spec.md`

### BRD-005: Initiate Internal Transfer Request

**Raised by:** The assessment brief, §3.
**Business need:** An employee requests a transfer: new department, location, role, effective date, optional reason.
**Requirements:** BR-001 to BR-009, BR-032 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** Gate 1 decisions 1–19 in the spec.
**Open at BRD stage:** Cancellation and resubmission out of scope (§15).
**Specification:** `.ai-context/specs/employee-transfer-request.spec.md`

### BRD-006: Transfer Approval

**Raised by:** The assessment brief; R2 added role-dependent routes.
**Business need:** Manager and HR (or the organisation-level authority) approve or reject, with an audit trail.
**Requirements:** BR-010, BR-011, BR-033 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** ADR-0003; Gate 1 decisions; BRD §17.2 CR-001, CR-002.
**Open at BRD stage:** §17.4 open business decisions.
**Specification:** `.ai-context/specs/transfer-approval-workflow.spec.md`

### BRD-007: Downstream Fulfilment

**Raised by:** The assessment brief.
**Business need:** After approval, orchestrate organisational, Payroll, IT and Facilities activities.
**Requirements:** BR-012, BR-013, BR-014, BR-015 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** Gate 1 decisions in the spec.
**Open at BRD stage:** Payroll, IT and Facilities contracts not supplied; simulated adapters.
**Specification:** `.ai-context/specs/transfer-downstream-orchestration.spec.md`

### BRD-008: Transfer Status Tracking

**Raised by:** The assessment brief.
**Business need:** The employee sees current status, journey progress and who an action is pending with.
**Requirements:** BR-016, BR-017, BR-018 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** Gate 1 decisions in the spec.
**Open at BRD stage:** None recorded.
**Specification:** `.ai-context/specs/transfer-status-tracking.spec.md`

### BRD-009: Completion and Employee Confirmation

**Raised by:** The assessment brief.
**Business need:** Complete the transfer only when required activities finish, and confirm to the employee.
**Requirements:** BR-020, BR-021 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** Gate 1 decisions in the spec.
**Open at BRD stage:** Rejection and intermediate notifications out of scope.
**Specification:** `.ai-context/specs/transfer-completion-notification.spec.md`

### BRD-010: Demo Environment Reset

**Raised by:** The demonstration need (prompt_history 20.7); Revision R3.
**Business need:** Return the local demo to an empty organisation so the import can be shown live.
**Requirements:** BR-037 (§8)
**Sponsor / Priority:** Not stated in the source requirement.
**Decided:** None — the spec is a Draft.
**Open at BRD stage:** Spec OD-001, OD-002.
**Specification:** `.ai-context/specs/demo-data-reset.spec.md`

---

## 1. Document Purpose

This Business Requirements Document defines the business requirements for digitising the Employee Internal Transfer journey through the organisation's One-Point Employee Portal.

The objective is to provide employees with a single digital experience to initiate an internal transfer request and track its progress while the required organisational stakeholders complete their respective activities.

---

## 2. Business Background

Currently, an employee requesting an internal transfer may need to coordinate with multiple teams and systems.

The existing journey may involve:

1. Discussion between the employee and the current manager.
2. Manager confirmation of the proposed transfer.
3. HR validation of employee eligibility.
4. Update of employee organisational information.
5. Payroll-related updates where required.
6. IT access provisioning or de-provisioning.
7. Facilities-related activities for the employee's new location.
8. Final confirmation to the employee.

The organisation intends to simplify this fragmented process by enabling the complete employee-facing journey through the One-Point Employee Portal.

---

## 3. Business Objective

The objective of the Employee Internal Transfer Digital Journey is to:

- provide employees with a single portal-based transfer request experience;
- reduce manual coordination between employees and internal support teams;
- improve visibility of transfer progress;
- provide transparency regarding pending stakeholder activities;
- coordinate the required downstream organisational activities;
- provide final confirmation once the internal transfer process has been completed.

---

## 4. Scope

The solution will allow an authenticated employee to initiate and track an Internal Transfer Request through the One-Point Employee Portal.

The journey will include:

- portal sign-in as an existing employee or employee-data administrator;
- selection of the proposed department or business unit;
- selection of the proposed work location;
- selection of the proposed role or job position;
- selection of the proposed effective date;
- optional entry of a transfer reason;
- submission of the Internal Transfer Request;
- manager confirmation;
- HR validation and approval;
- downstream organisational activities;
- employee visibility of request status;
- employee visibility of pending stakeholder actions;
- final transfer completion confirmation.

Employee, Manager, HR, and Super Administrator users are assumed to already exist within the organisation and have access to the One-Point Employee Portal.

Employee registration and enterprise account creation are not part of this journey. Portal sign-in identifies which existing portal user is acting; it does not create, invite or provision accounts.

---

## 5. Primary User

### Employee

An authenticated employee of the organisation who wishes to transfer internally to another department, business unit, location, or role.

The employee initiates the Internal Transfer Request and tracks its progress through the One-Point Employee Portal.

---

## 6. Business Stakeholders

The Internal Transfer journey involves the following stakeholders.

### 6.1 Employee

Responsible for:

- initiating the request;
- selecting the proposed transfer details;
- providing the proposed effective date;
- optionally entering the reason for transfer;
- submitting the request;
- tracking request progress.

### 6.2 Current Manager

Responsible for:

- viewing Internal Transfer Requests assigned to them;
- reviewing the employee's proposed transfer;
- confirming the Internal Transfer Request.

### 6.3 Human Resources

Responsible for:

- viewing Internal Transfer Requests awaiting HR action;
- validating employee eligibility;
- reviewing the proposed transfer;
- approving the transfer for downstream processing.

### 6.4 Organisational Administration

Responsible for updating the employee's organisational information after approval.

### 6.5 Payroll

Responsible for processing payroll-related changes when the employee's transfer requires such changes.

### 6.6 Information Technology

Responsible for adjusting the employee's system access according to the new department, location, or role.

### 6.7 Facilities

Responsible for supporting location-related requirements where the employee's workplace changes.

### 6.8 Employee Data Administration

Responsible for:

- loading the employee master data on which the Internal Transfer journey depends;
- downloading the standard employee import template;
- uploading the employee import workbook;
- correcting rejected import data and uploading it again.

This stakeholder does not participate in the Internal Transfer approval journey.

### 6.9 HR Vice President — R2

The HR Vice President is the HR escalation point for a department.

Responsible for:

- oversight of the employees within the departments they cover;
- acting as the approving HR stakeholder where the department's assigned HR cannot act, for example
  because that HR user is the subject of the transfer or reports to the employee being transferred.

An HR Vice President is themselves an employee with a location, a department and a reporting
manager.

### 6.10 Organisation-Level Authority — R2

An organisation-level authority participates in escalated approvals — those raised by a Manager or
by an HR user, where the standard stakeholders cannot provide an impartial decision.

Responsible for:

- reviewing and approving or rejecting escalated Internal Transfer Requests;
- organisation-wide oversight of employee organisational information for that purpose.

This stakeholder has organisation-wide **visibility** for the purpose of escalated approvals. That
visibility does not carry authority to change employee data, to import employee master data, or to
perform downstream fulfilment activities.

The specific organisation-level role used by the solution is a **proposed design decision**
(§17.3, PDD-001) because the business has not named this approver.

### 6.11 Portal Access Roles

Users participating in the Internal Transfer journey shall have access according to their organisational role.

#### Employee

The Employee can:

- initiate an Internal Transfer Request;
- enter proposed transfer information;
- submit the request;
- view their own Internal Transfer Request;
- view the current request status;
- view pending stakeholder activities;
- view the completed transfer journey.

#### `Manager`

The Manager can:

- view Internal Transfer Requests assigned to them;
- review requests raised by employees reporting to them;
- confirm an assigned Internal Transfer Request.

#### HR

HR can:

- view requests awaiting HR action;
- review employee transfer information;
- validate employee eligibility;
- approve the Internal Transfer Request for downstream fulfilment.

#### Super Administrator

The Super Administrator can:

- sign in to the portal as an employee-data administrator;
- download the standard employee import template;
- import employee master data into the portal.

The Super Administrator does not initiate, confirm, validate or approve Internal Transfer Requests.

#### HR Vice President — R2

The HR Vice President can:

- view the employee information of the departments they cover;
- act as the approving HR stakeholder for a request where the department's assigned HR cannot act.

#### Organisation-Level Authority — R2

The organisation-level authority can:

- view employee organisational information across the organisation;
- view Internal Transfer Requests across the organisation;
- approve or reject an escalated Internal Transfer Request.

The organisation-level authority cannot:

- change employee organisational information;
- import employee master data;
- perform or record downstream fulfilment activities;
- initiate an Internal Transfer Request through this journey (§17.3, PDD-011).

A user shall only perform actions permitted by their assigned organisational role.

Holding an organisational role is not by itself sufficient to reach a particular employee's
information. Access additionally requires an organisational relationship to that employee
(BR-034, BUS-RULE-030).

---

## 7. Proposed Business Journey

The proposed Internal Transfer journey will follow the sequence below.

### Stage 0 — Portal Sign-In

The user signs in to the One-Point Employee Portal and the portal establishes which existing portal user is acting and which organisational role that user holds.

The portal presents only the functionality permitted by that role.

### Stage 1 — Employee Initiates Transfer

The signed-in employee selects the option to initiate an Internal Transfer Request.

### Stage 2 — Employee Provides Transfer Details

The employee provides:

- proposed department or business unit;
- proposed location;
- proposed role or job position;
- proposed effective date;
- optional transfer reason.

The employee's existing organisational information is available to the portal and is used as the current-state information for the transfer journey.

### Stage 3 — Employee Reviews and Submits Request

The employee reviews the entered information and submits the Internal Transfer Request.

The system creates a unique Internal Transfer Request and records the submission.

### Stage 4 — Manager Confirmation

The request is routed to the employee's current manager.

The manager can view the request from their pending actions and confirms the proposed transfer.

### Stage 5 — HR Validation and Approval

After manager confirmation, the request is routed to HR.

HR validates that the employee is eligible for the Internal Transfer and approves the request.

### Stage 6 — Downstream Fulfilment

After HR approval, the portal coordinates the required downstream activities.

Depending on the transfer, these activities may include:

- employee organisational-data update;
- Payroll update;
- IT access provisioning or removal;
- Facilities-related preparation.

### Stage 7 — Transfer Completion

Once all required downstream activities are completed, the Internal Transfer Request is marked as completed.

### Stage 8 — Employee Confirmation

The employee receives confirmation that the Internal Transfer has been completed.

The employee can view the completed request and its journey status from the portal.

---

## 8. Business Requirements

### BR-001 — Initiate Internal Transfer

The employee shall be able to initiate an Internal Transfer Request from the One-Point Employee Portal.

---

### BR-002 — Existing Employee Information

The Internal Transfer journey shall use the employee's existing organisational information.

The available employee information shall include, where applicable:

- Employee ID;
- Employee Name;
- Corporate Email;
- Current Department / Business Unit;
- Current Location;
- Current Role / Job Position;
- Current Manager;
- Employment Status.

---

### BR-003 — Select Department / Business Unit

The employee shall be able to select the proposed new department or business unit from the available organisational structure.

---

### BR-004 — Select Location

The employee shall be able to select the proposed new work location.

---

### BR-005 — Select Role / Job Position

The employee shall be able to select the proposed role or job position for the new assignment.

---

### BR-006 — Effective Date

The employee shall be able to provide the proposed effective date of the Internal Transfer.

For this assessment, the effective date will be a current or future date.

---

### BR-007 — Transfer Reason

The employee shall be able to optionally provide a reason for the transfer.

The reason shall not be mandatory for submission.

---

### BR-008 — Review Transfer Information

Before submission, the employee shall be able to review the entered transfer information.

---

### BR-009 — Submit Transfer Request

The employee shall be able to submit the completed Internal Transfer Request.

Upon submission, the system shall create a unique transfer request reference.

---

### BR-010 — Manager Confirmation

The submitted request shall be routed to the employee's current manager for confirmation.

The manager shall be able to view the request assigned to them.

The Internal Transfer journey shall proceed to HR after manager confirmation.

---

### BR-011 — HR Validation

After manager confirmation, the request shall be made available to HR for validation.

HR shall validate the employee's eligibility for the Internal Transfer.

For the positive journey covered by this assessment, the employee will be considered eligible and HR will approve the request.

---

### BR-012 — Organisational Information Update

After HR approval, the employee's organisational information shall be updated according to the approved transfer.

The update may include:

- department/business unit;
- role/job position;
- location;
- effective date.

---

### BR-013 — Payroll Activity

Where the approved transfer requires a Payroll-related change, the relevant Payroll activity shall be initiated.

---

### BR-014 — IT Activity

The relevant IT activities shall be initiated after approval.

These may include:

- provisioning access required for the new role;
- modifying existing access;
- removing access that is no longer required.

---

### BR-015 — Facilities Activity

Where the employee's location changes, the required Facilities activities shall be initiated for the new location.

---

### BR-016 — Request Status

The employee shall be able to view the current status of their Internal Transfer Request.

---

### BR-017 — Pending Stakeholder Actions

The employee shall be able to view which stakeholder activity is currently pending.

The employee-facing view shall show the relevant business function, such as:

- Manager;
- HR;
- Organisational Administration;
- Payroll;
- IT;
- Facilities.

---

### BR-018 — Journey Progress

The employee shall be able to view the overall progress of the Internal Transfer journey.

Completed activities and the current activity shall be distinguishable.

---

### BR-019 — Role-Based Access

The Internal Transfer journey shall provide functionality according to the organisational role of the authenticated user.

Employees, Managers, and HR users shall only be able to perform actions permitted by their respective roles.

---

### BR-020 — Completion

The Internal Transfer Request shall be considered completed once:

- manager confirmation is completed;
- HR approval is completed;
- required organisational information is updated;
- applicable Payroll activity is completed;
- applicable IT activity is completed;
- applicable Facilities activity is completed.

---

### BR-021 — Employee Confirmation

Once the Internal Transfer Request is completed, the employee shall receive confirmation through the One-Point Employee Portal.

---

### BR-022 — Employee Import Template

An authorised employee-data administrator shall be able to download a standard Excel template from the employee import screen. The template shall contain the supported import columns and fictional example data only so that administrators can prepare a compatible workbook without exposing employee information.

---

### BR-023 — Portal Sign-In

A user shall be able to sign in to the One-Point Employee Portal before using any Internal Transfer functionality.

Sign-in shall identify the user against existing portal users and shall establish the organisational role or roles that user holds.

An unauthenticated user shall not be able to reach Internal Transfer or employee-administration functionality.

---

### BR-024 — Signed-In Session

Once a user has signed in, the portal shall maintain that user's identity for the duration of the session so that the user is not asked to identify themselves for every action.

The portal shall display who is currently signed in and the organisational role under which they are acting.

---

### BR-025 — Sign Out

A signed-in user shall be able to sign out of the portal.

After signing out, the session shall no longer grant access to Internal Transfer or employee-administration functionality.

---

### BR-026 — Role-Based Navigation

The portal shall present each signed-in user only the Internal Transfer functionality permitted by their organisational role.

Hiding functionality is a usability behaviour; permitted actions shall continue to be enforced independently of what the interface displays.

---

### BR-027 — Super Administrator Employee Data Access

Employee data import shall be available only to a user holding the Super Administrator role.

Employee, Manager and HR users shall not be able to import employee data.

---

### BR-028 — Consistent Portal Interface

The Internal Transfer journey shall be presented through a single consistent, accessible interface across all screens, so that employees, managers, HR users and administrators encounter the same visual and interaction conventions throughout the journey.

---

### BR-029 — Employee Organisational Mapping — R2

Every employee shall have a clearly defined organisational mapping.

Each employee shall be associated with:

- a Location;
- a Department / Business Unit;
- a Role / Designation;
- a Reporting Manager;
- an Assigned HR, and where the department has one, an Assigned HR Vice President.

A Reporting Manager may be absent only where the employee legitimately has no reporting manager
according to organisational data — the top of the organisation.

Example:

| Employee information | Value |
| --- | --- |
| Employee | Pramit |
| Current Location | Kolkata |
| Current Department | R&D |
| Role | Software Engineer |
| Current Manager | Aditya Saha |
| Assigned HR | Ankita |

---

### BR-030 — Visible Employee Details — R2

The employee organisational mapping described in BR-029 shall be visible in the Employee Details
interface wherever applicable, to users authorised to see that employee's information (BR-034).

"Wherever applicable" includes, at minimum:

- the Employee Details interface itself, for the signed-in user and for any employee they are
  authorised to see;
- the Internal Transfer Request form, where the employee shall see their own current Location,
  Department, Role / Designation, Reporting Manager and Assigned HR / HRVP before selecting the
  proposed assignment — this is the information they are choosing to change **from**;
- the approval interface, where an approver shall see the organisational mapping of the employee
  whose transfer they are deciding.

---

### BR-031 — Department and HR Mapping — R2

Every department shall have at least one HR assigned.

An HR user shall themselves have a Location, a Department and a Reporting Manager.

Employees shall be mapped to the appropriate HR / HR Vice President through the organisational
structure recorded in the system, rather than through employee-by-employee duplication of the same
information.

Where a department operates across several locations, an HR may be assigned to a specific location
of that department, or to the department as a whole.

---

### BR-032 — Same-Assignment Transfer Prevention — R2

An employee shall not be able to request an Internal Transfer to the organisational assignment they
already hold.

A request shall be refused where the proposed Location, Department and Role / Designation are all
unchanged from the employee's current assignment.

A request that changes any one of Location, Department or Role / Designation remains a valid
Internal Transfer Request.

---

### BR-033 — Role-Dependent Approval Routes — R2

The Internal Transfer approval route shall depend on the organisational role of the employee being
transferred.

| The employee being transferred | Approval route |
| --- | --- |
| A regular employee | Reporting Manager confirmation, then Assigned HR validation (BR-010, BR-011 unchanged) |
| A Manager | Assigned HR validation, then organisation-level approval |
| An HR user | Reporting Manager confirmation, then organisation-level approval |

No route shall introduce an approval level beyond the two stages shown. The Manager and HR routes
replace one standard stage with the escalated approval rather than adding to it.

An employee shall never approve their own Internal Transfer Request.

An approval relationship shall not be circular: a stakeholder who reports to the employee being
transferred shall not approve that employee's transfer.

The identity of the organisation-level approver is a **proposed design decision** (§17.3,
PDD-001 to PDD-003).

---

### BR-034 — Employee Information Access — R2

Access to an employee's organisational and Internal Transfer information shall be determined by that
employee's organisational relationships, and not by the fact that a user holds a portal account or
an organisational role.

For a given employee, the following users shall be able to access that employee's protected
information:

- the employee themselves, where self-service access applies;
- that employee's Reporting Manager;
- that employee's Assigned HR;
- the HR Vice President of that employee's department;
- an authorised organisation-level authority.

Other Managers, other HR users, other employees and unrelated users shall not be able to access that
employee's protected information.

These rules shall be enforced by the application's interfaces to employee data, independently of
what any screen displays.

---

### BR-035 — Organisation-Level Visibility Without Write Authority — R2

Where a role is granted organisation-wide visibility of employee information because it participates
in escalated approvals, that visibility shall not by itself grant authority to change employee data,
to import employee master data, or to perform downstream fulfilment activities.

---

### BR-036 — Employee Import Organisational Information — R2

The employee import shall carry, for every imported employee, sufficient information to establish:

- the Employee;
- the Location;
- the Department / Business Unit;
- the Role / Designation;
- the Reporting Manager;
- the Assigned HR, and the Assigned HR Vice President where the department has one;
- the Portal User Identifier the employee signs in as (BRD §11.1).

The import shall validate these organisational references and the relationships between them, and
shall reject a workbook that describes an inconsistent organisation.

An imported employee shall be able to sign in to the portal. An import that establishes an employee
without a portal identity would produce an employee record that no user can act as, which defeats
the purpose of loading the employee master data.

---

### BR-037 — Demo Environment Reset — R3

The demonstration environment shall be returnable to an empty organisation without rebuilding it, so that the
employee import — the first step of the journey — can be shown live and the demonstration repeated.

The reset shall:

- remove every employee, transfer request, approval, downstream activity, notification and portal session;
- keep the organisational reference data (departments, locations, job positions) and the portal roles;
- leave one Super Administrator, because without one nobody could perform the import the reset exists to set up
  (AS-015);
- restart the transfer request numbering, so the first request of the next run is `TRF-000001`.

The reset is a **local demonstration tool, not a product capability**. It shall refuse a database that does not look
local, and shall not be reachable from the portal.

*Source: the demonstration need stated in `.ai-context/prompt_history.md` (entry 20.7).*

---

## 9. Business Status Model

For the purpose of this assessment, the Internal Transfer Request will follow the positive lifecycle below.

```text
Draft
  ↓
Submitted
  ↓
┌─────────────────────────── the two stages of the applicable route (BR-033) ──┐
│  Regular employee   Pending Manager Confirmation → Pending HR Validation     │
│  Manager            Pending HR Validation → Pending Organisation-Level       │
│                                             Approval                         │
│  HR user            Pending Manager Confirmation → Pending Organisation-     │
│                                                    Level Approval            │
└──────────────────────────────────────────────────────────────────────────────┘
  ↓
Approved
  ↓
Fulfilment In Progress
  ↓
Completed
```

### Draft

The employee is entering transfer information and has not yet submitted the request.

### Submitted

The employee has submitted the request successfully.

### Pending Manager Confirmation

The request is awaiting confirmation from the employee's current manager.

### Pending HR Validation

The request is awaiting validation by the employee's Assigned HR, or by the HR Vice President of
that employee's department.

For a regular employee this follows manager confirmation. For a Manager transfer it is the first
stage of the route (BR-033).

### Pending Organisation-Level Approval — R2

The request is awaiting approval by an organisation-level authority.

This state occurs only on the Manager and HR transfer routes, and only as the second stage of those
routes.

### Approved

Every approval stage of the applicable route has completed successfully.

For a regular employee that means manager confirmation and HR validation. For a Manager or HR
transfer it means the escalated route completed.

### Fulfilment In Progress

Downstream organisational activities such as employee-data update, Payroll, IT, or Facilities processing are in progress.

### Completed

All required activities have completed and the transfer journey has finished.

---

## 10. Business Rules

### BUS-RULE-001

Only an authenticated employee may initiate an Internal Transfer Request.

### BUS-RULE-002

The employee must provide a proposed department or business unit.

### BUS-RULE-003

The employee must provide a proposed location.

### BUS-RULE-004

The employee must provide a proposed role or job position.

### BUS-RULE-005

The employee must provide an effective date.

### BUS-RULE-006

The transfer reason is optional.

### BUS-RULE-007

The effective date must be the current date or a future date.

### BUS-RULE-008

Each submitted request must receive a unique request reference.

### BUS-RULE-009

On the standard employee route, manager confirmation must be completed before HR validation begins.

Scoped to the standard route by R2: the Manager transfer route has no manager-confirmation stage
(BR-033, §17.2 CR-003).

### BUS-RULE-010

Every approval stage of the applicable route must be completed before downstream fulfilment begins.

Restated by R2: what was "HR validation must be completed" now names the applicable route, because
the HR transfer route has no HR-validation stage (BR-033, §17.2 CR-004). Downstream fulfilment still
begins only after the whole approval route has completed.

### BUS-RULE-011

The employee shall have one active Internal Transfer Request at a time.

### BUS-RULE-012

The employee cannot modify the request after submission during the positive flow covered by this assessment.

### BUS-RULE-013

Downstream activities begin only after HR approval.

### BUS-RULE-014

Payroll activity is required only when the transfer has a Payroll impact.

### BUS-RULE-015

Facilities activity is required when the employee's work location changes.

### BUS-RULE-016

IT activity is performed where the approved department, role, or location requires changes to employee access.

### BUS-RULE-017

The request is completed only when all applicable downstream activities have completed.

### BUS-RULE-018

Users shall only be able to perform Internal Transfer actions permitted by their organisational role.

### BUS-RULE-019

An employee shall only be able to view their own Internal Transfer Requests.

Unchanged by R2. This rule constrains what an **employee** may view. The stakeholders who may view a
given employee's transfer information are stated by BUS-RULE-030 (§17.2 CR-008).

### BUS-RULE-020

A Manager shall only be able to action Internal Transfer Requests assigned to them.

### BUS-RULE-021

An HR user shall be able to action an Internal Transfer Request awaiting HR validation only where
that HR user is the Assigned HR of the employee being transferred, or the HR Vice President of that
employee's department.

Narrowed by R2 from "any HR user" (§17.2 CR-002).

### BUS-RULE-022

A user must be signed in before performing any Internal Transfer or employee-administration action.

### BUS-RULE-023

Sign-in shall only succeed for a portal user that already exists in employee master data.

### BUS-RULE-024

A signed-in user acts under the organisational roles recorded against that user; a user shall not be able to choose or elevate their own role.

### BUS-RULE-025

Only a user holding the Super Administrator role may import employee master data.

### BUS-RULE-026

A session shall end when the user signs out or when the session expires, and an ended session shall grant no further access.

### BUS-RULE-027 — R2

An Internal Transfer Request must change at least one of Location, Department / Business Unit or
Role / Designation. A request in which all three are unchanged must be refused.

### BUS-RULE-028 — R2

Every employee must have a Location, a Department, a Role / Designation and an Assigned HR.

Every employee must have a Reporting Manager, except where the employee legitimately has none
because they are at the top of the organisation.

### BUS-RULE-029 — R2

Every department must have at least one HR assigned, and every HR user must themselves have a
Location, a Department and a Reporting Manager.

### BUS-RULE-030 — R2

An employee's protected organisational and Internal Transfer information may be accessed only by:

- that employee;
- that employee's Reporting Manager;
- that employee's Assigned HR;
- the HR Vice President of that employee's department;
- an authorised organisation-level authority.

No other user may access it, whatever organisational role they hold.

### BUS-RULE-031 — R2

The approval route of an Internal Transfer Request is determined by the organisational role of the
employee being transferred, and is fixed when the request is submitted.

### BUS-RULE-032 — R2

A stakeholder must not approve an Internal Transfer Request raised by an employee to whom that
stakeholder reports, directly or indirectly.

### BUS-RULE-033 — R2

Organisation-wide visibility of employee information must not by itself grant authority to change
employee information.

---

## 11. Data Requirements

### 11.1 Employee Master Information

The Internal Transfer journey depends on existing employee master information.

| Data                               | Required |
| ---------------------------------- | -------- |
| Employee ID                        | Yes      |
| Employee Name                      | Yes      |
| Corporate Email                    | Yes      |
| Current Department / Business Unit | Yes      |
| Current Location                   | Yes      |
| Current Role / Job Position        | Yes      |
| Current Manager                    | Yes, except at the top of the organisation |
| Employment Status                  | Yes      |
| Organisational Access Role         | Yes      |
| Portal User Identifier             | Yes      |
| Assigned HR — R2                   | Yes      |
| Assigned HR Vice President — R2    | Where the department has one |

The Assigned HR and Assigned HR Vice President are held as a mapping from Department — and, where
applicable, Location — to the HR user, rather than as information duplicated against every
employee (BR-031). An employee's Assigned HR is therefore derived from the department and location
the employee occupies.

### 11.1a Department HR Mapping — R2

| Data | Required |
| --- | --- |
| Department / Business Unit | Yes |
| Location | Where the mapping applies to a single location rather than the whole department |
| Assignment Type (HR or HR Vice President) | Yes |
| HR Employee | Yes |

### 11.2 Internal Transfer Request Information

Each Internal Transfer Request shall contain the following business information.

| Data                                | Mandatory        |
| ----------------------------------- | ---------------- |
| Transfer Request ID                 | System Generated |
| Employee ID                         | Yes              |
| Current Department / Business Unit  | Yes              |
| Proposed Department / Business Unit | Yes              |
| Current Location                    | Yes              |
| Proposed Location                   | Yes              |
| Current Role / Job Position         | Yes              |
| Proposed Role / Job Position        | Yes              |
| Effective Date                      | Yes              |
| Transfer Reason                     | No               |
| Current Status                      | Yes              |
| Current Manager                     | Yes              |
| Assigned HR at Submission — R2      | Yes              |
| Assigned HRVP at Submission — R2    | Where the department has one |
| Approval Route — R2                 | System Determined |
| Created Date                        | Yes              |
| Submitted Date                      | Yes              |
| Completion Date                     | On Completion    |

The Assigned HR, Assigned HRVP and Approval Route are recorded against the request when it is
submitted, for the same reason the current organisational information is: a later change to the
organisational structure must not change who was asked to approve an already-submitted request, nor
what the approval history means.

---

## 12. Progress Information

The employee-facing transfer journey shall provide a consolidated progress view.

A typical progress view may contain:

| Journey Activity      | Status                             |
| --------------------- | ---------------------------------- |
| Request Submitted     | Completed                          |
| Manager Confirmation  | Completed / Current                |
| HR Validation         | Completed / Current                |
| Organisational Update | Completed / Current                |
| Payroll               | Completed / Current / Not Required |
| IT                    | Completed / Current / Not Required |
| Facilities            | Completed / Current / Not Required |
| Transfer Complete     | Completed / Pending                |

The portal shall provide the employee with one consolidated journey instead of requiring the employee to track each downstream team independently.

---

## 13. Dependencies

The Employee Internal Transfer Digital Journey depends on the availability of organisational information and supporting enterprise capabilities.

### 13.1 Employee Master Data

The journey depends on employee master information including:

- employee identity;
- employee name;
- corporate email;
- organisational assignment;
- current department/business unit;
- current location;
- current role/job position;
- employee-to-manager relationship;
- employment status;
- organisational access role.

For the assessment implementation, employee master data may be populated using a controlled seed/import mechanism to simulate the organisation's existing employee master system.

The mechanism used to populate assessment data is an implementation-support concern and does not represent an employee self-registration process.

### 13.2 Organisational Master Data

The journey depends on the availability of:

- valid departments/business units;
- valid organisational locations;
- valid roles/job positions.

### 13.3 HR

The journey depends on HR eligibility validation and approval.

### 13.4 Organisational Administration

The journey depends on the ability to update employee organisational information after transfer approval.

### 13.5 Payroll

The journey may depend on Payroll capabilities when a transfer has a Payroll impact.

### 13.6 Information Technology

The journey may depend on IT access-management capabilities when employee access must change.

### 13.7 Facilities

The journey may depend on Facilities capabilities when the employee's work location changes.

---

## 14. Assumptions

For the purpose of this assessment, the following assumptions apply.

### AS-001 — Existing Portal Users

Employees, Managers, and HR users participating in the Internal Transfer journey are existing users of the One-Point Employee Portal.

User self-registration and enterprise account creation are not part of this journey.

Users are assumed to have valid organisational identities and appropriate access roles before participating in the Internal Transfer process.

### AS-002 — Employee Master Data

Employee master data is available to the Internal Transfer journey.

For the assessment implementation, employee master data may be populated through a controlled seed/import mechanism to simulate the organisation's existing employee master system.

### AS-003

Valid departments/business units are available for selection.

### AS-004

Valid locations are available for selection.

### AS-005

Valid roles/job positions are available for selection.

### AS-006

The employee's current manager can be identified from the employee's organisational information.

### AS-007

The employee is eligible for the requested transfer in the positive journey.

### AS-008

The current manager confirms the request.

### AS-009

HR validates and approves the request.

### AS-010

All required downstream activities complete successfully.

### AS-011

The journey considered in this assessment represents the successful business path.

### AS-012

One employee may have only one active Internal Transfer Request at a time.

### AS-013

Employee, Manager, HR, and Super Administrator access roles are available to the portal and can be used to determine which Internal Transfer actions a user may perform.

### AS-014

For the purpose of this assessment, portal sign-in identifies an existing portal user from the employee master data already held by the portal.

Credential verification against the organisation's enterprise identity provider is an existing platform responsibility and is represented, not reimplemented, by this journey.

### AS-015

At least one Super Administrator user exists before employee master data is imported, so that the first import can be performed.

### AS-016 — R2

The organisational structure — departments, locations, roles, reporting lines and the department
HR mapping — is owned by the organisation and arrives through employee master data. The Internal
Transfer journey consumes it and does not administer it.

### AS-017 — R2

At least one user holding the organisation-level authority role exists before a Manager or HR
transfer is raised, so that the escalated route has a reachable approver.

Where no such approver exists, the request is refused at submission rather than accepted and left
awaiting an approver who does not exist.

### AS-018 — R2

An HR user's own Assigned HR may be themselves, where they are the HR mapped to their own department
and location. In that case the HR Vice President of the department is the eligible approver, because
an employee never approves their own transfer.

---

### AS-019 — R3

The demonstration database is local to the presenter's machine and holds no data that matters. The reset (BR-037)
deletes the whole employee master and every transfer journey, and is acceptable only on that assumption.

---

## 15. Out of Scope

The following are outside the scope of the current assessment unless added through a future requirement:

- employee self-registration;
- portal account creation;
- password registration and password-recovery journeys;
- credential/password verification against the enterprise identity provider;
- multi-factor authentication;
- enterprise identity lifecycle management;
- administration of role assignments through the portal;
- external employee recruitment;
- resignation;
- employee onboarding;
- bench management;
- workforce allocation/reallocation;
- project allocation;
- organisation structure administration;
- department creation;
- role creation;
- location creation;
- Payroll-system replacement;
- HR-system replacement;
- IT identity-system replacement;
- Facilities-system replacement;
- legacy transfer-data migration;
- employee transfer rejection journey;
- manager rejection journey;
- HR rejection journey;
- cancellation/withdrawal journey;
- failed downstream integration recovery;
- exceptional/manual escalation processes.

These may be addressed as future enhancements or separate business requirements and feature specifications.

---

## 16. Success Criteria

The Employee Internal Transfer Digital Journey will be considered successful when:

1. a user can sign in to the One-Point Employee Portal and is presented with the functionality permitted by their organisational role;
2. an authenticated employee can initiate an Internal Transfer Request from the One-Point Employee Portal;
3. the employee's existing organisational information is available to the journey;
4. the employee can enter all required proposed transfer details;
5. the employee can submit the request successfully;
6. the request is routed to the employee's current Manager;
7. the Manager can confirm the request;
8. HR can validate and approve the request;
9. the necessary downstream organisational activities can be completed;
10. the employee can view the current request status;
11. the employee can view the stakeholder activity currently pending;
12. users can perform actions according to their organisational roles;
13. the employee receives confirmation once the Internal Transfer is completed;
14. only a Super Administrator can import employee master data;
15. every employee has a complete organisational mapping — Location, Department, Role / Designation,
    Reporting Manager and Assigned HR / HRVP — and it is visible in Employee Details to authorised
    users (R2);
16. every department has at least one HR assigned, and each HR user is themselves mapped into the
    organisation (R2);
17. an employee cannot request a transfer to the assignment they already hold (R2);
18. a Manager transfer and an HR transfer follow their escalated approval routes, with no
    self-approval and no circular approval relationship (R2);
19. an employee's protected information is reachable only by that employee, their Reporting Manager,
    their Assigned HR, their department's HR Vice President and an authorised organisation-level
    authority — enforced by the application interfaces to employee data, not by hiding screens (R2);
20. the employee import establishes the complete organisational mapping and rejects an inconsistent
    organisation (R2).

---

## 17. Revision R2 — Organisational Mapping, Escalated Approvals and Employee Data Access

### 17.1 What R2 adds

| Area | Requirement |
|---|---|
| Employee organisational mapping | BR-029, BR-030, BUS-RULE-028 |
| Department and HR mapping | BR-031, BUS-RULE-029 |
| Same-assignment prevention | BR-032, BUS-RULE-027 |
| Role-dependent approval routes | BR-033, BUS-RULE-031, BUS-RULE-032 |
| Organisation-level authority | §6.10, §6.11, BR-033, BR-035, BUS-RULE-033 |
| Employee data access control | BR-034, BUS-RULE-030 |
| Employee import organisational information | BR-036 |

### 17.2 Conflicts with previously specified behaviour, and their resolution

Recorded before the behaviour was changed. The full reasoning for each is in
`decisions/ADR-0003-organisation-mapping-and-escalated-approvals.md`.

| ID | Previously specified | Conflict | Resolution |
|---|---|---|---|
| CR-001 | `transfer-approval-workflow` Gate 1 decision 14: no additional approval levels for any transfer type. | R2 introduces an organisation-level approval for Manager and HR transfers. | Superseded for those two routes only. Each route still has exactly two approval stages, so no route gains a level; the escalation replaces a standard stage. The regular employee route is unchanged. |
| CR-002 | `transfer-approval-workflow` Gate 1 decision 4 and BUS-RULE-021: any user holding the HR role may perform HR validation. | BR-033 requires the employee's *appropriate* HR, and BR-034 forbids access on the basis of holding a role alone. | Narrowed. Only the employee's Assigned HR, or their department's HR Vice President, may action the HR stage. HR remains a role rather than a named individual; the role is now scoped by the department and location mapping. |
| CR-003 | BR-010: a submitted request is routed to the employee's current manager for confirmation. | A Manager transfer has no manager-confirmation stage. | BR-010 is scoped to the standard employee route. BR-033 records the Manager route. Regular employee behaviour is unchanged. |
| CR-004 | BR-011: after manager confirmation the request is made available to HR for validation. | An HR transfer has no HR-validation stage. | BR-011 is scoped to the routes that have an HR stage. BR-033 records the HR route, where the second-stage judgement is made by the organisation-level authority. |
| CR-005 | §11.1 employee master data listed a Current Manager but no HR relationship. | BR-029 requires an Assigned HR / HRVP. | Additive. §11.1 extended; nothing removed. |
| CR-006 | §15 excludes organisation structure administration, and department, role and location creation. | A department → HR mapping is organisational structure. | No practical conflict. The mapping arrives through employee master data, exactly as departments, locations and roles already do. No organisation-structure administration screen is introduced and §15 is unchanged. |
| CR-007 | `employee-transfer-request` Gate 1 decisions 4–6: same department with a different location or role is allowed, with no combination constraints. | BR-032 refuses a transfer to the same assignment. | Compatible, narrowed by one case. Changing any single dimension remains allowed; only the all-three-unchanged case is refused. |
| CR-008 | BUS-RULE-019: an employee may view only their own Internal Transfer Requests. | BR-034 requires the Reporting Manager, Assigned HR and organisation-level authority to reach that employee's transfer information. | BUS-RULE-019 is unchanged and constrains employees. BUS-RULE-030 states the stakeholder set. Together they are the complete rule. |

### 17.3 Proposed design decisions

The assessment does not name the organisation-level approver for Manager and HR transfers. The
following are therefore **proposals for business confirmation**, not existing business requirements.
They are implemented so the journey is demonstrable, and each is labelled as a proposal wherever it
appears.

| ID | Proposal |
|---|---|
| PDD-001 | The organisation-level authority is a role named Chief Resourcing Officer (`CRO`). The role code is what the solution depends on; the label may be renamed by the business without a schema or code change. |
| PDD-002 | A **Manager** transfer runs Assigned HR validation, then organisation-level approval. Manager confirmation is replaced by the escalation, not added to. |
| PDD-003 | An **HR** transfer runs Reporting Manager confirmation, then organisation-level approval, exactly as the requirement states. |
| PDD-004 | An employee holding both HR and Manager roles is routed as an HR transfer. |
| PDD-005 | The HR stage may be actioned by the employee's Assigned HR or by their department's HR Vice President, so a disqualified Assigned HR has a defined alternative. |
| PDD-006 | An approver who reports, directly or indirectly, to the employee being transferred is refused. |
| PDD-007 | Employee data access is limited to the five relationships in BR-034. The **direct** Reporting Manager only; a skip-level manager receives no default access. |
| PDD-008 | The organisation-level authority holds organisation-wide read and the escalated approval, and no write permission of any kind. |
| PDD-009 | The Super Administrator role is excluded from employee-data read access and cannot be granted through the employee import. |
| PDD-010 | A request whose approval route has no reachable approver is refused at submission rather than accepted and stalled. |
| PDD-011 | The organisation-level authority's own Internal Transfer is out of scope for this revision. |

### 17.4 Open business decisions

Not decided, and deliberately not fabricated.

| ID | Question |
|---|---|
| OD-001 | The topmost HR user reports to an organisation-level authority, so their HR transfer asks that authority at both stages. Must a second authority holder exist, or is one approver acting at two stages acceptable? |
| OD-002 | Should a skip-level manager have read access to an employee's information? PDD-007 says no. |
| OD-003 | Is there an SLA, reminder or escalation for the organisation-level approval stage? None is implemented. |
| OD-004 | Who approves the organisation-level authority's own transfer? |
| OD-005 | May a department have more than one HR for the same location, for example one per business unit inside the department? |
| OD-007 | Should an imported employee's Portal User Identifier be supplied by the organisation, or derived by the portal from the corporate email when the column is left blank? The solution accepts a supplied value and derives one when blank; whether the organisation wishes to own that identifier explicitly is unconfirmed. |
| OD-006 | Who may read the approval history of a **concluded** transfer request, and through what interface? The history is retained for every request, but the approver view is available only while an approval stage is open, so a concluded decision currently has no retrieval path. An audit read needs its own authorisation rule, because the people entitled to audit a decision are not necessarily the ones who were entitled to make it. |

---

---

## 18. Revision R3 — Demo Reset and Interface Conformance (2026-12-06)

R3 changes no previously approved business rule. It does three things.

1. **Adds BR-037**, the demonstration reset, which was built (commit `7c10b60`) before any requirement or
   specification described it. It is now specified in `specs/demo-data-reset.spec.md` as *Draft*, retro-documented.
2. **Records two interface behaviours** that were changed in code without a specification, as draft acceptance
   criteria awaiting Gate 1: `transfer-approval-workflow.AC17` (accurate outcome reporting on the approval screen) and
   `employee-organisation-mapping.AC19` (the opened employee record is brought into view). Neither adds a business
   rule; both are user-observable behaviour.
3. **Splits the register** into `BRD-001` to `BRD-010`, one per specification, in the format the INT SDD blueprint §7 prescribes.

### 18.1 Business decision vs technical decision

| Item | Kind | Owner |
|---|---|---|
| The reset exists, and which data it keeps | **Business** — a demonstration need | Demonstration owner |
| The Super Administrator is kept | **Business** — AS-015 requires one before an import | Demonstration owner |
| `--yes` / `--force` safeguards, the local-host check, a single transaction | **Technical** | Engineering (plan) |
| Scroll and focus mechanics for the opened record | **Technical**, within a business expectation that the record is findable | Engineering (plan) |

### 18.2 Open at R3

- Whether `--force` should exist at all, given the reset deletes every employee. It is specified as it is built;
  Gate 1 may decide to remove it.
- Sponsor and priority of every register entry (BRD-001 to BRD-010) — not stated in the source requirement.
