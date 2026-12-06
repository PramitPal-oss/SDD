# Test Cases: Demo Data Reset

## Test Case Set ID

`demo-data-reset`

## Derived From

- `.ai-context/specs/demo-data-reset.spec.md`
- `.ai-context/plans/demo-data-reset.plan.md`
- `.ai-context/tasks/demo-data-reset.tasks.md`

## Source Status

The source specification is **Draft v1.0, retro-documented**. **No automated test exists for this feature.**
The only verification on record is `prompt_history.md` entry 20.7: the script's assumptions were checked with
read-only queries against the live database — all twelve tables present, the re-seed's reference rows present, and
a `pg_constraint` query confirming every table with a foreign key into the emptied set is named. **The reset itself
has never been executed.** Nothing below is marked as passing.

## Spec-derived cases (UT01–UT08)

| ID | Layer | Maps to AC | Scenario | Expected | State |
|---|---|---|---|---|---|
| demo-data-reset.UT01 | Unit | AC1 | Run without `--yes` | Counts reported; no writing statement issued | Not written |
| demo-data-reset.UT02 | Unit | AC2 | Host is `db.example.com`, no `--force` | Exit `1`; no connection opened | Not written |
| demo-data-reset.UT03 | Unit | AC2 | Connection string is libpq key/value | Treated as not local; refused | Not written |
| demo-data-reset.UT04 | Unit | AC2 | Host is `localhost`, `postgres` or `employee-transfer-postgres` | Not refused | Not written |
| demo-data-reset.UT05 | Integration | AC3, AC4, AC5, AC6 | `--yes` on a seeded database | Emptied tables hold only the administrator; reference data unchanged; next request is `TRF-000001` | Not written |
| demo-data-reset.UT06 | Integration | AC7 | The re-seed fails after the truncate | Database unchanged | Not written |
| demo-data-reset.UT07 | Integration | AC8 | A table references an emptied table and is not named | The reset fails; that table keeps its rows | Not written |
| demo-data-reset.UT08 | Integration | AC9 | Sample workbook imported after a reset | Succeeds; no `HR_ASSIGNMENT_CONFLICT` | Not written |

## Negative and edge cases beyond the spec table

- `--force` without `--yes` on a remote host: still a dry run; nothing changes.
- `--yes` twice in a row: the second run is a no-op on counts and re-seeds the administrator idempotently
  (`ON CONFLICT DO NOTHING`).
- `DATABASE_URL` unset: the API's `env` module rejects it before the script connects.
- The reset while a user is signed in: their session is deleted, so their next request is `401`.
- Concurrent transfer submission during the reset: `TRUNCATE` waits for, or blocks on, the row locks; it must not
  deadlock silently. Observe, do not assume.

## Manual check until the tests exist

Against a throwaway local database only: run the dry run and confirm the counts; run with `--yes`; confirm the
eight tables are empty but for `E900`; sign in as `local-super-admin`; import the sample workbook; submit a
transfer and confirm `TRF-000001`.

## Regression coverage that must stay green

- Migration 009 and the reset seed the same administrator; changing one without the other makes them diverge.
- The import's own suites are unchanged.
