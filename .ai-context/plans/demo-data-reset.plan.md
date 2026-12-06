# Plan: Demo Data Reset

## Plan ID

`demo-data-reset`

## Status

Implemented, retro-documented — T01–T03 complete; T04 (automated tests) not started. The plan is a *Draft*
until `specs/demo-data-reset.spec.md` passes Gate 1.

## Derived From

`.ai-context/specs/demo-data-reset.spec.md`

## Related Context

- `.ai-context/BRD.md` (R3: BR-037; AS-015, AS-019)
- `.ai-context/constitution.md` §4 (test-first), §5 (secrets), §9 (no silent failure)
- `.ai-context/architecture.md` §31
- `employee-internal-transfer-starter/apps/api/migrations/009_local_demo_super_admin.sql` (the fixture the reset re-seeds)

---

## Architecture Approach

A two-part command-line tool inside the existing API workspace. No new service, datastore or dependency.

| Part | File | Responsibility |
|---|---|---|
| SQL | `apps/api/scripts/reset-demo-data.sql` | The reset itself, in one `BEGIN … COMMIT`: one `TRUNCATE` naming every table, a sequence restart, and the Super Administrator re-seed. Runnable alone with `psql`. |
| Wrapper | `apps/api/scripts/reset-demo-data.ts` | What a destructive command run in front of an audience needs: the local-host guard, the dry run, row counts before and after, a non-zero exit on failure. |
| Entry point | `npm run demo:reset -w apps/api` | Declared in `apps/api/package.json`; documented in the README. |

The wrapper reads `DATABASE_URL` through the API's existing `env` module and sends the whole SQL file as one
`pool.query`, so the file's own `BEGIN`/`COMMIT` is the transaction boundary.

## Data Model

**No schema change.** The reset names these tables and touches nothing else:

- emptied — `transfer_notifications`, `transfer_downstream_activities`, `transfer_approval_actions`,
  `employee_transfer_requests`, `department_hr_assignments`, `portal_sessions`, `employee_roles`, `employees`;
- sequence — `transfer_request_number_seq`, restarted at `1`, because `TRUNCATE` does not reset a standalone
  sequence;
- re-seeded — `employees` row `E900` and its `employee_roles` row, copied from migration 009.

## Key Decisions

1. **`TRUNCATE` names every table and does not use `CASCADE`** (AC8). A future table with a foreign key into the
   set makes the statement fail loudly, instead of being emptied by a script written before it existed.
2. **The Super Administrator is re-seeded** (AC5). `E900` is an ordinary `employees` row, so truncating the table
   would otherwise leave nobody able to perform the import the reset exists to set up.
3. **The demo organisation of migrations 007 and 012 is not restored** (AC9). It and the sample workbook describe
   two organisations that each claim an HR for the same departments; loading both fails the import with
   `HR_ASSIGNMENT_CONFLICT`.
4. **The sequence is restarted explicitly** (AC6).
5. **Local-host guard** (AC2) — an allow-list of hostnames. A key/value connection string cannot be parsed to a
   hostname and is treated as remote.

None of these is significant enough to need an ADR: each is cheap to reverse and confined to a script.

## Constitution Check

- [x] No new datastore, service or dependency.
- [ ] Testing discipline (§4) — **not met.** No test was written first, and none exists. Task T04 closes this.
- [x] Secrets (§5) — the connection string comes from the environment and is never printed; output is names and counts.
- [x] No silent failure (§9) — an error prints and exits `1`; a failed run leaves the database unchanged (AC7).

## Rate-Limit Decision

Not applicable. This is a command-line tool, not an endpoint.

## Explicitly Deferred

- **Automated tests** — the SQL needs a real PostgreSQL; the guard and the dry run can be unit-tested with a fake
  pool. Deferred to T04, with the reason that the script was written to prepare a demonstration.
- **A stronger guard than the hostname** (spec OD-002) — deferred until Gate 1 decides.
- **Removing `--force`** (spec OD-001) — deferred until Gate 1 decides.

## Sequencing

1. The SQL reset (T01).
2. The wrapper — guard, dry run, counts (T02).
3. The npm script and the README section (T03).
4. Tests: guard and dry run as unit tests with a fake pool; the reset itself against a throwaway database (T04).
