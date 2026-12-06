# Tasks: Skills Master List

## Derived From
.ai-context/plans/skills-master-list.plan.md

## Sequence
- [ ] skills-master-list.T01 — Tests for every UT (RED)
    — Acceptance: skills-master-list.AC1–skills-master-list.AC6
    — State: Not Started
- [ ] skills-master-list.T02 — Table and unique key
    — Acceptance: skills-master-list.AC1, skills-master-list.AC2
    — State: Not Started
- [ ] skills-master-list.T03 — Routes and role guard
    — Acceptance: skills-master-list.AC1, skills-master-list.AC4, skills-master-list.API01–skills-master-list.API03
    — State: Not Started
- [ ] skills-master-list.T04 — Retire and rename rules
    — Acceptance: skills-master-list.AC3, skills-master-list.AC5, skills-master-list.AC6
    — State: Not Started
- [ ] skills-master-list.T05 — Admin page
    — Acceptance: skills-master-list.AC1
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
