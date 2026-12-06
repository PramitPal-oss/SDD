# Tasks: Current Manager Decision and Reminder

## Derived From
.ai-context/plans/manager-release-decision.plan.md

## Sequence
- [ ] manager-release-decision.T01 — Tests for every UT (RED)
    — Acceptance: manager-release-decision.AC1–manager-release-decision.AC9
    — State: Not Started
- [ ] manager-release-decision.T02 — Queue and decision rules
    — Acceptance: manager-release-decision.AC1, manager-release-decision.AC2, manager-release-decision.AC3, manager-release-decision.AC8, manager-release-decision.AC9
    — State: Not Started
- [ ] manager-release-decision.T03 — Release date earlier
    — Acceptance: manager-release-decision.AC4, manager-release-decision.AC5
    — State: Not Started
- [ ] manager-release-decision.T04 — Reminder with 5-day rule
    — Acceptance: manager-release-decision.AC6, manager-release-decision.AC7
    — State: Not Started
- [ ] manager-release-decision.T05 — Decisions page and bell button
    — Acceptance: manager-release-decision.AC1, manager-release-decision.AC6
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
