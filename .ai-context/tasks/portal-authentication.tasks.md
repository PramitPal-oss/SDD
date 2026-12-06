# Tasks: Portal Sign-In and Role-Based Access

## Derived From
.ai-context/plans/portal-authentication.plan.md

## Sequence
- [ ] portal-authentication.T01 — Tests for every UT (RED)
    — Acceptance: portal-authentication.AC1–portal-authentication.AC6
    — State: Not Started
- [ ] portal-authentication.T02 — Session create, read, delete
    — Acceptance: portal-authentication.AC1, portal-authentication.AC4
    — State: Not Started
- [ ] portal-authentication.T03 — Active-status checks
    — Acceptance: portal-authentication.AC3, portal-authentication.AC5
    — State: Not Started
- [ ] portal-authentication.T04 — Setting gate and 401 guard
    — Acceptance: portal-authentication.AC2, portal-authentication.AC6
    — State: Not Started
- [ ] portal-authentication.T05 — Sign-in page
    — Acceptance: portal-authentication.AC1
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
