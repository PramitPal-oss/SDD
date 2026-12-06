# Tasks: Who Sees What

## Derived From
.ai-context/plans/data-access-control.plan.md

## Sequence
- [ ] data-access-control.T01 — Tests for every UT (RED)
    — Acceptance: data-access-control.AC1–data-access-control.AC8
    — State: Not Started
- [ ] data-access-control.T02 — Capability derivation and /me
    — Acceptance: data-access-control.AC1, data-access-control.AC2, data-access-control.AC6, data-access-control.AC8
    — State: Not Started
- [ ] data-access-control.T03 — Visibility guard
    — Acceptance: data-access-control.AC3, data-access-control.AC4, data-access-control.AC5
    — State: Not Started
- [ ] data-access-control.T04 — Audit writer
    — Acceptance: data-access-control.AC7
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
