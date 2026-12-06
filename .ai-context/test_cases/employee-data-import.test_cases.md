# Test Cases: Employee Data Import

## Derived From
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`
- `.ai-context/tasks/employee-data-import.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| employee-data-import.UT01 | Unit | AC1 | Valid file | Counts returned, rows saved | Automated |
| employee-data-import.UT02 | Unit | AC2 | One bad row among many | 422, nothing saved | Automated |
| employee-data-import.UT03 | Unit | AC3 | Blank manager | Employee on Bench | Automated |
| employee-data-import.UT04 | Unit | AC4 | Unknown skill | UNKNOWN_SKILL | Automated |
| employee-data-import.UT05 | Unit | AC5 | Employee missing from file | Marked inactive, applications ended | Automated |
| employee-data-import.UT06 | Unit | AC6 | Same file twice | Same row count | Automated |
| employee-data-import.UT07 | Integration | AC7 | Import | Super Administrator preserved | Automated |
| employee-data-import.UT08 | Unit | AC8 | HR caller | 403 | Automated |
| employee-data-import.UT09 | Unit | AC9 | Unknown manager code | Row error | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
