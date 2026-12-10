# Spec: Who Sees What

## Spec ID
data-access-control

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-012

## Intent
Make sure each person sees only the data their role needs, and that unseen records look like they do not exist.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- A person can hold several capabilities at once (an HR who is also a manager, for example).
- Capabilities are derived, not stored: **Manager** = has direct reports; **HR** = appears as Assigned HR for someone, via the department-and-location mapping; **HR Vice President** = named as such; **HEAD** roles (CEO, CTO, HEAD_HR, HEAD_OPS) and **SUPER_ADMIN** come from the import / seed.

## API Contract

### data-access-control.API01 — GET /api/v1/me
`{ "employeeCode", "name", "email", "capabilities":["EMPLOYEE","MANAGER","HR"], "department", "location", "role", "employmentStatus", "benched": false, "managerName", "postableDepartments":[{ "id", "code", "name" }] }`

`postableDepartments` lists the departments the caller may post a job for (BR-004.1): a manager their own, HR the ones they serve; empty for everyone else. The posting form offers only these.

### Visibility matrix (enforced on every endpoint)

| Data | Employee | Current manager | Hiring manager | Assigned HR | Heads | Super Admin |
|---|---|---|---|---|---|---|
| Own application | Yes | – | – | – | – | – |
| Application of a direct report | – | Yes | – | – | – | – |
| Applicants to own posting (released only) | – | – | Yes | – | – | – |
| Employee's applications (assigned) | – | – | – | Yes | – | – |
| Manager's rejection comment | – | Yes | – | Yes | – | – |
| Hiring manager's decline reason (not shortlisted) | – | – | Yes | Yes | – | – |
| Shortlist or decline a released applicant | – | – | Yes | – | – | – |
| Totals by department | – | – | – | – | Yes | Yes |

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | The role can never use the endpoint | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | The record exists but the caller may not see it | `{ "code": "NOT_FOUND", "message": "…" }` |

## Acceptance Criteria
1. data-access-control.AC1 — Given a manager, then `/me` includes MANAGER.
2. data-access-control.AC2 — Given a person who is HR for someone, then `/me` includes HR.
3. data-access-control.AC3 — Given a record the caller may not see, then 404 is returned, not 403.
4. data-access-control.AC4 — Given the HR who posted a job, then they cannot see its applicants unless they are the hiring manager.
5. data-access-control.AC5 — Given a head, then individual applications are not visible.
6. data-access-control.AC6 — Given a person with two capabilities, then the union of their access applies.
7. data-access-control.AC7 — Given any view of a record, then an audit entry is written (who, what, when).
8. data-access-control.AC8 — Given a Bench employee, then `/me` shows `benched: true` and no manager.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| data-access-control.UT01 | AC1 | Has reports | MANAGER |
| data-access-control.UT02 | AC2 | In HR mapping | HR |
| data-access-control.UT03 | AC3 | Other's application | 404 |
| data-access-control.UT04 | AC4 | HR poster | Applicants hidden |
| data-access-control.UT05 | AC5 | Head | No individual records |
| data-access-control.UT06 | AC6 | HR and manager | Both views |
| data-access-control.UT07 | AC7 | Read | Audit row |
| data-access-control.UT08 | AC8 | Bench | benched true |

## Explicitly Out of Scope
- Custom roles, delegation, per-field permissions.

## Non-Functional Constraints (from constitution.md)
- One shared access check used by every route (no per-route copies).
- Audit records are append-only.
