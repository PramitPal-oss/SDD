# Tasks: Interview Scheduling and Selection

## Derived From
.ai-context/plans/interview-scheduling.plan.md

## Sequence
- [ ] interview-scheduling.T01 — Tests for every UT (RED)
    — Acceptance: interview-scheduling.AC1–interview-scheduling.AC11
    — State: Not Started
- [ ] interview-scheduling.T02 — Rounds: add, move, cancel
    — Acceptance: interview-scheduling.AC1, interview-scheduling.AC2, interview-scheduling.AC11
    — State: Not Started
- [ ] interview-scheduling.T03 — Results and rejection
    — Acceptance: interview-scheduling.AC3, interview-scheduling.AC4, interview-scheduling.AC6, interview-scheduling.AC7
    — State: Not Started
- [ ] interview-scheduling.T04 — Selection and effective date
    — Acceptance: interview-scheduling.AC5, interview-scheduling.AC10
    — State: Not Started
- [ ] interview-scheduling.T05 — Concurrency
    — Acceptance: interview-scheduling.AC9
    — State: Not Started
- [ ] interview-scheduling.T06 — Overlap warning
    — Acceptance: interview-scheduling.AC8
    — State: Not Started
- [ ] interview-scheduling.T07 — HR interviews page
    — Acceptance: interview-scheduling.AC1, interview-scheduling.AC5
    — State: Not Started

## Task rules
- One task at a time, referenced by ID. Task states: Not Started, In Progress, In Review, Merged.
- The first task writes every test in the spec's Unit Test table and sees it fail (RED). Later tasks make them pass.
- A task is done only when its mapped tests pass.
