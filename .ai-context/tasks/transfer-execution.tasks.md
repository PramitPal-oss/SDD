# Tasks: Transfer on the Effective Date

## Derived From
.ai-context/plans/transfer-execution.plan.md

## Sequence
- [ ] transfer-execution.T01 — Tests for every UT (RED)
    — Acceptance: transfer-execution.AC1–transfer-execution.AC9
    — State: Not Started
- [ ] transfer-execution.T02 — Field updates and Bench case
    — Acceptance: transfer-execution.AC1, transfer-execution.AC9
    — State: Not Started
- [ ] transfer-execution.T03 — HR resolution and blocks
    — Acceptance: transfer-execution.AC3, transfer-execution.AC4, transfer-execution.AC5
    — State: Not Started
- [ ] transfer-execution.T04 — Idempotence and future dates
    — Acceptance: transfer-execution.AC2, transfer-execution.AC6
    — State: Not Started
- [ ] transfer-execution.T05 — Left-before-date
    — Acceptance: transfer-execution.AC8
    — State: Not Started
- [ ] transfer-execution.T06 — Notifications
    — Acceptance: transfer-execution.AC7
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
