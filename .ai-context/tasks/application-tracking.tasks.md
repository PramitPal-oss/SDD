# Tasks: Progress and Status Tracking

## Derived From
.ai-context/plans/application-tracking.plan.md

## Sequence
- [ ] application-tracking.T01 — Tests for every UT (RED)
    — Acceptance: application-tracking.AC1–application-tracking.AC8
    — State: Not Started
- [ ] application-tracking.T02 — Composer
    — Acceptance: application-tracking.AC4, application-tracking.AC5, application-tracking.AC6, application-tracking.AC7
    — State: Not Started
- [ ] application-tracking.T03 — Views and filters
    — Acceptance: application-tracking.AC1, application-tracking.AC2, application-tracking.AC3
    — State: Not Started
- [ ] application-tracking.T04 — Visibility
    — Acceptance: application-tracking.AC8
    — State: Not Started
- [ ] application-tracking.T05 — Progress page
    — Acceptance: application-tracking.AC4
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
