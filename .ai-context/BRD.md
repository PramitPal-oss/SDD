# Business Requirements Document

## Internal Job Posting and Employee Mobility — One-Point Employee Portal

| | |
|---|---|
| **Version** | 1.1 |
| **Status** | Final — all business decisions confirmed |
| **Date** | 2026-12-10 |
| **Applies to** | The Employee Internal Transfer Digital Journey |
| **Change in 1.1** | The hiring manager shortlists released applicants for interview, or declines them with a reason (BR-007.6 to BR-007.9). HR interviews only shortlisted applicants |

---

## 1. Document Purpose

This document defines the business requirements for letting employees move between departments through the
One-Point Employee Portal, by applying to internal job postings that managers and HR publish.

It states what the business needs and which business decisions are made. It does not decide how the system is built.
Where a decision belongs to engineering, it is marked as a technical decision and left to the plan (§19).

Each requirement register entry (`BRD-NNN`, §8) feeds one specification, which links back to it as
`.ai-context/BRD.md#BRD-NNN` (INT SDD blueprint §7).

---

## 2. Business Background

Today, moving to another department takes conversations with several people and systems. An employee has no
single place to see which roles are open, whether their skills fit, or where their application stands. Managers
learn of interest informally, and HR coordinates interviews by email and spreadsheet.

The organisation already operates a One-Point Employee Portal that employees use for HR, payroll, IT, learning and
facilities. This work adds an internal job market to it.

---

## 3. Business Objective

- Let managers and HR **publish internal job postings** with the skills and experience a role needs.
- Let every employee **see the postings that suit them, ranked by how well their skills match**, and apply.
- Give the employee's **current manager** the decision on whether to release them, and the date.
- Give the **hiring manager** a ranked view of the people the current manager has released to apply.
- Let **HR schedule interviews** and record their results from the portal, with email and in-app notice to the employee.
- **Move the employee** to the new department on the right date, and give everyone one view of progress.

The decisions in this journey belong to managers. HR coordinates: it schedules and records, and approves nothing.

---

## 4. Scope

### In scope

1. Employee data supplied by a third-party system, loaded by import (§14).
2. A master list of skills, maintained by the Super Administrator.
3. Skills and total experience on every employee.
4. Job postings by managers and by HR: draft, publish, withdraw, close.
5. Job discovery, a match percentage, and applying.
6. The current manager's decision, release date and reminders.
7. The hiring manager's ranked view of applicants.
8. Interview scheduling in any number of rounds, and the selection result.
9. The transfer on its effective date.
10. In-app notifications and email.
11. Role-appropriate views for the employee, the current manager, the hiring manager, HR and the Super Administrator.
12. A local demonstration reset (BRD-013).
13. An oversight summary for the organisation heads (BRD-014).

### Out of scope

See §17.

---

## 5. Stakeholders and Roles

Everyone in the organisation is an **employee**. Manager and HR are additional abilities held by some employees, so a
manager or an HR user can also apply for a job.

| Role | What they do in this journey |
|---|---|
| **Employee** | Keeps their skills and experience current through the source system, browses postings, applies, withdraws, follows progress |
| **Current manager** | The employee's reporting manager. Approves or rejects the employee's application, and sets the release date |
| **Hiring manager** | The manager who owns a posting. Reviews applicants who were released and shortlists those to interview, or declines them with a reason. Posts jobs for their own department |
| **HR** | The employee's Assigned HR. Schedules interviews, records results, can remind a manager who has not decided. May also post jobs for departments they serve |
| **HR Vice President** | The department's HR escalation. Acts as HR for an HR user's own application, and where an HR user would otherwise be their own HR |
| **Super Administrator** | Imports employee data and maintains the skills master list. Takes no part in individual applications |
| **Organisation heads** (CEO, CTO, Head of HR, Head of Operations) | Use the oversight summary (BRD-014). They see totals only and take no part in individual applications |

### 5.1 HR is a function, not a department

Every HR user is an employee with a **home department**, a location, a role and a reporting manager, like anyone else.
Separately, each HR user **serves** the departments and locations they are mapped to. The home department decides
where they work and who manages them; the mapping decides whose interviews they schedule and which departments they
may post for.

An HR user's own transfer cannot complete while it would leave a department and location they serve with no HR.

### 5.2 An employee with no manager is on the Bench

An employee whose reporting manager is blank is **on the Bench**: not assigned to any project. An HR user is always
mapped to them. Their application skips the current-manager step, has no release date, and moves on the day they
are selected.

---

## 6. Reference Data

### 6.1 Departments

Retail & Diverse · Lifescience · Insurance · BFS · Data Labs · CEO Office · Emerge — named by the business.
Human Resources · Finance · Information Technology · Legal · Operations — added for the demonstration, so that every portal user has a home department.

CEO Office is an ordinary department, and its employees have managers like anyone else.

### 6.2 Locations

Noida · Ahmedabad · Kolkata · Bengaluru · Hyderabad · Pune · Delhi · Mumbai · Chennai.

### 6.3 Roles (job positions)

Maintained as master data. A posting names one of them. A role is not tied to a department.

### 6.4 Skills

One **master list**. Nobody types a skill; everyone picks from it. Only the Super Administrator adds, renames or retires
a skill. A retired skill is hidden from new picks and left untouched on existing postings and profiles. A skill is
either present or absent: there are no proficiency levels.

---

## 7. Business Journey

| Stage | What happens |
|---|---|
| 0. Sign in | A portal user signs in and sees the screens their role allows |
| 1. Data load | The Super Administrator imports employee data, including skills and experience, from the source system |
| 2. Post | A manager or HR drafts a posting, then publishes it |
| 3. Discover | An employee sees open postings ranked by match |
| 4. Apply | The employee applies. Their match is recorded at that moment |
| 5. Current-manager decision | The current manager approves with a release date, or rejects with a comment. A Bench employee skips this |
| 6. Shortlist | The hiring manager sees the released applicants, ranked by match, and shortlists those to interview or declines the rest with a reason |
| 7. Interview | HR schedules any number of rounds for shortlisted applicants and records each result |
| 8. Selection | HR marks the employee Selected, or the application is rejected |
| 9. Transfer | On the effective date the employee moves, and everyone is told |

The employee's progress screen shows six stages: **Applied → Manager review → Shortlist → Interviews → Selected → Transferred**,
with a "Pending with" line naming who acts next.

---

## 8. Business Requirements Register

Format per the INT SDD blueprint §7. **Sponsor** and **Priority** are not stated in the source requirement for any
entry — to be confirmed by the business.

### BRD-001: Employee Data Import

**Raised by:** The source requirement: employee data is held by a third-party system.
**Business need:** Load employee data so every journey has people to act on, including each employee's skills, total
experience and reporting line.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-001.1** Employee data comes from a third-party system. Excel import is the stand-in for it in this solution.
- **BR-001.2** Only the Super Administrator may import.
- **BR-001.3** Each employee carries: employee code, name, email, department, location, role, reporting manager,
  Assigned HR, skills, total years of experience, employment status (active, serving notice or inactive) and the
  portal user they sign in as.
- **BR-001.4** A blank reporting manager means the employee is on the Bench. An Assigned HR is always present.
- **BR-001.5** Skills must exist in the master list. The import template is produced from the master list, with a
  skills sheet and a dropdown, so a valid file is easy to prepare. Skills are matched ignoring case and surrounding spaces.
- **BR-001.6** A file with any unknown skill, unknown department or location, inconsistent relationship or duplicate
  employee is **rejected whole**, with each problem named by row and column. Nothing is partly imported.
- **BR-001.7** Every imported employee can sign in.
- **BR-001.8** A repeat import **replaces** each employee's profile. An employee missing from the new file is treated as inactive, and their open applications end.

**Decided:** The source system is the authority for employee data; the portal does not originate it.

### BRD-002: Portal Sign-In and Role-Based Access

**Raised by:** The need to demonstrate role-based journeys without the hosting portal's identity provider.
**Business need:** Let a portal user sign in, hold a session, sign out, and see only what their role allows.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-002.1** A portal user signs in by choosing from the list of seeded users, searchable by name.
- **BR-002.2** A session ends on sign-out or after it expires.
- **BR-002.3** Navigation follows role, but access is enforced on the server and never by hiding a screen.
- **BR-002.4** Roles come from the server and are never supplied by the caller.
- **BR-002.5** This sign-in is a demonstration mechanism, switched on by configuration. In production the hosting
  portal's identity replaces it.

### BRD-003: Skills Master List

**Raised by:** The need for postings and profiles to describe skills in one consistent way.
**Business need:** One list of skills that everything is matched against.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-003.1** The Super Administrator adds, renames and retires skills.
- **BR-003.2** A skill name is unique ignoring case and spacing; a near-duplicate cannot be added.
- **BR-003.3** Retiring a skill hides it from new postings and imports and leaves existing ones untouched.
- **BR-003.4** The import template always reflects the current list.

### BRD-004: Job Posting

**Raised by:** The need for managers and HR to advertise internal roles.
**Business need:** Publish a role with the skills and experience it needs.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-004.1** A **manager** may post for their own department. **HR** may post for a department they serve, and must
  name a hiring manager from that department.
- **BR-004.2** A posting carries: role, department, location, number of openings, **must-have skills**,
  **good-to-have skills**, minimum and maximum years of experience, description and closing date.
- **BR-004.3** A posting starts as a **Draft**, which may be edited and deleted freely.
- **BR-004.4** A **published posting cannot be edited**. To correct one, the poster withdraws it and posts a new one.
- **BR-004.5** Withdrawing a posting closes every live application against it, and tells each employee and current
  manager.
- **BR-004.6** A posting closes on its closing date, or when its openings are all filled (BR-008.4).
- **BR-004.7** Posting is free. No headcount or budget approval is required, because internal moves do not run on a budget.
- **BR-004.8** Moving an employee out does not create a vacancy for their old department.
- **BR-004.10** If a posting's owner leaves the organisation or moves to another department, **HR reassigns** the posting to the department's new manager. Until then applicants wait and nothing is lost.
- **BR-004.9** A posting must have at least one must-have skill, a minimum experience not above the maximum, at least
  one opening and a closing date in the future.

**Decided:** Posting is open to every manager and to HR for the departments they serve.

### BRD-005: Job Discovery and Application

**Raised by:** The need for an employee to find roles that suit them, as on a job portal.
**Business need:** Show each employee the postings that fit, ranked, and let them apply.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-005.1** Only **active** employees may apply. An employee who is **serving notice** may not, because they are leaving the organisation.
- **BR-005.2** An employee sees every open posting, ranked by **match percentage**, with the role, department,
  location, skills and experience, and which of their skills match.
- **BR-005.3** **Match percentage** = 70% must-have coverage + 30% good-to-have coverage, where coverage is the share
  of those skills the employee holds. A posting with no good-to-have skills scores on must-have alone.
- **BR-005.4** **Experience** is shown as a check against the posting's minimum and is **not** part of the percentage.
- **BR-005.5** An employee missing a must-have skill, or below the minimum experience, **may still apply**. Both the
  employee and the managers see a clear flag showing what is missing.
- **BR-005.6** The percentage is **recorded when the employee applies** and does not change afterwards.
- **BR-005.7** Equal percentages are ranked by earliest application.
- **BR-005.8** An employee has **one active application at a time**, and may **withdraw** it.
- **BR-005.9** After an application to a posting ends in rejection, the employee **cannot apply to that posting again**,
  and it no longer appears in their list.
- **BR-005.11** An employee may apply to a posting in their **own department** only if its role or its location differs from their current one.
- **BR-005.10** A location difference between the employee and the posting is shown as a relocation flag and does not
  block the application.

### BRD-006: Current Manager Decision and Reminder

**Raised by:** The business view that the decision to release an employee belongs to their manager.
**Business need:** The employee's manager decides, and sets when the employee can go.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-006.1** When an employee applies, their current manager is told, in the portal and by email.
- **BR-006.2** The manager **rejects with a comment**, or **approves and gives a release date** — the date the employee
  leaves their current projects. The release date must be today or later.
- **BR-006.3** On rejection the application ends. The employee sees only that their manager did not approve it. The
  comment is visible to the manager and HR.
- **BR-006.4** The manager may **bring a release date earlier**, never later.
- **BR-006.5** If the posting fills or closes while the decision is pending, the application ends as "Position filled" or
  "Posting closed".
- **BR-006.6** HR can send the manager a **reminder** with one action (a bell icon). It emails the manager and adds an
  in-app notice. It can be sent again only after **5 days**. There is no escalation and no automatic decision.
- **BR-006.7** If the employee is on the Bench, there is no manager decision and no release date, and the application
  goes straight to HR for interviews.
- **BR-006.8** When the applicant is themselves a manager or HR user, their own reporting manager decides.

### BRD-007: Applicant Review by the Hiring Manager

**Raised by:** The need for the hiring manager to see who is available.
**Business need:** A ranked list of the people the current manager has released.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-007.1** The hiring manager sees **only** applicants whose current manager has approved, or who are on the Bench.
- **BR-007.2** The list is ranked by the recorded match percentage and shows skills, experience, department, location,
  release date and the flags from BR-005.5 and BR-005.10.
- **BR-007.3** The hiring manager sees **no** salary, performance rating or reason for applying.
- **BR-007.5** An applicant on the Bench is tagged **Bench**, so the hiring manager sees they are available straight away.
- **BR-007.4** Interview scheduling and results belong to HR. After shortlisting, the hiring manager follows each applicant's status read-only.
- **BR-007.6** The hiring manager decides, for each released applicant, whether to **shortlist** them for interview or **decline** them. They need not interview everyone.
- **BR-007.7** Declining needs a **reason**. The reason is visible to the hiring manager and HR. The employee sees only that they were not shortlisted.
- **BR-007.8** A declined application ends, and the employee cannot apply to that posting again (BR-005.9). The shortlist decision is final.
- **BR-007.9** HR schedules interviews only for shortlisted applicants. A Bench employee goes straight to the hiring manager's shortlist.

### BRD-008: Interview Scheduling and Selection

**Raised by:** The need for HR to coordinate interviews from the portal.
**Business need:** Schedule interviews in as many rounds as needed, and record the outcome.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-008.1** The employee's **Assigned HR** schedules interviews for a **shortlisted** application. For an HR user's own
  application, the HR Vice President does.
- **BR-008.2** A round has a name, a date and time, a mode (in person or a link), interviewer names and notes. Scheduling
  a round emails the employee and adds an in-app notice.
- **BR-008.3** There is **no fixed number of rounds**. HR adds one at a time and records each as **passed** or
  **failed**. A failed round rejects the application, and the employee is told.
- **BR-008.4** After a passed round, HR either adds another round or marks the employee **Selected**. HR cannot select
  more employees than the posting has openings. When selections equal the openings the posting **closes**, and
  leaves every employee's list.
- **BR-008.5** HR may reschedule or cancel a round. A no-show is recorded as a result.
- **BR-008.6** A result recorded in error may be corrected, with an audit entry, until the employee is selected. Selection is final (BR-008.7).
- **BR-008.7** Selection is final. The employee does not accept or decline.
- **BR-008.8** A warning is shown if the employee already has another round at the same time.

### BRD-009: Transfer on the Effective Date

**Raised by:** The goal of the journey: the employee changes department.
**Business need:** The move happens at the right time, and everyone knows.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-009.1** The **effective date** is the **later of** the release date and the date of selection. For a Bench
  employee it is the date of selection.
- **BR-009.2** Between selection and the effective date the status reads **Selected — joining on {date}**. The employee
  stays with their current manager and projects, and the date is visible to the employee, both managers and HR.
- **BR-009.3** On the effective date the employee's department, location, role, reporting manager and Assigned HR are
  updated, and the application becomes **Transferred**. This update is not shown as a separate step.
- **BR-009.4** The new reporting manager is the hiring manager of the posting, and the new Assigned HR follows the
  department mapping, falling back to the department's HR Vice President if none is mapped.
- **BR-009.5** The employee, their old manager, the hiring manager and HR are told when the transfer happens.
- **BR-009.6** Payroll, IT access and Facilities are **not** steps in this journey.
- **BR-009.7** Other applications by the employee have ended by this point, because only one can be active.

### BRD-010: Notifications

**Raised by:** The need for people to know when it is their turn.
**Business need:** Every person who must act, or who is affected, is told in the portal and by email.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-010.1** Every notification is both an **in-app notice** (a bell with a list, read and unread) and an **email**.
- **BR-010.2** If an email cannot be sent, the in-app notice still appears and HR can see the failure.
- **BR-010.3** The events and recipients are in §12.
- **BR-010.4** In this demonstration, email is delivered to a local mail catcher (Mailpit), not to real mailboxes.
- **BR-010.5** A notification never contains a skill assessment, a rejection comment meant for management, or another
  employee's data.

### BRD-011: Progress and Status Tracking

**Raised by:** The need for one view of where an application stands.
**Business need:** Each person sees the status of the applications they are entitled to see.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-011.1** The employee sees their application as the six stages in §7 and who it is pending with.
- **BR-011.2** The current manager sees their employees' applications awaiting decision, and a history of past ones.
- **BR-011.3** The hiring manager sees their posting's applicants, and counts by stage.
- **BR-011.4** HR sees the applications of the employees they are assigned to, with the interview schedule, and
  can send reminders.
- **BR-011.5** The Super Administrator sees no individual application.

### BRD-012: Who Sees What

**Raised by:** The need to protect employees who apply.
**Business need:** An application is visible only to those who have to act on it.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-012.1** An employee sees only their own applications, notifications and profile.
- **BR-012.2** A current manager sees only their direct reports' applications.
- **BR-012.3** A hiring manager sees only released applicants to their own postings.
- **BR-012.4** HR sees only the employees they are assigned to.
- **BR-012.5** Knowing an application's identifier never grants access to it.
- **BR-012.6** Every decision — post, withdraw, apply, approve, reject, remind, schedule, result, select, transfer — is
  recorded with who, when and, where given, the comment.

**Decided risk:** The current manager learns that an employee has applied before any interview. This is deliberate,
because the decision to release belongs to the manager (§3). Some organisations tell the manager only after a
shortlist; the heads may choose to revisit this (§16).

### BRD-013: Demo Environment Reset

**Raised by:** The need to repeat a live demonstration.
**Business need:** Return the local demo to an empty organisation without rebuilding it, so the import can be shown again.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-013.1** The reset removes employees, postings, applications, notifications and sessions, and keeps the reference
  data, roles and the skills master list.
- **BR-013.2** One Super Administrator remains, so the import can be performed.
- **BR-013.3** It is a local demonstration tool, not a product capability. It refuses a database that does not look
  local, and cannot be reached from the portal.

### BRD-014: Oversight Summary for the Heads

**Raised by:** The CEO, CTO, Head of HR and Head of Operations.
**Business need:** See how internal mobility is working across the organisation, without opening any individual application.
**Sponsor / Priority:** Not stated.

**Requirements**

- **BR-014.1** Only the CEO, the CTO, the Head of HR, the Head of Operations and the Super Administrator may open the summary.
- **BR-014.2** It shows **totals only**: no individual application, employee name or comment appears.
- **BR-014.3** For a chosen period it shows:
  - postings published, open, closed and withdrawn, by department;
  - applications by status;
  - the **average days** a current manager takes to decide, and how many decisions have waited more than 5 days;
  - the **average days** from publishing a posting to its last opening being filled;
  - **employees moved in and out** of each department, and the net change;
  - rejections by stage: manager, shortlist, interview.
- **BR-014.4** Figures are by department, **not by named manager**. Reporting on individual managers is not part of this version.
- **BR-014.5** The summary reads the same records the journey writes; it holds no figures of its own.

---

## 9. Status Models

### 9.1 Posting

| Status | Meaning |
|---|---|
| **Draft** | Being written. Editable, deletable, invisible to employees |
| **Open** | Published. Cannot be edited. Visible to employees |
| **Closed** | Its closing date has passed, or its openings are all filled |
| **Withdrawn** | The poster withdrew it. Its live applications ended |

### 9.2 Application

| Status | Meaning | Ends the application? |
|---|---|---|
| **Applied** | Submitted; with the current manager | No |
| **Manager approved** | Released, with a release date; visible to the hiring manager | No |
| **Shortlisted** | The hiring manager chose them for interview; with HR to schedule | No |
| **In interviews** | At least one round scheduled | No |
| **Selected** | Selected; joining on the effective date | No |
| **Transferred** | The move has taken effect | Yes |
| **Manager rejected** | The current manager did not approve | Yes |
| **Not shortlisted** | The hiring manager declined them, with a reason | Yes |
| **Interview rejected** | A round was failed | Yes |
| **Withdrawn** | The employee withdrew | Yes |
| **Position filled / Posting closed / Posting withdrawn** | The posting ended first | Yes |

A Bench employee skips the current manager: their application starts as released (**Manager approved**) and goes straight to the hiring manager's shortlist.

---

## 10. Business Rules

| ID | Rule |
|---|---|
| BUS-RULE-001 | Only a signed-in, active employee who is not serving notice may apply. |
| BUS-RULE-002 | An employee has at most one active application. |
| BUS-RULE-003 | A published posting is never edited; it is withdrawn and reposted. |
| BUS-RULE-004 | A posting's skills come only from the master list. |
| BUS-RULE-005 | A posting needs at least one must-have skill and one opening. |
| BUS-RULE-006 | The match percentage is fixed when the employee applies. |
| BUS-RULE-007 | The current manager's approval precedes the hiring manager seeing an applicant. A Bench employee needs none. |
| BUS-RULE-008 | A release date is today or later, and may only be moved earlier. |
| BUS-RULE-009 | A reminder to a manager may be sent at most once every 5 days. |
| BUS-RULE-010 | HR cannot mark more employees Selected than a posting has openings. |
| BUS-RULE-011 | A posting closes when its openings are all filled, or on its closing date. |
| BUS-RULE-012 | The effective date is the later of the release date and the date of selection. |
| BUS-RULE-013 | After a rejection, the employee cannot apply to that posting again, and it leaves their list. |
| BUS-RULE-014 | An application ends if the employee is no longer active. |
| BUS-RULE-015 | No one approves their own application; their reporting manager decides, and the HR Vice President acts as HR for an HR user's own. |
| BUS-RULE-016 | An HR user's own transfer cannot complete while it leaves a department and location they serve with no HR. |
| BUS-RULE-018 | The oversight summary shows totals by department and never an individual application. |
| BUS-RULE-019 | HR interviews only applicants the hiring manager has shortlisted. Declining a released applicant needs a reason. |
| BUS-RULE-017 | A posting's poster, hiring manager and department are fixed when it is published. |

---

## 11. Data Requirements

### 11.1 Employee

Employee code · first and last name · email · department · location · role · **reporting manager** (blank = Bench) ·
**Assigned HR** (always present) · **HR Vice President** where the department has one · **skills** (from the master list) ·
**total years of experience** · employment status (*active*, *serving notice* or *inactive*; only *active* employees may apply) · portal user identifier.

### 11.2 Job posting

Role · department · location · number of openings · must-have skills · good-to-have skills · minimum experience ·
maximum experience · description · closing date · status · poster · hiring manager · published date.

### 11.3 Application

Employee · posting · match percentage and flags recorded at applying · status · current manager's decision, comment and
release date · interview rounds · selection · effective date · timestamps.

### 11.4 Interview round

Application · sequence · name · date and time · mode and link or place · interviewer names · notes · result · result time.

### 11.5 Notification

Recipient · event · text · channel result · read state · time.

---

## 12. Notifications

Every row below is an in-app notice **and** an email.

| Event | Who is told |
|---|---|
| Employee applies | Current manager (not for a Bench employee) |
| Reminder from HR | The manager |
| Manager approves, with release date | Employee, hiring manager, HR |
| Manager brings the release date earlier | Employee, hiring manager, HR |
| Manager rejects | Employee (status only), HR |
| Hiring manager shortlists | Employee, HR |
| Hiring manager declines (not shortlisted) | Employee (status only), HR |
| Interview scheduled, rescheduled or cancelled | Employee |
| A round fails | Employee, HR |
| Selected | Employee, current manager, hiring manager |
| Transfer takes effect | Employee, old manager, hiring manager, HR |
| Posting withdrawn or closed with live applications | Each affected employee and current manager |
| Email delivery fails | HR (in-app only) |

---

## 13. Edge Cases and Decisions

| Situation | Decision | State |
|---|---|---|
| A manager or HR user applies | Allowed; their reporting manager decides; the HR Vice President acts as HR for an HR user | Decided |
| The applicant has no manager | They are on the Bench; the manager step is skipped | Decided |
| An applicant lacks a must-have skill or experience | May apply; flagged | Decided |
| The applicant is in the same department as the posting | Allowed only if the role or location differs | Decided |
| The applicant is serving notice | May not apply | Decided |
| A posting's owner leaves or moves | HR reassigns it to the department's new manager | Decided |
| A repeat import | Replaces profiles; a missing employee is inactive and their applications end | Decided |
| The applicant is rejected by their manager | Application ends; can apply elsewhere; cannot re-apply to this posting | Decided |
| The posting fills while a decision is pending | Application ends as "Position filled" | Decided |
| The hiring manager has more released applicants than they want to interview | They shortlist some and decline the rest with a reason; HR interviews only the shortlisted | Decided |
| The hiring manager declines an applicant | Application ends; the employee sees "not shortlisted" without the reason; cannot re-apply to this posting | Decided |
| The posting is withdrawn with live applications | They end; people are told | Decided |
| A published posting has a mistake | Withdraw and repost | Decided |
| Two employees are selected for the last opening at once | The second is refused | Decided |
| The interviews finish before the release date | Employee stays until the release date, then moves | Decided |
| The interviews finish after the release date | The employee moves on selection | Decided |
| The manager does not respond | HR reminds, once every 5 days; no escalation | Decided |
| The reporting line changes during an application | The new manager decides; the old one loses access | Decided |
| The employee leaves the company or becomes inactive | Their application ends | Decided |
| A new import changes a profile mid-application | The recorded match percentage is unchanged | Decided |
| An employee has no skills in their profile | Shown at 0% with a prompt to complete the profile in the source system | Decided |
| Email cannot be sent | The in-app notice stands; HR sees the failure | Decided |
| Interview times overlap | Warning only | Decided |
| A round is recorded wrongly | Correctable with an audit entry until the employee is selected | Decided |
| Two applicants rank equally | Earlier application first | Decided |
| A skill is retired while used | Hidden from new use; existing use untouched | Decided |
| An HR user's transfer would leave a served department with no HR | Blocked until another HR is mapped | Decided |
| The destination department and location has no HR mapped | The department's HR Vice President is Assigned HR | Decided |

---

## 14. Dependencies

| Dependency | Status |
|---|---|
| **Third-party employee data source.** The authority for employee data, including skills, experience and reporting lines. Excel import stands in for it | Stand-in used |
| **Organisation reference data.** Departments, locations, roles | Provided (§6) |
| **Skills master list.** Maintained by the Super Administrator | Built here |
| **HR mapping.** Which HR serves which department and location, and each department's HR Vice President | Imported with employee data |
| **Email service.** Mailpit in the demonstration | Local catcher. The application does not go to production |
| **Hosting portal identity.** Replaces the demonstration sign-in in production | Not integrated here |

---

## 15. Assumptions

1. Employee data in the source system is correct and current; the portal does not correct it.
2. An HR user is always mapped to every employee, including those on the Bench.
3. Every department has an HR user and, where it has one, a HR Vice President.
4. An employee's skills and experience are maintained in the source system, not in the portal.
5. Interviewer names are free text; interviewers do not sign in.
6. Dates are held in one time zone convention and shown in local time. *(Technical detail left to the plan.)*
7. The demonstration database is local and holds nothing that matters, so the reset (BRD-013) may delete everything.
8. An organisation-wide Head of HR or Head of Operations has no part in individual applications.

---

## 16. Open Questions

None. The release date can never be moved later; a manager who cannot spare the person rejects the application instead.

---

## 17. Out of Scope

- Hiring from outside the organisation, and any offer, salary, grade or band change.
- Payroll, IT access and Facilities activities (BR-009.6).
- Headcount, budget approval, and automatic vacancies for the department an employee leaves.
- Proficiency levels for skills; certifications; verifying a skill claim.
- Calendar integration or interviewer sign-in.
- A real email provider and mail delivery to real mailboxes. This is a demonstration application and will not go to production.
- Reversing a completed transfer, and cancelling after selection.
- Creating or editing employee data in the portal.
- Automatic escalation or auto-approval when a manager does not respond.

---

## 18. Success Criteria

1. A manager can draft, publish and withdraw a posting, and a published posting cannot be edited.
2. An employee sees only open postings, ranked, with the match percentage and flags, and can apply to one at a time.
3. The current manager's decision, with a release date, is the only way an applicant reaches the hiring manager,
   except a Bench employee.
4. The hiring manager can shortlist some released applicants and decline others with a reason, and HR can schedule
   interviews only for the shortlisted.
5. HR can schedule any number of rounds, and each scheduling sends an email and an in-app notice.
6. Selecting up to the number of openings closes the posting and removes it from every employee's list.
7. The transfer takes effect on the later of the release date and the date of selection, and the employee's record
   changes on that date.
8. A rejected employee cannot re-apply to the same posting, and does not see it again.
9. No person sees an application they have no part in.
10. A file with an unknown skill is rejected whole, with the row and column named.
11. The organisation heads can open a summary of totals by department and period, and never see an individual application.

---

## 19. Business Decisions and Technical Decisions

| Item | Kind | Owner |
|---|---|---|
| Who may post; no budget approval; no automatic backfill | **Business** | Heads |
| The match formula (70/30) and that experience is a check, not a score | **Business** | Heads |
| One active application; no re-application after rejection | **Business** | Heads |
| Who decides release; reminder and no escalation | **Business** | Heads |
| The hiring manager shortlists before HR interviews; a decline needs a reason | **Business** | Heads |
| The six-stage progress view; no Payroll, IT or Facilities steps | **Business** | Heads |
| Where the match is computed, and how a stored percentage is kept | **Technical** | Engineering (plan) |
| How two simultaneous selections for the last opening are prevented | **Technical** | Engineering (plan) |
| How and when the effective date is applied | **Technical** | Engineering (plan) |
| How email is sent and its failures recorded | **Technical** | Engineering (plan) |
| Time-zone storage; scheduling-conflict detection | **Technical** | Engineering (plan) |
| Master-list and import-template generation | **Technical** | Engineering (plan) |
