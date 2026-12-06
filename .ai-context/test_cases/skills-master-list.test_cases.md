# Test Cases: Skills Master List

## Derived From
- `.ai-context/specs/skills-master-list.spec.md`
- `.ai-context/plans/skills-master-list.plan.md`
- `.ai-context/tasks/skills-master-list.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| skills-master-list.UT01 | Unit | AC1 | Add skill | 201, listed | Automated |
| skills-master-list.UT02 | Unit | AC2 | Duplicate with different case | 409 | Automated |
| skills-master-list.UT03 | Unit | AC3 | Retire then list | Hidden by default | Automated |
| skills-master-list.UT04 | Unit | AC4 | HR adds skill | 403 | Automated |
| skills-master-list.UT05 | Unit | AC5 | Rename | Same id, new name | Automated |
| skills-master-list.UT06 | Unit | AC6 | Retire a skill used on a posting | Posting unchanged | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
