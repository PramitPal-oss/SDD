# Tasks: Oversight Summary for the Heads

## Derived From
.ai-context/plans/oversight-summary.plan.md

## Sequence
- [ ] oversight-summary.T01 — Tests for every UT (RED)
    — Acceptance: oversight-summary.AC1–oversight-summary.AC7
    — State: Not Started
- [ ] oversight-summary.T02 — Aggregation query
    — Acceptance: oversight-summary.AC1, oversight-summary.AC5, oversight-summary.AC6, oversight-summary.AC7
    — State: Not Started
- [ ] oversight-summary.T03 — Period default and validation
    — Acceptance: oversight-summary.AC2
    — State: Not Started
- [ ] oversight-summary.T04 — Role guard and no-personal-data check
    — Acceptance: oversight-summary.AC3, oversight-summary.AC4
    — State: Not Started
- [ ] oversight-summary.T05 — Summary page
    — Acceptance: oversight-summary.AC1
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
