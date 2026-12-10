# Tasks: Applicant Review by the Hiring Manager

## Derived From
.ai-context/plans/applicant-review.plan.md

## Sequence
- [x] applicant-review.T01 — Tests for every UT (RED)
    — Acceptance: applicant-review.AC1–applicant-review.AC7
    — State: In Review
- [x] applicant-review.T02 — Query and ordering
    — Acceptance: applicant-review.AC1, applicant-review.AC2, applicant-review.AC3, applicant-review.AC4, applicant-review.AC6
    — State: In Review
- [x] applicant-review.T03 — Access rule and 404
    — Acceptance: applicant-review.AC5
    — State: In Review
- [x] applicant-review.T04 — Detail without comment
    — Acceptance: applicant-review.AC7
    — State: In Review
- [x] applicant-review.T05 — Applicants tab
    — Acceptance: applicant-review.AC1
    — State: In Review
- [x] applicant-review.T06 — Shortlist decision: tests (RED), migration 003, route, notifications
    — Acceptance: applicant-review.AC8–applicant-review.AC13, applicant-review.API03
    — State: In Review
- [x] applicant-review.T07 — Shortlist and decline buttons on the Applicants page
    — Acceptance: applicant-review.AC8, applicant-review.AC9
    — State: In Review

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
