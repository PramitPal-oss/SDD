# Tasks: Demo Data Reset

## Task Set ID

`demo-data-reset`

## Status

T01–T03 implemented (commit `7c10b60`) and **retro-documented**; T04 not started. No RED run was captured for
T01–T03, so this feature does not meet the constitution's test-first rule (§4).

## Derived From

- `.ai-context/specs/demo-data-reset.spec.md`
- `.ai-context/plans/demo-data-reset.plan.md`

## Task Board

Task state is tracked here, in the file (blueprint §21.1). `[x]` means implemented; for this feature that is **not**
the same as *Done*, because no mapped test exists yet.

- [x] **demo-data-reset.T01 — The reset SQL** — Acceptance: demo-data-reset.AC3, demo-data-reset.AC4, demo-data-reset.AC5, demo-data-reset.AC6, demo-data-reset.AC7, demo-data-reset.AC8 — *no test*
- [x] **demo-data-reset.T02 — The wrapper: local-host guard, dry run, counts** — Acceptance: demo-data-reset.AC1, demo-data-reset.AC2 — *no test*
- [x] **demo-data-reset.T03 — The npm script and the README section** — Acceptance: demo-data-reset.AC1
- [ ] **demo-data-reset.T04 — Tests** — Acceptance: demo-data-reset.AC1–AC9 — *not started*

---

## Task Execution Rules

- One task at a time; tests first, confirmed RED, then GREEN (constitution §4).
- The wrapper must stay free of any dependency the API does not already have.
- Never loosen the local-host guard to make a test pass; inject the host instead.

---

## demo-data-reset.T01 — The reset SQL

**Scope:** `apps/api/scripts/reset-demo-data.sql` — one transaction; one `TRUNCATE` naming all eight tables; the
sequence restart; the `E900` re-seed with `ON CONFLICT DO NOTHING`.

- **Acceptance Mapping** — AC3, AC4, AC5, AC6, AC7, AC8
- **Spec Test Mapping** — UT05, UT06, UT07
- **Done when** UT05–UT07 are GREEN against a throwaway PostgreSQL. **They do not exist.**

## demo-data-reset.T02 — The wrapper

**Scope:** `apps/api/scripts/reset-demo-data.ts` — refuse a non-local host without `--force`; dry run unless `--yes`;
counts before and after; exit `1` on failure.

- **Acceptance Mapping** — AC1, AC2
- **Spec Test Mapping** — UT01, UT02, UT03, UT04
- **Done when** UT01–UT04 are GREEN with a fake pool. **They do not exist.** Extract the guard into a pure function
  (`hostOf`, the allow-list) so it can be imported without running `main()`.

## demo-data-reset.T03 — The npm script and the README

**Scope:** the `demo:reset` entry in `apps/api/package.json`; "Resetting between runs" in the README.

- **Acceptance Mapping** — AC1
- **Done when** the README instructions work as written. Checked by reading the script's help path only.

## demo-data-reset.T04 — Tests

**Scope:** UT01–UT08 as in the spec. The guard and dry run with a fake pool; the reset and its atomicity against a
throwaway PostgreSQL, including a table with a foreign key into the emptied set (UT07).

- **Acceptance Mapping** — AC1–AC9
- **Spec Test Mapping** — UT01–UT08
- **Done when** all eight are GREEN, and AC9 (UT08) has been run once with the committed sample workbook.
- **Depends on:** T01, T02. **Not started.**

---

# Traceability

| Task | Acceptance criteria | Tests |
|---|---|---|
| T01 | AC3–AC8 | UT05–UT07 |
| T02 | AC1, AC2 | UT01–UT04 |
| T03 | AC1 | — |
| T04 | AC1–AC9 | UT01–UT08 |
