# Spec: Oversight Summary for the Heads

## Spec ID
oversight-summary

## Status
Draft v1.0

## Linked BRD
.ai-context/BRD.md#BRD-014

## Intent
Give the CEO, CTO, Head of HR and Operations Head a simple view of internal mobility, with totals only.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Totals by department. No individual names or applications.
- Roles allowed: CEO, CTO, HEAD_HR, HEAD_OPS, SUPER_ADMIN.

## API Contract

### oversight-summary.API01 — GET /api/v1/oversight/summary?from=2027-01-01&to=2027-03-31
Success 200:
```json
{ "period":{"from":"...","to":"..."},
  "totals":{ "openPostings":8, "applications":41, "inInterview":6, "selected":5, "transferred":4, "rejected":12, "benchCount":9 },
  "byDepartment":[{ "department":"Data Labs", "postings":3, "applications":14, "transfersIn":2, "transfersOut":1 }] }
```

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Bad date, or `from` after `to` | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Role not allowed | `{ "code": "FORBIDDEN", "message": "…" }` |

## Acceptance Criteria
1. oversight-summary.AC1 — Given a head, then totals are returned for the period.
2. oversight-summary.AC2 — Given no dates, then the last 90 days are used.
3. oversight-summary.AC3 — Given any response, then no employee name or application ID appears.
4. oversight-summary.AC4 — Given a manager or HR, then 403 is returned.
5. oversight-summary.AC5 — Given a period with no activity, then zeros are returned.
6. oversight-summary.AC6 — Given a transfer, then it counts as in for the new department and out for the old one.
7. oversight-summary.AC7 — Given the Bench, then it is counted in `benchCount`.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| oversight-summary.UT01 | AC1 | Sample data | Correct totals |
| oversight-summary.UT02 | AC2 | No dates | 90 days |
| oversight-summary.UT03 | AC3 | Response scan | No names or IDs |
| oversight-summary.UT04 | AC4 | HR caller | 403 |
| oversight-summary.UT05 | AC5 | Empty period | Zeros |
| oversight-summary.UT06 | AC6 | One transfer | In and out |
| oversight-summary.UT07 | AC7 | Bench employees | Counted |

## Explicitly Out of Scope
- Individual drill-down, exports, charts, trends.

## Non-Functional Constraints (from constitution.md)
- Responds within 1 second for 500 employees.
