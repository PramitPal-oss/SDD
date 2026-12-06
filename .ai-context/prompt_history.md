# Prompt History

A working log of the prompts that drove this project and what each one produced. Read top to
bottom, it shows the rhythm the project was built at: one small task, verified, then the next.

## How to read this

Each entry records the prompt, the work it produced, and how that work was checked. Nothing is
listed as done unless there is a commit, a passing test run or a green build behind it.

**On provenance.** The entries for 20 September are the prompts as they were given, in order, from
the session that produced that day's four commits. The entries for 18 September are *reconstructed*
from the artefacts that day left behind — commit `22a0e23`, ADR-0003, and the dated revision blocks
in the spec and plan documents. The prompts for that day were not captured verbatim, so what
appears under **Intent** is the task each artefact records, not quoted text. The distinction is
kept visible rather than smoothed over, because a log that invents its own sources is worth less
than one that says where it is thin.

---

## Friday, 18 September 2026 — Revision R2

One commit (`22a0e23`, 09:18), 120 files, +14,594 / −642. The revision introduced organisational
mapping, an organisation-level authority, and role-dependent approval routes. Worked
specification-first: the business record changed, then the decision was recorded, then the specs,
then the plans, then the code.

### 18.1 — Record the revised requirement in the BRD

**Intent:** capture R2 in the business record before any design work.

**Done:** BRD revision R2 dated 2026-09-18 — employee organisational mapping (location, department,
role, reporting manager, assigned HR/HRVP), department → HR mapping, organisation-level authority
(CRO), role-dependent approval routes, same-assignment prevention, relationship-based data access.
Added as §17 rather than by rewriting the original requirements.

**Artefacts:** `BRD.md` §17, revision table row R2.

### 18.2 — Decide the architecture, and record what it conflicts with

**Intent:** the revision contradicts decisions already approved; resolve that in the open.

**Done:** ADR-0003 accepted 2026-09-18, with six decisions (D1–D6) and — the part that matters —
eight recorded conflicts (CR-001…CR-008) between the new requirement and existing approved
decisions, each with its resolution. Six open business questions (OD-001…OD-006) were listed as
undecided rather than invented.

**Artefacts:** `adr/ADR-0003-organisation-mapping-and-escalated-approvals.md`.

### 18.3 — Specify organisational mapping

**Intent:** turn D1 and D4 into an approved specification.

**Done:** `employee-organisation-mapping.spec.md` v1.0, Gate 1 decisions resolved. Assigned HR
became a relationship resolved from `department_hr_assignments`, not a column on the employee row,
so one mapping change moves every affected employee.

**Artefacts:** `specs/employee-organisation-mapping.spec.md` (781 lines added).

### 18.4 — Specify relationship-based data access

**Intent:** requirement 7 — holding an account or a role is not access.

**Done:** `employee-data-access-control.spec.md` v1.0. A record opens only for the employee
themselves, their reporting manager, their assigned HR or HRVP, or an organisation-level authority.
Authorisation is decided on the server; the screen is a usability layer only.

**Artefacts:** `specs/employee-data-access-control.spec.md`.

### 18.5 — Revise the affected specifications

**Intent:** fold R2 into the specs that already existed rather than forking them.

**Done:** `employee-data-import` to v1.4 (organisational mapping columns, relationship validation);
`employee-transfer-request` R2 (same-assignment prevention, approval routing, decisions 11–17);
`transfer-approval-workflow` R2 (the two escalated routes); and matching revisions to
`portal-authentication`, `transfer-completion-notification` and `transfer-status-tracking`.

**Artefacts:** six existing specifications revised, each with a dated revision block — eight spec
files in the commit, counting the two written in 18.3 and 18.4.

### 18.6 — Revise the plans

**Intent:** every spec change needs a plan that says how it lands.

**Done:** R2 revision sections added to seven plan documents. Two plans recorded RED/GREEN evidence
captured the same day: `employee-organisation-mapping` (T01–T12) and `employee-data-access-control`
(T01–T09).

**Artefacts:** seven `plan/*.plan.md` files.

### 18.7 — Migrate the schema

**Intent:** the mapping, the new approval stage and the reference data it needs.

**Done:** migration 010 — `department_hr_assignments`, the `resolve_org_hr` function, the
`employee_org_assignments` view, the HR-mapping trigger, the approval route and HR snapshot on the
request, `PENDING_CRO_APPROVAL`, the `CRO_APPROVAL` stage, and the `HRVP` / `CRO` roles with their
permissions. Migration 011 — organisational reference data. Migration 012 — a local demo
organisation covering all three routes.

**Artefacts:** `migrations/010`, `011`, `012`.

### 18.8 — Build the employee directory API

**Intent:** serve the access rules from 18.4.

**Done:** a new `employee-directory` feature — access rules, repository, routes, service and types —
with server-side search, because an organisation-level authority may see every employee and an
imported organisation has hundreds. Three test files: access, routes, search.

**Artefacts:** `src/features/employee-directory/*`, three `employee-directory.*.test.ts`.

### 18.9 — Route approvals by the subject's roles

**Intent:** a manager's own transfer cannot ask that manager to confirm it.

**Done:** three routes, each with exactly two stages — `STANDARD` (manager → HR),
`MANAGER_TRANSFER` (HR → CRO), `HR_TRANSFER` (reporting manager → CRO). The route is decided by the
subject's roles at submission and is immutable afterwards.

**Artefacts:** `transfer-approval.workflow.ts`, `.service.ts`, `.repository.ts`, `.types.ts`.

### 18.10 — Make the demo presentable

**Intent:** a way to show the system with a realistic organisation.

**Done:** a generator for a 500-record sample workbook that validates its own output with the
production parser and validator, so a workbook the import would reject fails the script instead of
failing an administrator. `SKIP_DEMO_ORGANISATION` added to docker-compose, because the demo
fixtures and the sample workbook describe two different organisations and loading both produces
`HR_ASSIGNMENT_CONFLICT`.

**Artefacts:** `scripts/generate-sample-employees.ts`, `sample-data/employee-import-sample-500.xlsx`,
`docker-compose.yml`, `README.md`.

---

## Saturday, 19 September 2026

No commits and no dated artefacts. Left in place so the sequence of days is honest rather than
continuous.

---

## Sunday, 20 September 2026 — UI defects, an edge case, and demo tooling

Four commits. Each prompt below is a small, self-contained task: a defect was reported, fixed,
verified, and only then was the next one raised.

### 20.1 — An approved request looked like a failure

> Styling fix. When Approved please make this green. Otherwise it feels like it is not approved.

**Found:** the approval banner was hardcoded to `variant="destructive"`, so every outcome — a
successful approval included — rendered red.

**Done:** gave the message a tone (`Notice = { text, tone }`) instead of a bare string. The approval
result is the one success case; everything else stays destructive. Used the `success` variant that
already existed in the design system rather than introducing a colour, and matched the existing
convention of an icon on success and none on errors.

**Verified:** 13 tests passing.

**Files:** `ApprovalPage.tsx`, `components/ui/alert.tsx` (read only).

### 20.2 — Opening a record changed something off-screen

> When I click view details from the list. It showing the list down. But you must have
> automatically scroll to that position so that user can understand.

**Done:** the detail card scrolls into view when a record opens, with focus following the scroll so
keyboard and screen-reader users land on it too. Two details the fix depended on: `scroll-mt-28` to
clear the sticky header, and a reduced-motion fallback to instant scrolling.

**Verified:** 7 tests passing. Guarded optional calls so the jsdom environment, which has no
`scrollIntoView`, does not throw.

**Files:** `EmployeeDetailsPage.tsx`.

### 20.3 — The build was broken, and the check that should have caught it was worthless

> Have checked build? I don't think so — `npm run build` → error TS2345: Argument of type '""' is
> not assignable to parameter of type 'SetStateAction<Notice | null>'.

**Found:** one `setMessage('')` call site left unconverted by 20.1. The verification in 20.1 had run
`tsc --noEmit -p tsconfig.json`, but that file is a solution config holding only `references` — with
no `files` or `include` of its own it checked zero files and exited 0.

**Done:** fixed the call site. Adopted `npm run build` as the verification step from this point on,
rather than an invented one.

**Verified:** `npm run build` green across both workspaces.

**Files:** `ApprovalPage.tsx`.

### 20.4 — A deprecated compiler option

> Option 'baseUrl' is deprecated and will stop functioning in TypeScript 7.0.

**Done:** removed `baseUrl` rather than silencing the warning with `ignoreDeprecations`. Since
TypeScript 4.1 `paths` resolves relative to the tsconfig's own directory, which is what `baseUrl:
"."` pointed at, so the alias is unchanged. Vite resolves `@` through its own alias, so runtime and
tests were never affected.

**Verified:** `tsc -b --force` to defeat incremental caching — a passing incremental build would
have proved nothing about whether the alias still resolved. Identical bundle hash before and after.

**Files:** `apps/web/tsconfig.app.json`.

### 20.5 — "pending with null"

> What is null? While approving using HRVP I got this.

**Found:** not an API defect. `pendingWith` is `ActorRole | null` and `null` is correct once the
chain finishes — the HRVP was the last approver, so the server returned `APPROVED` with nobody
pending. The banner interpolated that value unguarded.

**Done:** a `decisionNotice()` helper that branches on whether an approver actually remains. Worded
the terminal case as "no further approval is needed" rather than "complete", because `APPROVED` is
not terminal — `APPROVED → IN_PROGRESS → COMPLETED` still follows.

**Verified:** added the first test covering the final-approver path, which nothing had exercised.
14 tests passing, build green.

**Files:** `ApprovalPage.tsx`, `ApprovalPage.test.tsx`.

### 20.6 — Edge case: one active request per employee

> If an employee raises a transfer approval and that is an ongoing process, make sure he can't make
> another transfer request until it is fully approved or rejected. Make sure your spec and plan and
> task cover this edge case.

**Found:** the rule was enforced at four layers — spec BR4/AC7, the service check, a partial unique
index (`status NOT IN ('COMPLETED','REJECTED')`) that closes the concurrent-submission race, and the
web conflict message. But spec Gate 1 decision 3 enumerated the blocking statuses *before* the
escalated routes existed and never named `PENDING_CRO_APPROVAL`. ADR-0003 logged eight conflict
resolutions; none covered this decision. The code was right and the database index covers the case
structurally, so this was a documentation defect — but it was the document the next implementer
would build from.

**Why it was missed:** every existing test reached the rule through a mocked repository, so nothing
ever asserted the status set. The new status was added with zero test failures.

**Done:**
- spec decisions **18** (`PENDING_CRO_APPROVAL` blocks; the full set written out) and **19** (the
  set is defined *by exclusion* — only `COMPLETED` and `REJECTED` are terminal). Decision 3 was
  flagged as extended rather than rewritten, following the convention decision 11 set for CR-007.
- plan §12: the exclusion rule, and that the service check alone is insufficient without the
  database guarantee.
- task T07: stale decision guard resolved, regression guard added requiring any task that adds a
  workflow status to confirm it blocks.
- code brought in line with decision 19 — `TransferStatus` now derives from a const array and the
  active set is computed by filtering out the terminal two, so a new status becomes a compile-time
  obligation instead of a silent gap.
- two tests: one pinning the terminal set, one driving a `PENDING_CRO_APPROVAL` request to a 409.

**Verified:** full API suite — 377 tests, 33 suites, exit 0. Build green.

**Left open:** a concurrent double-submit that loses the race raises a raw `23505` and surfaces as a
500 rather than a 409. Data integrity holds and TC-DUP-02 only requires no duplicate, so this is a
quality issue, not a rule breach. Not changed without being asked.

**Files:** `specs/`, `plan/`, `task/employee-transfer-request.*`, `transfer-request.types.ts`,
`transfer-request.service.test.ts`.

### 20.7 — A reset script for the demo

> Give me a truncate script, so that when I present this I will import employees.

**Done:** `reset-demo-data.sql` with a `demo:reset` wrapper offering a dry run by default.

Three decisions the script turns on:
- **the Super Administrator is re-seeded**, because E900 is an ordinary `employees` row — truncating
  the table without re-seeding would leave nobody able to perform the import the script exists to
  set up;
- **the request sequence is reset explicitly**, as `transfer_request_number_seq` is standalone and
  `TRUNCATE` does not touch it — without this the first demo request reads `TRF-000006`;
- **no `CASCADE`** — every table is named, so a future table with a foreign key into the set fails
  loudly instead of being silently emptied.

The demo organisation from migrations 007 and 012 is deliberately not restored; leaving the
organisation empty is what makes the sample workbook importable.

**Verified:** typechecks clean, and the script's assumptions were checked against the live database
with read-only queries — all twelve tables present, the re-seed's reference rows present, and a
`pg_constraint` query confirming every table with a foreign key into the truncate set is named, so
the `TRUNCATE` will succeed. **The reset itself was not executed**: the stack was live with 501
employees and 5 transfer requests, and that data was not destroyed to test a script.

**Files:** `scripts/reset-demo-data.sql`, `scripts/reset-demo-data.ts`, `apps/api/package.json`,
`README.md`.

---

## Sunday, 6 December 2026 — Aligning the artefacts to the code and the INT SDD blueprint

### 21.1 — Update the BRD, specs, plans and tasks against the code and the blueprint

> Update the BRD, specs, plans and tasks as per the code and the INT SDD Blueprint V1.0.

**Done:** read the 43-page blueprint, then compared every artefact with its templates and ID scheme, and the API,
error codes and recent commits with the specs. The result is in `status.md` (2026-12-06). The changes, by kind:

- **Structure to the blueprint** — `plan/` → `plans/`, `task/` → `tasks/`, `adr/` → `decisions/`; references updated
  everywhere except this log, which keeps its historical paths. `status.md` created.
- **Specs that had drifted from the code** — four documented `/api/internal-transfer/requests/...`, superseded at Gate 1;
  `EMPLOYEE_CONTEXT_REQUIRED` and `EMPLOYEE_NOT_ELIGIBLE` existed only in code; "Draft v1.0" footers and warnings
  survived in three Approved specs and their test-case files.
- **Behaviour with no spec** — the approval banner (`pendingWith: null`, tone) and the scroll-and-focus of the opened
  employee record, both from the 20th, are now `transfer-approval-workflow.AC17` and
  `employee-organisation-mapping.AC19` as **Drafts awaiting Gate 1**; the reset script is a new `demo-data-reset` spec,
  plan, tasks and test cases, also Draft. BRD R3 adds BR-037, AS-019 and the register entry.
- **Plans** — six plans lacked the rate-limit decision constitution §5 requires, and a `Status`.
- **Tasks** — checkbox boards added; stale status lines fixed (approval T01–T32, mapping T01–T17); two task-ID
  collisions renumbered (`employee-transfer-request` T14/T15 → T21/T22; `transfer-status-tracking` T16/T17 → T25/T26).

**Found, and worth keeping:** commit `22a0e23` had been written through a shell that treated backtick-letter pairs as
escape sequences. `` `f `` became a form feed, `` `a `` a bell, `` `r `` a carriage return and `` `t `` a tab, so
identifiers in 12 plan, task and test-case files lost their first letter (`indEmployeeByPortalUserId`, `pproval_route`)
and ```` ```text ```` fences collapsed to a lone backtick. Nothing failed — the files render — which is why it survived.
Repaired by restoring the swallowed letter and fence; the inline code formatting around the *other* identifiers in
those R2 paragraphs was lost the same way and was not restored.

**Verified:** `npm ci`, then typecheck clean, 377 API tests (33 suites) and 84 web tests (8 files) green. These
confirm the code was healthy when the documents were corrected; they do not test the documents.

**Not verified, and not changed:** the `demo-data-reset` script was not run (it deletes every employee); the Gate 2
state of every spec; the concurrent-double-submit `500` from 20.6, which is still open. No source code was edited.

**Files:** `.ai-context/` (all artefact folders, `BRD.md`, `architecture.md`, `status.md`); path references in the
README, `docker-compose.yml`, two migrations' comments and two source comments.

---

## What the log shows

- **Specification before code.** The 18th moved BRD → ADR → spec → plan → migration → code, and the
  conflicts between the revision and already-approved decisions were recorded before the behaviour
  changed, not after.
- **A verification step is only worth what it actually checks.** 20.3 passed a typecheck that
  checked nothing. Every later entry names the command that was run and what it proved.
- **Documentation drifts silently.** 20.6 found a spec that had been wrong since the 18th, in the
  one place a reader would go to implement the rule. The code was correct throughout; nothing
  failed, which is precisely why it survived.
- **Destructive work is confirmed, not assumed.** 20.7 was verified as far as it could be without
  destroying live data, and stopped there.
