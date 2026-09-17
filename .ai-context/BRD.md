# Business Requirements Document

## BRD-001: Employee Internal Transfer Digital Journey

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

### 6.9 Portal Access Roles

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

A user shall only perform actions permitted by their assigned organisational role.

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

## 9. Business Status Model

For the purpose of this assessment, the Internal Transfer Request will follow the positive lifecycle below.

```text
Draft
  ↓
Submitted
  ↓
Pending Manager Confirmation
  ↓
Pending HR Validation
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

Manager confirmation has been completed and the request is awaiting HR validation.

### Approved

HR has successfully validated and approved the Internal Transfer.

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

Manager confirmation must be completed before HR validation begins.

### BUS-RULE-010

HR validation must be completed before downstream fulfilment begins.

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

### BUS-RULE-020

A Manager shall only be able to action Internal Transfer Requests assigned to them.

### BUS-RULE-021

HR users shall be able to action Internal Transfer Requests that have completed Manager Confirmation and are awaiting HR validation.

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
| Current Manager                    | Yes      |
| Employment Status                  | Yes      |
| Organisational Access Role         | Yes      |
| Portal User Identifier             | Yes      |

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
| Created Date                        | Yes              |
| Submitted Date                      | Yes              |
| Completion Date                     | On Completion    |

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
14. only a Super Administrator can import employee master data.

---
