# Spec: Demo Data Reset

## Spec ID

`demo-data-reset`

## Status

Draft v1.0 — **retro-documented**. The reset was built in commit `7c10b60` before any specification existed;
this file records what was built so that it can be reviewed. It needs a named peer reviewer who is not the
author before it can be *Approved* (blueprint §12).

**Lifecycle state (blueprint §21.1):** Draft. The implementation exists, but it has **no automated tests** and
the reset itself has never been executed against a database (see `test_cases/demo-data-reset.test_cases.md`).

## Linked BRD

`.ai-context/BRD.md#BRD-010` — Revision R3: BR-037; AS-015, AS-019.

## Intent

Let a presenter return the local demonstration database to an empty organisation — keeping the reference data
and one Super Administrator — without rebuilding the stack, so the employee import can be shown live and the
demonstration repeated. It is a local demonstration tool and not a product capability.

## Context

- Builds on: `.ai-context/specs/employee-data-import.spec.md` (the import the reset sets up)
- Related: `.ai-context/specs/portal-authentication.spec.md` (the Super Administrator signs back in)
- Related: `.ai-context/specs/employee-organisation-mapping.spec.md` (the demo organisation and the sample
  workbook that the reset deliberately does not mix)
- Architecture reference: `.ai-context/architecture.md`, §31
- Operating instructions: `employee-internal-transfer-starter/README.md`, "Resetting between runs"

---

# Interface Contract

The feature has **no network API surface**, so no API Contract section applies (blueprint §11.3). Its contract is
the command line.

| Command | Effect | Exit code |
|---|---|---|
| `npm run demo:reset -w apps/api` | Dry run. Prints the row counts that would be emptied and kept. Changes nothing. | `0` |
| `npm run demo:reset -w apps/api -- --yes` | Performs the reset, then prints the counts after. | `0` on success; `1` on failure |
| `… -- --force` | Permits the run against a host that is not recognised as local. Combine with `--yes` to reset it. | — |
| Any command, host not recognised as local, no `--force` | Refuses. Nothing is read or changed. | `1` |

The SQL (`scripts/reset-demo-data.sql`) may also be run directly with `psql`; that path has none of the
wrapper's safeguards.

**Emptied:** `employees`, `employee_roles`, `department_hr_assignments`, `employee_transfer_requests`,
`transfer_approval_actions`, `transfer_downstream_activities`, `transfer_notifications`, `portal_sessions`.

**Kept:** `departments`, `locations`, `job_positions`, `roles` (and `role_permissions`).

**Re-seeded:** the Super Administrator `E900`, portal user `local-super-admin`, with the `SUPER_ADMIN` role —
exactly as migration 009 creates it.

---

# Acceptance Criteria

## demo-data-reset.AC1 — Dry run is the default

**Given** the reset is run without `--yes`
**When** it completes
**Then** it shall report the row count of every table it would empty and every table it would keep
**And** it shall change nothing in the database.

## demo-data-reset.AC2 — A database that does not look local is refused

**Given** `DATABASE_URL` names a host other than `localhost`, `127.0.0.1`, `::1`, `postgres` or
`employee-transfer-postgres`, or is not a parseable URL
**When** the reset is run without `--force`
**Then** it shall refuse, explain why, and exit with code `1`
**And** it shall not connect to the database.

## demo-data-reset.AC3 — A confirmed reset empties the organisation

**Given** the reset is run with `--yes` against a recognised local database
**When** it completes
**Then** every table listed under *Emptied* shall hold zero rows, except the re-seeded Super Administrator's
`employees` and `employee_roles` rows
**And** it shall report the counts before and after.

## demo-data-reset.AC4 — Reference data and roles survive

**Given** a confirmed reset
**When** it completes
**Then** departments, locations, job positions, roles and role permissions shall be exactly as they were.

## demo-data-reset.AC5 — A Super Administrator remains

**Given** a confirmed reset
**When** it completes
**Then** exactly one employee `E900` shall exist with portal user `local-super-admin` and the `SUPER_ADMIN` role
**And** signing in as that user shall succeed, so the import can be performed.

## demo-data-reset.AC6 — Request numbering restarts

**Given** a confirmed reset
**When** the next transfer request is submitted
**Then** its reference shall be `TRF-000001`.

## demo-data-reset.AC7 — The reset is atomic

**Given** any statement of the reset fails
**When** the failure occurs
**Then** the database shall be exactly as it was before the reset
**And** the failure shall be reported, with exit code `1`.

## demo-data-reset.AC8 — A new table cannot be emptied silently

**Given** a table with a foreign key into a table the reset empties, which the reset does not name
**When** the reset is run
**Then** it shall fail rather than empty that table
**And** it shall not use `CASCADE`.

## demo-data-reset.AC9 — The sample workbook imports after a reset

**Given** a confirmed reset
**When** the Super Administrator imports the committed 500-record sample workbook
**Then** the import shall succeed without `HR_ASSIGNMENT_CONFLICT`
**Because** the demo organisation of migrations 007 and 012 is deliberately not restored.

---

# Unit Test Cases — Spec-Derived

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| `demo-data-reset.UT01` | AC1 | Run without `--yes` | Counts reported; no statement that writes is issued |
| `demo-data-reset.UT02` | AC2 | `DATABASE_URL` host is `db.example.com`, no `--force` | Exit `1`; no connection opened |
| `demo-data-reset.UT03` | AC2 | `DATABASE_URL` is a libpq key/value string | Treated as not local; refused |
| `demo-data-reset.UT04` | AC2 | Host is `localhost`, `postgres`, or `employee-transfer-postgres` | Not refused |
| `demo-data-reset.UT05` | AC3, AC4, AC5, AC6 | `--yes` against a seeded database | Emptied tables hold only the re-seeded administrator; reference tables unchanged; next request is `TRF-000001` |
| `demo-data-reset.UT06` | AC7 | The re-seed fails after the truncate | Database unchanged |
| `demo-data-reset.UT07` | AC8 | A table references an emptied table and is not named | The reset fails; the table keeps its rows |
| `demo-data-reset.UT08` | AC9 | Sample workbook imported after a reset | Succeeds; no `HR_ASSIGNMENT_CONFLICT` |

---

# Explicitly Out of Scope

- Use against any shared, staging or production database.
- Selective deletion, or restoring the demo organisation of migrations 007 and 012.
- Backup and restore, or a dry run that reports individual rows.
- Exposure through the API, the portal or any role. It is a command-line tool only.
- Resetting reference data or role permissions.

---

# Non-Functional Constraints (from constitution.md)

- §4 Test-first: **not met** for this feature. No test exists; recorded as a gap, not waived.
- §5 Secrets and PII: the connection string is read from the environment and never printed; output is table
  names and counts only. The re-seeded administrator is a fictional fixture.
- §5 Rate limit: not applicable — no endpoint.
- §9 No silent failure: a failure prints the error and exits `1`.

---

# Security Requirements

- The tool deletes every employee. The local-host check (AC2) is the guard against pointing it at a shared
  database; `--force` bypasses it and is a deliberate escape hatch whose existence is open decision OD-001.
- The check trusts the hostname in `DATABASE_URL`. A hostname that resolves to a remote database but is named
  `postgres` would pass; this is accepted for a demonstration tool and recorded here.

---

# Open Decisions

- **OD-001 — Should `--force` exist?** It makes a mistake against a shared database possible by design. Gate 1
  may remove it or require a second confirmation.
- **OD-002 — Should the guard compare more than the hostname?** For example, refusing any database holding more
  than a demonstration's worth of employees.

---

# Traceability

| Business requirement | Acceptance criteria | Tests |
|---|---|---|
| BR-037 Demo environment reset | AC1–AC9 | UT01–UT08 |
| AS-015 A Super Administrator exists before an import | AC5 | UT05 |
| AS-019 The demonstration database is local | AC2 | UT02–UT04 |
