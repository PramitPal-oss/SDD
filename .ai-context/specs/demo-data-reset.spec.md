# Spec: Demo Environment Reset

## Spec ID
demo-data-reset

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-013

## Intent
Return the local demo to a clean state so the import can be shown from the start.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- A command-line tool, not an API. Run as `npm run demo:reset`.
- Dry run by default: it prints what it would remove. `--yes` is needed to act.
- It refuses to run against a database that is not local, unless `--force` is given.

## Interface

| Option | Meaning |
|---|---|
| (none) | Dry run: counts per table, nothing changed |
| `--yes` | Perform the reset |
| `--force` | Allow a non-local database |

**Emptied:** employees and everything derived (postings, applications, rounds, notifications, audit, sessions).
**Kept:** departments, locations, roles, the skills master list.
**Re-created:** the Super Administrator account. ID numbering restarts at 1.

**Exit codes:** 0 done or dry run; 1 refused (not local, or no `--yes` when expected); 2 failure (nothing changed).

## Acceptance Criteria
1. demo-data-reset.AC1 — Given no options, then counts are printed and nothing is changed.
2. demo-data-reset.AC2 — Given `--yes` on a local database, then the listed data is removed.
3. demo-data-reset.AC3 — Given reference data and the skills list, then they are kept.
4. demo-data-reset.AC4 — Given a reset, then the Super Administrator can still sign in.
5. demo-data-reset.AC5 — Given a non-local database host, then the reset is refused unless `--force`.
6. demo-data-reset.AC6 — Given a failure part-way, then all changes are rolled back.
7. demo-data-reset.AC7 — Given a reset, then the next posting is `JOB-000001` and the next application `APP-000001`.
8. demo-data-reset.AC8 — Given a reset, then the import can be run immediately.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| demo-data-reset.UT01 | AC1 | Dry run | No change |
| demo-data-reset.UT02 | AC2 | `--yes` | Tables empty |
| demo-data-reset.UT03 | AC3 | After reset | Skills still present |
| demo-data-reset.UT04 | AC4 | After reset | Super Admin exists |
| demo-data-reset.UT05 | AC5 | Remote host | Exit 1 |
| demo-data-reset.UT06 | AC6 | Forced failure | Rollback |
| demo-data-reset.UT07 | AC7 | New records | Numbering restarted |
| demo-data-reset.UT08 | AC8 | Import after reset | Succeeds |

## Explicitly Out of Scope
- Selective reset, backups, running on shared or production databases.

## Non-Functional Constraints (from constitution.md)
- Runs in a single transaction.
