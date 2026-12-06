# Data Model — Internal Job Mobility Portal

## 1. Purpose
The tables that back the specs. Existing tables are kept where they still fit; new ones arrive through migrations 013 to 017.

## 2. Overview
```text
departments, locations, roles ──┐
skills ── employee_skills ──────┤
                                employees ── employee_roles
                                   │  (reporting_manager_id null = Bench)
department_hr_assignments ─────────┤
                                   │
job_postings ── job_posting_skills │
     │                             │
     └── applications ───────── (employee)
            ├── interview_rounds
            ├── application_reminders
            ├── application_events   (audit trail)
            └── notifications
portal_sessions
```

## 3. Tables

| Table | State | Notes |
|---|---|---|
| `employees` | Changed (013) | Adds `total_experience_years`, `employment_status` (ACTIVE / SERVING_NOTICE / INACTIVE). `reporting_manager_id` nullable |
| `employee_roles` | Kept | Portal roles: CEO, CTO, HEAD_HR, HEAD_OPS, SUPER_ADMIN |
| `department_hr_assignments` | Kept | Department + location → HR; plus an HR Vice President per department |
| `portal_sessions` | Kept | Migration 008 |
| `skills` | New (013) | `name`, `name_key` (unique), `retired` |
| `employee_skills` | New (013) | Employee ↔ skill |
| `job_postings` | New (014) | Public id `JOB-nnnnnn`; owner, hiring manager, department, location, role, openings, min experience, closing date, status, `needs_reassignment` |
| `job_posting_skills` | New (014) | `kind` MUST or GOOD |
| `applications` | New (015, 016) | Public id `APP-nnnnnn`; status; frozen match and skill snapshot; release, selection, effective and transfer dates; ended reason; blocked reason |
| `application_reminders` | New (015) | Who reminded and when |
| `application_events` | New (015) | Append-only audit: who, what, when |
| `interview_rounds` | New (016) | Round number, time, mode, interviewer, result, feedback, cancelled |
| `notifications` | New (017) | Recipient, type, text, link, read time, email status and error |

## 4. Status values
- **Posting:** DRAFT, OPEN, CLOSED, WITHDRAWN.
- **Application:** PENDING_MANAGER, IN_INTERVIEW, SELECTED, TRANSFERRED; ended: REJECTED, NOT_RELEASED, WITHDRAWN, POSITION_FILLED, POSTING_WITHDRAWN, SELECTED_ELSEWHERE, EMPLOYEE_LEFT.

## 5. Constraints
- One live application per employee and posting (partial unique index).
- Skill names are unique ignoring case and spaces.
- Postings and applications never expose their UUIDs.
- `application_events` is insert-only.

## 6. Retired from the earlier design
`employee_transfer_requests`, `transfer_approval_actions`, `transfer_downstream_activities` and `transfer_notifications` are dropped by migration 013 after the data is no longer needed. The demo reset covers the new tables.
