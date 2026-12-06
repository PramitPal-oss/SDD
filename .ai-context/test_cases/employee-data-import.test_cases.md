# Test Cases: Employee Data Import

## Derived From
- `.ai-context/specs/employee-data-import.spec.md`
- `.ai-context/plans/employee-data-import.plan.md`
- `.ai-context/tasks/employee-data-import.tasks.md`

## Source Status
Spec is Draft v1.0. No test is written yet; nothing below is marked as passing.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| employee-data-import.UT01 | Unit | AC1 | Valid file | Counts returned, rows saved | Not written |
| employee-data-import.UT02 | Unit | AC2 | One bad row among many | 422, nothing saved | Not written |
| employee-data-import.UT03 | Unit | AC3 | Blank manager | Employee on Bench | Not written |
| employee-data-import.UT04 | Unit | AC4 | Unknown skill | UNKNOWN_SKILL | Not written |
| employee-data-import.UT05 | Unit | AC5 | Employee missing from file | Marked inactive, applications ended | Not written |
| employee-data-import.UT06 | Unit | AC6 | Same file twice | Same row count | Not written |
| employee-data-import.UT07 | Integration | AC7 | Import | Super Administrator preserved | Not written |
| employee-data-import.UT08 | Unit | AC8 | HR caller | 403 | Not written |
| employee-data-import.UT09 | Unit | AC9 | Unknown manager code | Row error | Not written |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
