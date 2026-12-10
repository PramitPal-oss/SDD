# Data Model — Internal Job Mobility Portal

## 1. Purpose
The tables behind the specs, as built. The schema is plain SQL in `apps/api/migrations/001_schema.sql` (tables), `002_reference_data.sql` (departments, locations, roles, starter skills and the Super Administrator) `003_shortlisting.sql` (the hiring manager's shortlist, BRD v1.1) and `004_more_skills.sql` (about 70 more skills: DevOps, cloud, data, back-end, front-end, testing and ways of working). All can be re-run safely.

## 2. Overview
```text
departments, locations, job_roles ──┐
skills ── employee_skills ──────────┤
                                    employees ── portal_roles
                                       │  (manager_id null = Bench)
hr_assignments, department_hrvp ───────┤        view: employee_effective_hr
                                       │
job_postings ── job_posting_skills     │
     │                                 │
     └── applications ─────────── (employee)
            ├── interview_rounds
            ├── application_reminders
            └── audit_events
notifications        sessions
```

## 3. Tables

| Table | Notes |
|---|---|
| `employees` | Code, name, email, department, location, role, `manager_id` (null = Bench), `hr_employee_id`, `total_experience_years`, `employment_status` (ACTIVE / SERVING_NOTICE / INACTIVE), `portal_user_id` |
| `employee_skills` | Employee ↔ skill |
| `portal_roles` | CEO, CTO, HEAD_HR, HEAD_OPS, SUPER_ADMIN |
| `hr_assignments` | Department + location → HR employee |
| `department_hrvp` | One HR Vice President per department (also HR for HR staff) |
| `employee_effective_hr` | View: the HR who looks after each employee |
| `sessions` | SHA-256 hash of the session token, expiry, revoked time. The raw token lives only in the cookie |
| `skills` | `name`, `name_key` (unique), `retired` |
| `job_postings` | Public id `JOB-nnnnnn`; poster, hiring manager, department, location, role, openings, min and max experience, closing date, status, `closed_reason`, `needs_reassignment` |
| `job_posting_skills` | `kind` MUST or GOOD |
| `applications` | Public id `APP-nnnnnn`; status; match percent, experience flag and skill snapshot frozen at applying; `manager_decision` (APPROVED / REJECTED / SKIPPED), comment, `shortlist_decision` (SHORTLISTED / NOT_SHORTLISTED), `shortlist_reason`, who decided and when, release and effective dates, previous manager, source department, `blocked_reason` |
| `application_reminders` | Who reminded and when |
| `interview_rounds` | `seq`, `name`, `scheduled_at`, `mode` (IN_PERSON / ONLINE), `venue_or_link`, `interviewers`, `notes`, `result` (PASSED / FAILED / NO_SHOW), `feedback`, `cancelled` |
| `notifications` | Recipient, type, title, body, link, read time, `email_status` (PENDING / SENT / FAILED / NOT_APPLICABLE), email error |
| `audit_events` | Append-only: who, what, when, comment |

## 4. Status values
- **Posting:** DRAFT, OPEN, CLOSED (closing date or filled), WITHDRAWN.
- **Application, live:** APPLIED (with the current manager), MANAGER_APPROVED (released, with the hiring manager to shortlist), SHORTLISTED (with HR to interview), IN_INTERVIEWS, SELECTED, TRANSFERRED.
- **Application, ended:** MANAGER_REJECTED, NOT_SHORTLISTED, INTERVIEW_REJECTED, WITHDRAWN, POSITION_FILLED, POSTING_CLOSED, POSTING_WITHDRAWN, EMPLOYEE_LEFT.

## 5. Constraints
- One live application per employee (partial unique index `applications_one_active_per_employee`).
- Skill names are unique ignoring case and spaces.
- Postings and applications are shown by public id; internal UUIDs are not exposed.
- Public ids come from two sequences, restarted by the demo reset.

## 6. Retired from the earlier design
The old transfer-request tables are dropped once by `001_schema.sql` if it finds them. The demo reset (`scripts/reset-demo-data.sql`) empties every journey table and keeps reference data and the skills list.
