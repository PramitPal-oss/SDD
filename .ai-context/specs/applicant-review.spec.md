# Spec: Applicant Review by the Hiring Manager

## Spec ID
applicant-review

## Status
In Review v1.1 — adds shortlisting (BRD v1.1, BR-007.6 to BR-007.9)

## Linked BRD
.ai-context/BRD.md#BRD-007

## Intent
Let the hiring manager see who applied to their posting, ranked by match, but only those whose current manager has released them (or who are on the Bench), and choose whom to interview: shortlist them, or decline them with a reason.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- The hiring manager is named on the posting. Only that person sees applicants. The HR who posted does not.
- The hiring manager decides who is interviewed (shortlist or decline). Interview results then decide who is selected ([interview-scheduling](interview-scheduling.spec.md)). HR schedules interviews only for shortlisted applicants.
- Status flow here: MANAGER_APPROVED (released, awaiting shortlist) → SHORTLISTED, or → NOT_SHORTLISTED (ended).

## API Contract

### applicant-review.API01 — GET /api/v1/job-postings/{id}/applicants?limit=&offset=
Success 200:
```json
{ "items":[{ "applicationId":"APP-000001", "employee":{ "name":"string", "department":"string", "location":"string", "benched":false },
  "tag":null, "experienceYears":6, "skills":["Java"], "matchPercent":82, "experienceMet":true, "relocation":false,
  "matchedSkills":[], "missingSkills":[], "releaseDate":"2027-02-15", "status":"MANAGER_APPROVED", "statusLabel":"…", "appliedAt":"…", "shortlistReason":null }],
  "total": 12, "counts": { "waitingForCurrentManager": 4, "released": 12,
    "awaitingShortlist": 5, "notShortlisted": 2, "closedBeforeShortlist": 0,
    "shortlisted": 5, "inInterviews": 1, "notSelected": 2, "selected": 1, "closedAfterShortlist": 1 } }
```
The counts add up in two lines:
- `released` = `awaitingShortlist` + `notShortlisted` + `shortlisted` + `closedBeforeShortlist`.
- `shortlisted` counts everyone the hiring manager ever shortlisted, wherever they are now. It = `inInterviews` (shortlisted or in interviews) + `notSelected` (not selected after interview) + `selected` (selected or transferred) + `closedAfterShortlist`.
- "Closed" means the application ended for a reason outside this pipeline: position filled, posting closed or withdrawn, or the employee left.
`tag` is `"Bench"` for an employee with no manager.
Applicants waiting for their manager are counted, not listed.

### applicant-review.API02 — GET /api/v1/job-postings/{id}/applicants/{applicationId}
Detail with interview rounds and results.

### applicant-review.API03 — POST /api/v1/applications/{id}/shortlist-decision
_(The posting's hiring manager only.)_
Shortlist: `{ "decision": "SHORTLISTED" }`
Decline: `{ "decision": "NOT_SHORTLISTED", "reason": "string (1–500)" }`
Success 200: the updated application. The reason is returned only to the hiring manager and the employee's HR (`shortlistReason`).

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 400 | Decline without a reason | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 403 | Caller can see the application but is not the posting's hiring manager | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Not the caller's posting (non-disclosure), or application not visible | `{ "code": "POSTING_NOT_FOUND" / "APPLICATION_NOT_FOUND", "message": "…" }` |
| 409 | Application is not waiting for a shortlist decision (not released yet, already decided, or ended) | `{ "code": "NOT_AWAITING_SHORTLIST", "message": "…" }` |

## Acceptance Criteria
1. applicant-review.AC1 — Given released applicants, then they are listed highest match first.
2. applicant-review.AC2 — Given an applicant waiting for their own manager, then they are not listed and only counted.
3. applicant-review.AC3 — Given a rejected-by-manager applicant, then they are neither listed nor counted.
4. applicant-review.AC4 — Given a Bench applicant, then they are listed as soon as they apply.
5. applicant-review.AC5 — Given any caller other than the hiring manager, then 404 is returned.
6. applicant-review.AC6 — Given equal match, then the earlier application comes first.
7. applicant-review.AC7 — Given an applicant, then the manager's rejection comment is never shown.
8. applicant-review.AC8 — Given a released applicant, when the hiring manager shortlists them, then the status becomes SHORTLISTED and the employee and HR are told.
9. applicant-review.AC9 — Given a released applicant, when the hiring manager declines them with a reason, then the application ends as NOT_SHORTLISTED; the employee is told only that they were not shortlisted, and HR is told with the reason.
10. applicant-review.AC10 — Given a decline with no reason, then 400 is returned.
11. applicant-review.AC11 — Given anyone other than the posting's hiring manager (including the current manager and HR), then the decision is refused.
12. applicant-review.AC12 — Given an applicant still with their current manager, then the hiring manager cannot see it (404); given one already decided, then a second decision is refused with 409 `NOT_AWAITING_SHORTLIST`.
13. applicant-review.AC13 — Given a declined applicant, then they cannot apply to that posting again and it leaves their list.
14. applicant-review.AC14 — Given applicants who were shortlisted and then interviewed, selected or closed, then they still count as shortlisted, and the outcome counts add up to the shortlisted count.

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
| applicant-review.UT08 | AC8 | Shortlist a released applicant | SHORTLISTED; employee and HR notified |
| applicant-review.UT09 | AC9 | Decline with reason | NOT_SHORTLISTED; employee sees no reason; HR sees reason |
| applicant-review.UT10 | AC10 | Decline without reason | 400 |
| applicant-review.UT11 | AC11 | HR or current manager tries to decide | 403 or 404 |
| applicant-review.UT12 | AC12 | Decide on APPLIED, or twice | 404, then 409 NOT_AWAITING_SHORTLIST |
| applicant-review.UT13 | AC13 | Re-apply after decline | 409 PREVIOUSLY_REJECTED |
| applicant-review.UT14 | AC14 | 4 released: 1 declined, 3 shortlisted → 1 not selected, 1 selected (fills the post), 1 closed | shortlisted 3 = 0 + 1 + 1 + 1 |

## Explicitly Out of Scope
- Undoing a shortlist decision; exporting; comparing candidates side by side; reminders to the hiring manager.

## Non-Functional Constraints (from constitution.md)
- Paginated; default 20.
