# Tasks: Demo Environment Reset

## Derived From
.ai-context/plans/demo-data-reset.plan.md

## Sequence
- [ ] demo-data-reset.T01 — Tests for every UT (RED)
    — Acceptance: demo-data-reset.AC1–demo-data-reset.AC8
    — State: Not Started
- [ ] demo-data-reset.T02 — Update table and sequence list
    — Acceptance: demo-data-reset.AC2, demo-data-reset.AC3, demo-data-reset.AC7
    — State: Not Started
- [ ] demo-data-reset.T03 — Guard and dry run
    — Acceptance: demo-data-reset.AC1, demo-data-reset.AC5
    — State: Not Started
- [ ] demo-data-reset.T04 — Rollback and Super Administrator
    — Acceptance: demo-data-reset.AC4, demo-data-reset.AC6
    — State: Not Started
- [ ] demo-data-reset.T05 — Import after reset
    — Acceptance: demo-data-reset.AC8
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
