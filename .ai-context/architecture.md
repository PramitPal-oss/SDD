# Architecture — Internal Job Mobility Portal

## 1. Purpose
How the system is built, in one page. Business rules are in `BRD.md`; contracts are in the specs.

## 2. Overview
```text
Browser (React) ──HTTP/JSON──> API (Express, TypeScript) ──SQL──> PostgreSQL
                                   │
                                   └──SMTP──> Mailpit (demo mail)
```
Docker Compose runs the database, API, web app and Mailpit. The web app is at `localhost:8080`, Swagger UI at `localhost:4000/api/docs`, caught emails at `localhost:8025`.

## 3. Frontend
React with TanStack Query, Axios and React Router; Tailwind and shadcn components (ADR-0002). Screens: sign-in, job openings, my applications, approvals, job postings (with form), applicants, team progress, interviews, notifications, overview, admin (import, skills, due transfers). The menu shows only what the user's role allows; the API checks again.

## 4. Backend
Module folders under `apps/api/src/modules/`, each with its routes (and service where needed). Data access is plain SQL through `pg` — no ORM. Zod validates input. Errors use `{code, message}`. Swagger is served from `modules/docs`.

| Feature | Spec |
|---|---|
| import, skills, auth, access | employee-data-import, skills-master-list, portal-authentication, data-access-control |
| postings, applications, decisions, applicants, interviews | job-posting, job-application, manager-release-decision, applicant-review, interview-scheduling |
| transfers, notifications, tracking, oversight | transfer-execution, notifications, application-tracking, oversight-summary |

## 5. Authentication
Cookie session (ADR-0001), gated by `PORTAL_SESSION_AUTH_ENABLED`. Identity is read from the session; the client never sends a role.

## 6. Access control
One shared check decides who can see a record (data-access-control). Capabilities are derived from data: manager = has direct reports; HR = in the department-and-location mapping. A record the caller may not see returns 404.

## 7. Workflow
```text
Draft ─publish─> OPEN ─closing date / filled / withdrawn─> CLOSED or WITHDRAWN

Application: APPLIED ─approve─> MANAGER_APPROVED ─shortlist─> SHORTLISTED ─first round─> IN_INTERVIEWS ─select─> SELECTED ─effective date─> TRANSFERRED
                │                       │                                          │
                └─reject─> MANAGER_     └─decline (reason)─> NOT_SHORTLISTED      └─failed round─> INTERVIEW_REJECTED
                           REJECTED
Current manager approves or rejects; the hiring manager shortlists or declines; HR interviews only the shortlisted.
Bench employees start at MANAGER_APPROVED (no manager step).
Other endings: WITHDRAWN, POSITION_FILLED, POSTING_CLOSED, POSTING_WITHDRAWN, EMPLOYEE_LEFT.
```

## 8. Matching
`match = round(0.7 × must-have % + 0.3 × good-to-have %)`. Experience is a met / not met flag. The result is frozen on the application.

## 9. Transactions and concurrency
- Import is one transaction.
- Selection locks the posting row, so the last opening can be won only once.
- Each transfer is its own transaction and is safe to repeat.

## 10. Notifications
Written in the same transaction as the event. Email is sent afterwards through SMTP; a failure is recorded and shown to HR, never raised to the user.

## 11. Time-based work
Closing dates and due transfers are applied by a timer in the API (every few minutes, `SWEEP_INTERVAL_SECONDS`) and also on read. The demo has a button for the Super Administrator to run the transfer job at once.

## 12. Audit
Every decision, result correction, selection and record view writes an append-only row to `audit_events`.

## 13. Testing
Jest and Supertest for the API (against a separate test database), Vitest for the web, written test-first. The match function is pure and tested without a database.

## 14. Demo reset
`npm run demo:reset` empties employees and everything derived, keeps reference data and skills, and re-creates the Super Administrator.

## 15. Decisions in force
- ADR-0001 cookie session sign-in; ADR-0002 design system; ADR-0004 internal job mobility replaces the transfer request. ADR-0003 is superseded.
