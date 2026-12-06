# Spec: Applicant Review by the Hiring Manager

## Spec ID
applicant-review

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-007

## Intent
Let the hiring manager see who applied to their posting, ranked by match, but only those whose current manager has released them (or who are on the Bench).

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- The hiring manager is named on the posting. Only that person sees applicants. The HR who posted does not.
- The hiring manager does not decide; interview results decide ([interview-scheduling](interview-scheduling.spec.md)).

## API Contract

### applicant-review.API01 — GET /api/v1/job-postings/{id}/applicants?limit=&offset=
Success 200:
```json
{ "items":[{ "applicationId":"APP-000001", "employee":{ "name":"string", "department":"string", "location":"string", "benched":false },
  "tag":null, "experienceYears":6, "skills":["Java"], "matchPercent":82, "experienceMet":true, "relocation":false,
  "matchedSkills":[], "missingSkills":[], "releaseDate":"2027-02-15", "status":"IN_INTERVIEWS", "statusLabel":"…", "appliedAt":"…" }],
  "total": 12, "counts": { "waitingForCurrentManager": 4, "released": 12, "inInterviews": 3, "selected": 1 } }
```
`tag` is `"Bench"` for an employee with no manager.
Applicants waiting for their manager are counted, not listed.

### applicant-review.API02 — GET /api/v1/job-postings/{id}/applicants/{applicationId}
Detail with interview rounds and results.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 404 | Not the caller's posting (non-disclosure) | `{ "code": "POSTING_NOT_FOUND", "message": "…" }` |

## Acceptance Criteria
1. applicant-review.AC1 — Given released applicants, then they are listed highest match first.
2. applicant-review.AC2 — Given an applicant waiting for their own manager, then they are not listed and only counted.
3. applicant-review.AC3 — Given a rejected-by-manager applicant, then they are neither listed nor counted.
4. applicant-review.AC4 — Given a Bench applicant, then they are listed as soon as they apply.
5. applicant-review.AC5 — Given any caller other than the hiring manager, then 404 is returned.
6. applicant-review.AC6 — Given equal match, then the earlier application comes first.
7. applicant-review.AC7 — Given an applicant, then the manager's rejection comment is never shown.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| applicant-review.UT01 | AC1 | Three released | Ordered |
| applicant-review.UT02 | AC2 | One pending | Counted only |
| applicant-review.UT03 | AC3 | One rejected | Absent |
| applicant-review.UT04 | AC4 | Bench | Listed |
| applicant-review.UT05 | AC5 | Other manager, HR poster | 404 |
| applicant-review.UT06 | AC6 | Tie | Earlier first |
| applicant-review.UT07 | AC7 | Detail | No comment field |

## Explicitly Out of Scope
- Accepting or rejecting from this screen, exporting, comparing candidates.

## Non-Functional Constraints (from constitution.md)
- Paginated; default 20.
