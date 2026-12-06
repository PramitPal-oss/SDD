# Tasks: Notifications

## Derived From
.ai-context/plans/notifications.plan.md

## Sequence
- [ ] notifications.T01 — Tests for every UT (RED)
    — Acceptance: notifications.AC1–notifications.AC8
    — State: Not Started
- [ ] notifications.T02 — Event catalogue
    — Acceptance: notifications.AC1, notifications.AC5, notifications.AC7
    — State: Not Started
- [ ] notifications.T03 — Mailer and failure record
    — Acceptance: notifications.AC2, notifications.AC3
    — State: Not Started
- [ ] notifications.T04 — Read, count, ownership
    — Acceptance: notifications.AC4, notifications.AC6
    — State: Not Started
- [ ] notifications.T05 — HR failures list
    — Acceptance: notifications.AC8
    — State: Not Started
- [ ] notifications.T06 — Bell icon
    — Acceptance: notifications.AC4
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
