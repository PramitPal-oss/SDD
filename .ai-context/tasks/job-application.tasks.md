# Tasks: Job Discovery and Application

## Derived From
.ai-context/plans/job-application.plan.md

## Sequence
- [ ] job-application.T01 — Tests for every UT (RED)
    — Acceptance: job-application.AC1–job-application.AC10
    — State: Not Started
- [ ] job-application.T02 — Match function
    — Acceptance: job-application.AC2, job-application.AC9
    — State: Not Started
- [ ] job-application.T03 — Opening list filters and ordering
    — Acceptance: job-application.AC1, job-application.AC4, job-application.AC10
    — State: Not Started
- [ ] job-application.T04 — Apply and eligibility
    — Acceptance: job-application.AC3, job-application.AC5, job-application.AC6, job-application.AC7
    — State: Not Started
- [ ] job-application.T05 — Withdraw
    — Acceptance: job-application.AC8
    — State: Not Started
- [ ] job-application.T06 — Openings pages
    — Acceptance: job-application.AC1, job-application.AC3
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
