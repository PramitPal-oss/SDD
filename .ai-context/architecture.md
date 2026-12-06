# Architecture — Internal Job Mobility Portal

## 1. Purpose
How the system is built, in one page. Business rules are in `BRD.md`; contracts are in the specs.

## 2. Overview
```text
Browser (React) ──HTTP/JSON──> API (Express, TypeScript) ──SQL──> PostgreSQL
                                   │
                                   └──SMTP──> Mailpit (demo mail)
```
Docker Compose runs the database, API and web app. The web app is served at `localhost:8080`.

## 3. Frontend
React with TanStack Query, Axios and React Router; Tailwind and shadcn components (ADR-0002). Pages: sign-in, openings, my applications, post a job, my postings, applicants, decisions, HR interviews, notifications, oversight summary, admin (skills, import).

## 4. Backend
Feature folders under `apps/api/src/features/`, each with routes, service, repository and tests. Zod validates input. Errors use `{code, message}`.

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

Application: PENDING_MANAGER ─approve─> IN_INTERVIEW ─select─> SELECTED ─effective date─> TRANSFERRED
                  │                          │
                  └─reject─> ended           └─failed round─> ended
Bench employees start at IN_INTERVIEW.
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
Closing dates and due transfers are applied by a daily job and also on read. The demo has a button for the Super Administrator to run the transfer job at once.

## 12. Audit
Every decision, result correction, selection and record view writes an append-only row to `application_events`.

## 13. Testing
Jest and Supertest for the API, Vitest for the web, written test-first. The match function is pure and tested without a database.

## 14. Demo reset
`npm run demo:reset` empties employees and everything derived, keeps reference data and skills, and re-creates the Super Administrator.

## 15. Decisions in force
- ADR-0001 cookie session sign-in; ADR-0002 design system; ADR-0004 internal job mobility replaces the transfer request. ADR-0003 is superseded.
