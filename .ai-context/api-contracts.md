# API Contracts — Internal Job Mobility Portal

## 1. Purpose

An index of every endpoint and the specification that owns its contract. This is a **map, not the contract**: payloads, status codes and errors live in the spec named against each endpoint. The running API describes itself at `/api/docs` (Swagger UI) and `/api/docs.json` (OpenAPI 3.0).

## 2. Conventions

| Convention | Value |
|---|---|
| Base path | `/api/v1` |
| Transport | REST over JSON |
| Public identifiers | `JOB-000001`, `APP-000001`, and the employee code. Internal UUIDs are never exposed |
| Authentication | Session cookie (HttpOnly, SameSite=Lax) |
| Identity | Derived on the server. No endpoint accepts an identity or role from the client |
| Errors | `{ "code", "message" }`; validation adds `errors:[{ field, message }]` |
| Lists | `limit` and `offset`; response `{ items, total }` |
| Dates | ISO 8601; date-times in UTC |
| Unseen records | Return 404, not 403 |

## 3. Endpoints

| Method | Path | Owning spec |
|---|---|---|
| GET | `/api/v1/job-postings/{id}/applicants?limit=&offset=` | [applicant-review](specs/applicant-review.spec.md) |
| GET | `/api/v1/job-postings/{id}/applicants/{applicationId}` | [applicant-review](specs/applicant-review.spec.md) |
| POST | `/api/v1/applications/{id}/shortlist-decision` | [applicant-review](specs/applicant-review.spec.md) |
| GET | `/api/v1/applications/{id}` | [application-tracking](specs/application-tracking.spec.md) |
| GET | `/api/v1/reference` | [job-posting](specs/job-posting.spec.md) |
| GET | `/api/v1/me` | [data-access-control](specs/data-access-control.spec.md) |
| GET | `/api/v1/admin/employees/import-template` | [employee-data-import](specs/employee-data-import.spec.md) |
| POST | `/api/v1/admin/employees/import` | [employee-data-import](specs/employee-data-import.spec.md) |
| GET | `/api/v1/hr/interviews?status=` | [interview-scheduling](specs/interview-scheduling.spec.md) |
| POST | `/api/v1/applications/{id}/interview-rounds` | [interview-scheduling](specs/interview-scheduling.spec.md) |
| PATCH | `/api/v1/applications/{id}/interview-rounds/{roundId}` | [interview-scheduling](specs/interview-scheduling.spec.md) |
| POST | `/api/v1/applications/{id}/interview-rounds/{roundId}/result` | [interview-scheduling](specs/interview-scheduling.spec.md) |
| POST | `/api/v1/applications/{id}/selection` | [interview-scheduling](specs/interview-scheduling.spec.md) |
| GET | `/api/v1/job-openings?limit=&offset=` | [job-application](specs/job-application.spec.md) |
| GET | `/api/v1/job-openings/{id}` | [job-application](specs/job-application.spec.md) |
| POST | `/api/v1/job-openings/{id}/applications` | [job-application](specs/job-application.spec.md) |
| POST | `/api/v1/applications/{id}/withdrawal` | [job-application](specs/job-application.spec.md) |
| POST | `/api/v1/job-postings` | [job-posting](specs/job-posting.spec.md) |
| GET | `/api/v1/job-postings?status=&mine=true&limit=&offset=` | [job-posting](specs/job-posting.spec.md) |
| GET | `/api/v1/job-postings/{id}` | [job-posting](specs/job-posting.spec.md) |
| PATCH | `/api/v1/job-postings/{id}` | [job-posting](specs/job-posting.spec.md) |
| DELETE | `/api/v1/job-postings/{id}` | [job-posting](specs/job-posting.spec.md) |
| POST | `/api/v1/job-postings/{id}/reassignment` | [job-posting](specs/job-posting.spec.md) |
| GET | `/api/v1/manager/decisions?scope=pending|history` | [manager-release-decision](specs/manager-release-decision.spec.md) |
| POST | `/api/v1/applications/{id}/manager-decision` | [manager-release-decision](specs/manager-release-decision.spec.md) |
| PATCH | `/api/v1/applications/{id}/release-date` | [manager-release-decision](specs/manager-release-decision.spec.md) |
| POST | `/api/v1/applications/{id}/reminders` | [manager-release-decision](specs/manager-release-decision.spec.md) |
| GET | `/api/v1/oversight/summary?from=2027-01-01&to=2027-03-31` | [oversight-summary](specs/oversight-summary.spec.md) |
| GET | `/api/v1/auth/accounts` | [portal-authentication](specs/portal-authentication.spec.md) |
| POST | `/api/v1/auth/session` | [portal-authentication](specs/portal-authentication.spec.md) |
| GET | `/api/v1/auth/session` | [portal-authentication](specs/portal-authentication.spec.md) |
| DELETE | `/api/v1/auth/session` | [portal-authentication](specs/portal-authentication.spec.md) |
| GET | `/api/v1/skills?includeRetired=false` | [skills-master-list](specs/skills-master-list.spec.md) |
| POST | `/api/v1/admin/skills` | [skills-master-list](specs/skills-master-list.spec.md) |
| PATCH | `/api/v1/admin/skills/{id}` | [skills-master-list](specs/skills-master-list.spec.md) |
| POST | `/api/v1/admin/transfers/process-due` | [transfer-execution](specs/transfer-execution.spec.md) |
| POST | `/api/v1/job-postings/{id}/publish` | [job-posting](specs/job-posting.spec.md) |
| POST | `/api/v1/job-postings/{id}/withdrawal` | [job-posting](specs/job-posting.spec.md) |
| GET | `/api/v1/applications?view=mine|team|assigned` | [application-tracking](specs/application-tracking.spec.md) |
| GET | `/api/v1/notifications` | [notifications](specs/notifications.spec.md) |
| GET | `/api/v1/notifications/unread-count` | [notifications](specs/notifications.spec.md) |
| POST | `/api/v1/notifications/{id}/read` | [notifications](specs/notifications.spec.md) |
| POST | `/api/v1/notifications/read-all` | [notifications](specs/notifications.spec.md) |
| GET | `/api/v1/hr/notification-failures` | [notifications](specs/notifications.spec.md) |
