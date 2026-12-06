# Tasks: Job Posting

## Derived From
.ai-context/plans/job-posting.plan.md

## Sequence
- [ ] job-posting.T01 — Tests for every UT (RED)
    — Acceptance: job-posting.AC1–job-posting.AC10
    — State: Not Started
- [ ] job-posting.T02 — Tables and sequence
    — Acceptance: job-posting.AC1
    — State: Not Started
- [ ] job-posting.T03 — Draft create, edit, delete and validation
    — Acceptance: job-posting.AC1, job-posting.AC8, job-posting.AC9, job-posting.AC10
    — State: Not Started
- [ ] job-posting.T04 — Publish, edit lock, withdraw
    — Acceptance: job-posting.AC2, job-posting.AC3, job-posting.AC4
    — State: Not Started
- [ ] job-posting.T05 — Closing and positions filled
    — Acceptance: job-posting.AC5, job-posting.AC6
    — State: Not Started
- [ ] job-posting.T06 — Reassignment flag and HR reassign
    — Acceptance: job-posting.AC7
    — State: Not Started
- [ ] job-posting.T07 — Post-a-job form and list
    — Acceptance: job-posting.AC1, job-posting.AC2
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
