# Spec: Job Posting

## Spec ID
job-posting

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-004

## Intent
Let a manager or HR post an internal opening for a department and location, with the skills and experience needed.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Any manager or HR may post, with no budget approval step.
- A posting is saved as a draft first. Once published it cannot be edited; it can only be withdrawn.
- Skills come from the master list: must-have and good-to-have.
- The poster owns the posting. If the poster leaves or changes department, the posting is flagged for HR to reassign.
- Public ID format `JOB-000001`.

## API Contract

### job-posting.API01 — POST /api/v1/job-postings
_(creates a draft)_
```json
{ "department": "string", "location": "string", "role": "string",
  "openings": 1, "minExperienceYears": 3, "maxExperienceYears": 8,
  "mustHaveSkills": ["Java"], "goodToHaveSkills": ["Docker"],
  "description": "string", "closingDate": "2027-01-31", "hiringManagerCode": "E020" }
```
Success 201: the posting with `status: "DRAFT"`. A posting is named by its **role** (BR-004.2): there is no separate title field on the form, and the API sets `title` to the role's name (an optional `title` is still accepted). Skills are given by name or id from the master list. `hiringManagerCode` is needed only when HR posts for a department they do not manage.

### job-posting.API02 — GET /api/v1/job-postings?status=&mine=true&limit=&offset=
Success 200: `{ items:[...], total }`

### job-posting.API03 — GET /api/v1/job-postings/{id}

### job-posting.API04 — PATCH /api/v1/job-postings/{id}
_(draft only; same fields)_

### job-posting.API05 — DELETE /api/v1/job-postings/{id}
_(draft only) — 204_

### job-posting.API06 — POST /api/v1/job-postings/{id}/publish
_200, status OPEN_

### job-posting.API07 — POST /api/v1/job-postings/{id}/withdrawal
_200, status WITHDRAWN_

### job-posting.API08 — POST /api/v1/job-postings/{id}/reassignment
_(HR) { "ownerId": "string" } — 200_

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Missing field, no must-have skill, openings < 1, closing date in the past | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Caller may not post for this department (not its manager, nor HR serving it) | `{ "code": "NOT_ALLOWED_TO_POST", "message": "…" }` |
| 403 | Caller is not the owner of the posting | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Unknown or not visible | `{ "code": "POSTING_NOT_FOUND", "message": "…" }` |
| 409 | Edit or delete after publishing | `{ "code": "POSTING_NOT_DRAFT", "message": "…" }` |
| 409 | Withdraw when not open | `{ "code": "POSTING_NOT_OPEN", "message": "…" }` |
| 422 | Unknown or retired skill | `{ "code": "SKILL_NOT_IN_MASTER", "message": "…" }` |
| 422 | Same skill in both lists | `{ "code": "SKILL_REPEATED", "message": "…" }` |

## Acceptance Criteria
1. job-posting.AC1 — Given a manager, when a valid draft is created, then it is saved as DRAFT with an ID `JOB-nnnnnn`.
2. job-posting.AC2 — Given a draft, when published, then it becomes OPEN and visible to employees.
3. job-posting.AC3 — Given an OPEN posting, when an edit is attempted, then 409 is returned.
4. job-posting.AC4 — Given an OPEN posting, when the owner withdraws it, then it becomes WITHDRAWN and live applications end with the reason "Posting withdrawn".
5. job-posting.AC5 — Given the closing date passes, then the posting becomes CLOSED, new applications stop and applications still waiting for their current manager end.
6. job-posting.AC6 — Given all openings are filled, then the posting closes and the other live applications end as "Position filled".
7. job-posting.AC7 — Given a poster who leaves or changes department, then the posting is flagged `needsReassignment` and HR can reassign it.
8. job-posting.AC8 — Given a skill that is not in the master list, then the posting is refused.
9. job-posting.AC9 — Given a draft with no must-have skill, then publishing is refused.
10. job-posting.AC10 — Given a plain employee with no reports and not HR, then creating a posting is refused.
11. job-posting.AC11 — Given a manager, then they may post only for their own department; given HR, only for the departments they serve. The form offers only those departments (`postableDepartments` from `GET /api/v1/me`), and a posting for any other department is refused with 403 `NOT_ALLOWED_TO_POST`.
12. job-posting.AC12 — Given a posting without a title, then it is named after its role, and changing the role of a draft renames it.
13. job-posting.AC13 — Given the posting form, then role, location and both skill lists are searchable dropdowns; a skill chosen as must-have cannot be chosen as good-to-have (and the reverse); each missing or invalid field is named before the form is sent; the API still refuses an overlap with 422 `SKILL_REPEATED`.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| job-posting.UT01 | AC1 | Valid draft | 201 DRAFT |
| job-posting.UT02 | AC2 | Publish | OPEN |
| job-posting.UT03 | AC3 | Edit open posting | 409 |
| job-posting.UT04 | AC4 | Withdraw | Applications ended |
| job-posting.UT05 | AC5 | Past closing date | CLOSED, pending applications ended |
| job-posting.UT06 | AC6 | Last opening filled | CLOSED, others ended |
| job-posting.UT07 | AC7 | Owner made inactive | needsReassignment true |
| job-posting.UT08 | AC8 | Unknown skill | 422 |
| job-posting.UT09 | AC9 | No must-have | 400 |
| job-posting.UT10 | AC10 | Plain employee | 403 |
| job-posting.UT11 | AC11 | Manager posts for another department; `/me` lists allowed departments | 403 `NOT_ALLOWED_TO_POST`; manager gets own, HR gets served |
| job-posting.UT12 | AC12 | Draft without title; change role | Title = role name |

## Explicitly Out of Scope
- Budget or headcount approval, backfill rules, editing after publishing, salary, external candidates.

## Non-Functional Constraints (from constitution.md)
- List endpoints paginate (`limit` default 20, max 100).
- Closing is applied by a scheduled check and also whenever the posting is read.
