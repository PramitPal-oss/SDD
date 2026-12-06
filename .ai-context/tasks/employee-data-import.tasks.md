# Tasks: Employee Data Import

## Derived From
.ai-context/plans/employee-data-import.plan.md

## Sequence
- [ ] employee-data-import.T01 — Tests for every UT (RED)
    — Acceptance: employee-data-import.AC1–employee-data-import.AC9
    — State: Not Started
- [ ] employee-data-import.T02 — Parser and template
    — Acceptance: employee-data-import.AC1
    — State: Not Started
- [ ] employee-data-import.T03 — Validator: rows, skills, manager and HR rules
    — Acceptance: employee-data-import.AC2, employee-data-import.AC4, employee-data-import.AC9
    — State: Not Started
- [ ] employee-data-import.T04 — Service: upsert, Bench, inactive handling, idempotence
    — Acceptance: employee-data-import.AC1, employee-data-import.AC3, employee-data-import.AC5, employee-data-import.AC6, employee-data-import.AC7
    — State: Not Started
- [ ] employee-data-import.T05 — Route and role guard
    — Acceptance: employee-data-import.AC8, employee-data-import.API01–employee-data-import.API02
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
