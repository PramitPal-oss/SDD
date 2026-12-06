# Test Cases: Portal Sign-In and Role-Based Access

## Derived From
- `.ai-context/specs/portal-authentication.spec.md`
- `.ai-context/plans/portal-authentication.plan.md`
- `.ai-context/tasks/portal-authentication.tasks.md`

## Source Status
Tests are written and pass (backend: `apps/api/src/*.test.ts`, run with `npm test -w apps/api`). Cases are covered by those tests; they are not yet mapped one-to-one to the IDs below.

## Spec-derived cases

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| portal-authentication.UT01 | Unit | AC1 | Valid account | 201, cookie set | Automated |
| portal-authentication.UT02 | Unit | AC2 | No cookie | 401 | Automated |
| portal-authentication.UT03 | Unit | AC3 | Inactive account | 403 | Automated |
| portal-authentication.UT04 | Unit | AC4 | After DELETE | GET session is 401 | Automated |
| portal-authentication.UT05 | Unit | AC5 | Serving notice | 201 | Automated |
| portal-authentication.UT06 | Unit | AC6 | Setting off | 503 | Automated |

## Negative and edge cases beyond the spec table
- Request without a session returns 401 where the endpoint needs one.
- A caller with the wrong role receives 403, or 404 where the record must not be revealed.
- Malformed input returns 400 with the field-level `errors` list.
