# Plan: Demo Environment Reset

## Derived From
.ai-context/specs/demo-data-reset.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| SQL | `apps/api/scripts/reset-demo-data.sql` | One transaction: truncate, restart sequences, re-seed Super Administrator |
| Wrapper | `reset-demo-data.ts` | Dry run, `--yes`, `--force`, local-host guard |
| Script | ``npm run demo:reset`` | Already present |

Decisions:
- The existing tool is kept; only its table list and sequences change.
- TRUNCATE names every table with no CASCADE, so a forgotten table fails loudly.

## Data Model
- No schema change; the reset script lists every journey table and keeps reference data, the skills list and one Super Administrator.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Selective reset, backups, running on shared or production databases.

## Sequencing
1. Tests for every UT (RED)
2. Update table and sequence list
3. Guard and dry run
4. Rollback and Super Administrator
5. Import after reset
