# Project Status Board

_Last updated: 2026-12-06_

Format per the INT SDD blueprint §21. Lifecycle states are the blueprint's: Draft → In Peer Review (Gate 1) →
Changes Requested → Approved → Plan Drafted → Plan Reviewed → Tasks Generated → In Development → In QA →
Ready for Release → Released (vX.Y.Z). `Owner` is the author of the commits; no other contributor appears in the
history. Spec versions in the table are the **approved** version; a draft revision is named in *Notes*.

## Build state

Measured on 2026-12-06 from a clean `npm ci`:

| Check | Result |
|---|---|
| `npm run typecheck` (API and web) | Clean |
| `npm run test:api` | 377 tests passed, 33 suites |
| `npm run test:web` | 84 tests passed, 8 files |
| Gate 2 evidence | Not recorded for any spec |
| Releases cut | None |

## Active Specs

| Spec ID | Title | Status | Owner | Last Updated | Notes |
|---|---|---|---|---|---|
| `employee-data-import` | Employee Data Import | In QA (v1.4) | P. Pal | 2026-09-18 | T01–T16 implemented. Live-PostgreSQL Gate 2 execution is still environment-dependent |
| `portal-authentication` | Portal Authentication and Role-Based Access | In QA (v1.0) | P. Pal | 2026-09-18 | T01–T18 implemented; verified against live PostgreSQL 2026-09-17. Demo mechanism, gated by `PORTAL_SESSION_AUTH_ENABLED` (ADR-0001) |
| `employee-transfer-request` | Employee Transfer Request | In QA (v1.3) | P. Pal | 2026-09-20 | T01–T22. R2 task IDs T14/T15 renumbered T21/T22 on 2026-12-06 (they collided with the originals) |
| `transfer-approval-workflow` | Transfer Approval Workflow | In QA (v1.2) · **v1.3 Draft** | P. Pal | 2026-12-06 | T01–T32 implemented. **v1.3 / AC17 implemented ahead of Gate 1**; T33 open — UT28 (banner tone) not written |
| `transfer-downstream-orchestration` | Transfer Downstream Orchestration | In QA (v1.1) | P. Pal | 2026-09-16 | T01–T24. Payroll, IT and Facilities are simulated adapter boundaries — no production contract was supplied |
| `transfer-status-tracking` | Transfer Status Tracking | In QA (v1.2) | P. Pal | 2026-09-18 | T01–T26. R2 task IDs T16/T17 renumbered T25/T26 on 2026-12-06 |
| `transfer-completion-notification` | Transfer Completion Notification | In QA (v1.2) | P. Pal | 2026-09-18 | All tasks implemented |
| `employee-organisation-mapping` | Employee Organisation Mapping | In QA (v1.1) · **v1.2 Draft** | P. Pal | 2026-12-06 | T01–T17 implemented. **v1.2 / AC19 implemented ahead of Gate 1**; T18 open — UT40, UT41 not written |
| `employee-data-access-control` | Employee Data Access Control | In QA (v1.0) | P. Pal | 2026-09-18 | T01–T09 implemented |
| `demo-data-reset` | Demo Data Reset | **Draft (v1.0)** | P. Pal | 2026-12-06 | Retro-documented: built in `7c10b60` before any spec. **No tests; the reset has never been executed.** Needs a Gate 1 reviewer |

## Released

_None. No spec has reached Ready for Release._

## Needs a decision or an owner

- **Gate 1 for three drafts** — `demo-data-reset` v1.0, `transfer-approval-workflow` v1.3, `employee-organisation-mapping`
  v1.2. Each needs a named reviewer who is not the author (blueprint §12).
- **Spec OD-001 (`demo-data-reset`)** — should `--force` exist at all?
- **Sponsor and priority of BRD-001 to BRD-010** — not stated in the source requirement.
- **Gate 2** — no spec has recorded Gate 2 evidence, so none can move to Ready for Release.
- **Known defect, still open** (`prompt_history.md` 20.6) — a concurrent double submit that loses the race raises a raw
  `23505` and returns `500`, where `employee-transfer-request` API02 specifies `409`. No duplicate is created, so
  data integrity holds; the response code does not match the contract. Confirmed in the code on 2026-12-06: nothing
  in `transfer-request.service.ts` or the repository maps `23505`.
- **Constitution amendment** — the blueprint's constitution skeleton has a *Versioning Rules* section; this project's
  has none. Adding it is a constitution change and follows constitution §18, so it is proposed here, not made.

## Daily Execution Log

### 2026-12-06

- **All specs**: lifecycle state recorded; `Linked BRD` now carries its own `#BRD-NNN` anchor (BRD-001 to BRD-010, one per spec); stale "Draft v1.0" footers and
  warnings removed from three specs and their test-case files.
- **Folders**: `plan/` → `plans/`, `task/` → `tasks/`, `adr/` → `decisions/`, matching the blueprint and the
  constitution's own §12 and §15. Every reference outside `prompt_history.md` updated; the log keeps its historical paths.
- **API paths**: four specs still documented `/api/internal-transfer/requests/...`, superseded at Gate 1. Corrected to
  `/api/v1/internal-transfers/...`, which is what the code serves.
- **Text corruption**: commit `22a0e23` had lost leading characters of identifiers (`indEmployeeByPortalUserId`,
  `ccessBasis`, `pproval_route`, `ransfer-…`) and collapsed code fences in 12 plan, task and test-case files. Repaired.
- **Tasks**: checkbox boards added to six tasks files; two task-ID collisions renumbered; two stale status lines corrected
  (approval T01–T32, organisation mapping T01–T17).
- **Plans**: six plans gained the rate-limit decision the constitution (§5) requires in every plan, and a `Status`.
- **New**: `demo-data-reset` spec, plan, tasks and test cases; BRD R3 (BR-037, AS-019, register entry); this file.
- **Baseline**: typecheck clean; 377 API and 84 web tests green.

### 2026-09-20

- **`demo-data-reset`**: reset script built (`7c10b60`) with no spec. Not executed against a database.
- **`employee-transfer-request`**: blocking status set redefined by exclusion, so a new workflow status cannot slip past
  the one-active-request rule (`efbed0e`; spec decisions 18–19).
- **`transfer-approval-workflow`**: banner tone and the `pendingWith: null` case changed in `efbed0e`/`293c562` without a
  spec — now v1.3 Draft.
- **`employee-organisation-mapping`**: opened record scrolls into view and takes focus (`293c562`) without a spec — now
  v1.2 Draft.

### 2026-09-18

- **R2**: organisational mapping, role-dependent approval routes, organisation-level authority, relationship-based data
  access (ADR-0003). Eight specs revised or added; `employee-organisation-mapping` and `employee-data-access-control`
  approved the same day.

### 2026-09-17

- **`portal-authentication`**: approved and implemented; verified against live PostgreSQL.

### 2026-09-16

- **Transfer journey** (request, approval, orchestration, status, completion): Gate 1 decisions resolved; implemented and
  verified against live PostgreSQL.
