# Spec: Oversight Summary for the Heads

## Spec ID
oversight-summary

## Status
In Review v1.0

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
  "postings":{ "totals":{ "published":10, "open":8, "closed":1, "withdrawn":1 },
               "byDepartment":[{ "department":"Data Labs", "published":3, "open":2, "closed":1, "withdrawn":0 }] },
  "applications":{ "total":41, "byStatus":{ "APPLIED":6, "TRANSFERRED":4 },
                   "reached":{ "applied":41, "released":30, "shortlisted":18, "interviewed":15, "selected":6, "transferred":4 } },
  "managerDecisions":{ "decided":20, "averageDaysToDecide":2.5, "waitedMoreThanFiveDays":3, "stillWaitingMoreThanFiveDays":1 },
  "timeToFill":{ "filledPostings":4, "averageDaysToFill":12.0 },
  "movement":[{ "department":"Data Labs", "movedIn":2, "movedOut":1, "net":1 }],
  "benchCount":7,
  "rejections":{ "byManager":5, "notShortlisted":3, "afterInterview":2 } }
```
What each figure covers:
- **In the period:** postings published, closed and withdrawn; applications made (`applications`); manager decisions; filled postings; movement; rejections (by the date the application ended).
- **Right now:** open postings, `stillWaitingMoreThanFiveDays`, `benchCount`.
- `applications.byStatus` is where the period's applications are now. `applications.reached` is how far they got: each step counts everyone who reached it, even if they later moved on or stopped, so shortlisted people who were then selected still count as shortlisted.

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
7. oversight-summary.AC7 — Given the Bench, then active employees with no manager are counted in `benchCount`.
8. oversight-summary.AC8 — Given bad dates, then 400 is returned.
9. oversight-summary.AC9 — Given an application that went all the way to transfer, then it counts at every step of `reached`.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| oversight-summary.UT01 | AC1, AC9 | One transfer, one manager reject | Correct totals; reached: 2 applied, 1 at every later step |
| oversight-summary.UT02 | AC2 | No dates | 90 days |
| oversight-summary.UT03 | AC3 | Response scan | No names or IDs |
| oversight-summary.UT04 | AC4 | HR caller | 403 |
| oversight-summary.UT05 | AC5 | Empty period | Zeros |
| oversight-summary.UT06 | AC6 | One transfer | In and out |
| oversight-summary.UT07 | AC7 | One more Bench employee | benchCount + 1 |
| oversight-summary.UT08 | AC8 | `from` after `to`, or not a date | 400 |

## Explicitly Out of Scope
- Individual drill-down, exports, charts, trends.

## Non-Functional Constraints (from constitution.md)
- Responds within 1 second for 500 employees.
