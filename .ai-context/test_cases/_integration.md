# Integration Test Cases: Internal Job Mobility Journey

## Precondition
Employees are loaded through the import. Each scenario signs in as the actor named, one at a time.

## Cross-feature cases

| ID | Scenario | Expected |
|---|---|---|
| integration.IT01 | Import, then Super Administrator adds a skill, manager posts a job | Posting OPEN with JOB-000001 |
| integration.IT02 | Employee lists openings and applies | Ranked by match; application waits for current manager |
| integration.IT03 | Current manager approves with a release date | Hiring manager now sees the applicant |
| integration.IT04 | HR schedules two rounds, both PASSED, then selects | Status SELECTED, effective date = later of release and selection dates |
| integration.IT05 | Effective date arrives, run process-due | Employee moved, new manager and HR set, all parties notified |
| integration.IT06 | Bench employee applies | Skips the current manager and goes straight to HR |
| integration.IT07 | Employee fails a round | Application rejected; posting hidden from them |
| integration.IT08 | Last opening filled | Posting CLOSED, other applications ended |
| integration.IT09 | Employee absent from the next import | Inactive; live applications ended |
| integration.IT10 | Head views the summary after IT05 | Counts show one transfer; no names |
| integration.IT11 | Reset, then import | Clean start, numbering from 1 |
