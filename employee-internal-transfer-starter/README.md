# Employee Internal Transfer — Primary Project Setup

This is the runnable baseline for the SDD implementation phase.

## Architecture baseline

```text
Browser
  |
  v
React + TypeScript (Vite)
  |
  | Axios / TanStack Query
  v
Node.js + Express + TypeScript
  |
  v
PostgreSQL
```

All six features of the Employee Internal Transfer journey are implemented: employee data import, transfer request, approval workflow, downstream orchestration, status tracking, and completion notification.

## Journey

```text
import employees
      ↓
employee submits transfer request        POST /api/v1/internal-transfers
      ↓ (system routes by the employee's own roles)
      ↓
   a regular employee   manager confirms → assigned HR validates
   a Manager            assigned HR validates → CRO approves
   an HR user           reporting manager confirms → CRO approves
      ↓
each decision                            POST /api/v1/internal-transfers/:id/approval
      ↓ (orchestration starts automatically)
organisational update + payroll / IT / facilities where applicable
      ↓ (all required activities complete)
transfer completed → employee confirmation
```

Status is visible to the employee throughout at `GET /api/v1/internal-transfers/:id/status`.

## Project structure

```text
employee-internal-transfer/
├── apps/
│   ├── web/                 # React + TypeScript (Dockerfile → nginx)
│   │   └── nginx.conf       # serves the SPA, proxies /api to the api service
│   └── api/                 # Node + Express + TypeScript (Dockerfile → node)
│       ├── migrations/      # applied in filename order, 001 … 012
│       └── scripts/         # generate-sample-employees.ts
├── sample-data/             # 500-record sample employee import workbook
├── docker-compose.yml       # PostgreSQL only, for local `npm run dev`
├── package.json             # npm workspaces
└── README.md

../docker-compose.yml        # repository root: full stack (db + migrations + api + web)
```

## Requirements

- Node.js 20+
- npm
- Docker / Docker Compose (for PostgreSQL)

## Run everything in Docker

From the repository root:

```bash
docker compose up -d --build
```

That starts PostgreSQL, applies every migration in order, starts the API, and serves the portal:

- Portal: http://localhost:8080
- API: http://localhost:4000/api/health (also proxied at http://localhost:8080/api)

Tables are created automatically by a `migrate` service that runs after the database reports healthy
and before the API starts. Every migration is idempotent, so `docker compose up -d` is safe to re-run
against an existing volume. To start from an empty database, use `docker compose down -v`.

The containerised stack is a **demo**: the API runs with portal session authentication enabled and
the database is seeded with the demo organisation from migrations 007, 009 and 012, so the journey can be
walked without the hosting portal's identity provider. The portal opens on a sign-in screen where
you choose which seeded portal user to act as.

For a real deployment, set `PORTAL_SESSION_AUTH_ENABLED=false` on the `api` service and skip
migrations 007, 009 and 012. The hosting portal's authentication adapter is then the only identity
source, and no sign-in route is registered at all. See
`.ai-context/decisions/ADR-0001-portal-session-authentication.md`.

## Start (local development, database in Docker)

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d
# Apply every migration in apps/api/migrations in filename order (001 … 012).
npm run dev
```

Migrations `007_local_demo_fixtures.sql`, `009_local_demo_super_admin.sql` and
`012_local_demo_organisation.sql` are for local demos
only. They seed the employees whose `portal_user_id` values back the sign-in screen, so the
multi-actor journey can be walked on one machine. Do not apply them to a shared or production
database.

| Portal user | Employee | Role | Organisational mapping | What they can do |
| --- | --- | --- | --- | --- |
| `local-employee` | Asha Rao | `EMPLOYEE` | ENG / Kolkata, manager Vikram Sen, HR Meera Iyer | Raises and tracks her transfer request |
| `local-manager` | Vikram Sen | `MANAGER` | ENG / Kolkata, manager Rohan Bhattacharya | Asha's manager, confirms her request |
| `local-hr` | Meera Iyer | `HR` | HR / Bengaluru, manager Sanjana Ghosh | Assigned HR for ENG, HR, IT and others |
| `local-super-admin` | Priya Nair | `SUPER_ADMIN` | IT / Bengaluru | Imports employee master data, and nothing else |
| `local-cro` | Rohan Bhattacharya | `CRO` | OPS / Delhi, no reporting manager | Approves escalated transfers; reads any employee; changes nothing |
| `local-hrvp` | Sanjana Ghosh | `EMPLOYEE`, `HRVP` | HR / Bengaluru, manager Rohan | HR Vice President for every demo department; fallback HR approver |
| `local-rnd-manager` | Aditya Saha | `EMPLOYEE`, `MANAGER` | R&D / Kolkata, manager Rohan, HR Ankita Dutta | Pramit's manager |
| `local-rnd-hr` | Ankita Dutta | `EMPLOYEE`, `HR` | R&D / Kolkata, manager Sanjana | Assigned HR for R&D Kolkata |
| `local-rnd-hr-blr` | Nikhil Rao | `EMPLOYEE`, `HR` | R&D / Bengaluru, manager Sanjana | Assigned HR for R&D **Bengaluru** only |
| `local-rnd-employee` | Pramit Pal | `EMPLOYEE` | R&D / Kolkata, Software Engineer, manager Aditya, HR Ankita | The worked example from the requirements |

Sign in as each in turn to walk the journey. Permissions come from the role assignments in the
database, so only the Super Administrator can reach employee import — an Employee session receives
`403` from the import API, not merely a hidden navigation item.

### Walking each approval route

| Sign in as | Submit a transfer | Route | Approvers, in order |
| --- | --- | --- | --- |
| `local-rnd-employee` (Pramit) | a regular employee | `STANDARD` | Aditya Saha, then Ankita Dutta |
| `local-rnd-manager` (Aditya) | a Manager | `MANAGER_TRANSFER` | Ankita Dutta, then Rohan Bhattacharya |
| `local-rnd-hr` (Ankita) | an HR user | `HR_TRANSFER` | Sanjana Ghosh, then Rohan Bhattacharya |

Two refusals worth trying, because they are the point of the revision:

- Sign in as `local-rnd-hr-blr` (Nikhil, HR for R&D **Bengaluru**) and open Pramit's request. The
  API returns `403` — holding the `HR` role is not access; being *this employee's* HR is.
- Sign in as `local-manager` (Vikram, a manager of another team) and request
  `GET /api/v1/employees/E005`. The API returns `404`, exactly as it would for an employee that does
  not exist.

### Employee details

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/employees/me` | Your own organisational mapping |
| `GET /api/v1/employees` | The employees your relationships entitle you to see |
| `GET /api/v1/employees/:employeeId` | One employee, refused unless a relationship exists |

Each response states the `accessBasis` — `SELF`, `MANAGER`, `HR`, `HRVP` or `CRO` — that permitted
it, so an authorisation decision is never invisible.

### Sample employee data

```bash
npm run sample:employees -w apps/api
```

Regenerates `sample-data/employee-import-sample-500.xlsx`: 500 employees with distinct names across
12 departments, 9 locations and 18 job positions, with 2 organisation-level authorities, 2 HR Vice
Presidents, 25 HR business partners and 37 managers, all relationally consistent. Every row carries
a portal user identifier, so each of the 500 can sign in.

The generator reads its own output back with the production parser and runs the production validator
over it, so a workbook the import would reject cannot be published.

The blank template is at `GET /api/v1/admin/employees/import-template`, or the
**Download sample Excel** action on the import screen.

### Importing the 500-record sample

The demo fixtures and the sample workbook describe **two different organisations**, and each claims
an HR and an HRVP for the departments it occupies. Loading both into one database makes the import
fail with `HR_ASSIGNMENT_CONFLICT` — which is the validation working correctly, because two
contradictory statements about one department's HR is exactly what it exists to catch.

So bring the stack up without the demo organisation:

```bash
docker compose down -v                                  # start from an empty database
SKIP_DEMO_ORGANISATION=true docker compose up -d --build
```

On Windows PowerShell:

```powershell
docker compose down -v
$env:SKIP_DEMO_ORGANISATION = 'true'; docker compose up -d --build
```

Migration 009 still runs either way, so **Priya Nair (`local-super-admin`)** exists and can perform
the import — BRD AS-015 assumes a pre-existing administrator.

Then sign in as Priya, open **Employee import**, and upload
`sample-data/employee-import-sample-500.xlsx`. After that:

- the sign-in screen offers all 501 portal users, searched on the server as you type;
- **Employee details** shows any employee your relationships entitle you to, also searched on the
  server;
- **Request a transfer** shows your own current location, department, role, reporting manager and
  assigned HR / HRVP before you choose where to move to.

Leave `SKIP_DEMO_ORGANISATION` unset (the default) to get the scripted demo organisation in the
table above instead, which needs no import to walk every approval route.

#### Resetting between runs

`docker compose down -v` rebuilds the database from nothing, which means waiting for every
migration. To empty the organisation without dropping the volume — the usual case when rehearsing
or re-running a demo import:

```bash
npm run demo:reset -w apps/api              # shows what would be deleted, changes nothing
npm run demo:reset -w apps/api -- --yes     # performs the reset
```

It removes every employee, transfer request, approval, downstream activity, notification and
portal session, and resets the request numbering so the next request is `TRF-000001` again. It
keeps the organisational reference data and re-seeds Priya Nair, so you can sign straight back in
and import. The demo organisation from migrations 007 and 012 is not restored, which is what
leaves the sample workbook importable.

The script refuses a `DATABASE_URL` that does not point at a known local host, and runs in one
transaction, so a failure leaves the database untouched. It is a local demo tool: never run it
against a shared database.

### Sign-in API

| Endpoint | Purpose |
| --- | --- |
| `GET /api/v1/auth/accounts` | Portal users available on the sign-in screen |
| `POST /api/v1/auth/session` | Sign in; sets an `HttpOnly` session cookie |
| `GET /api/v1/auth/session` | The currently signed-in user |
| `DELETE /api/v1/auth/session` | Sign out; revokes the session |

Sign-in performs **identity selection, not credential verification**. Credential checking remains a
hosting-portal responsibility and is out of scope per BRD §15.

Frontend: http://localhost:5173  
Backend: http://localhost:4000  
Health API: http://localhost:4000/api/health

## Run tests

```bash
npm test
```

Or separately:

```bash
npm run test:api
npm run test:web
```

## SDD implementation rule

300 tests currently pass (236 API, 64 web). For each approved feature task:

1. map the task to its AC/API/test IDs;
2. add the behaviour test;
3. run it and confirm RED for the expected missing behaviour;
4. implement only that task;
5. rerun until GREEN;
6. run regression tests;
7. review before moving to the next task.

## Notes

- PostgreSQL is the system of record.
- Redis is deliberately not included in this baseline because the current employee-data-import plan does not require it.
- No ORM has been selected here because that should not be silently introduced as an architecture decision. The API baseline uses the official `pg` driver.
- Sessions are rows in `portal_sessions`. The cookie carries an opaque token; only its SHA-256 hash is stored, so read access to the database does not yield usable sessions. Sessions expire absolutely after `PORTAL_SESSION_TTL_HOURS` (default 8) and are revoked on sign-out.
- Permissions are derived from `role_permissions` for the roles held by the signed-in employee. There is no environment variable that grants a permission, so no configuration mistake can hand `employee.import` to every actor.
- In an integrated environment, set `PORTAL_SESSION_AUTH_ENABLED=false`. The existing portal authentication adapter must then populate `req.portalIdentity` with a verified user ID and permissions. Backend permission enforcement remains authoritative either way.
- No request header can assert an identity. The previous `x-dev-user` development header has been removed rather than disabled.
- `employees.portal_user_id` links a verified portal identity to an employee record. Every Internal Transfer endpoint derives employee identity from it; none accepts an employee identifier from the client.
- Payroll, IT and Facilities are simulated adapter boundaries. No production contract was supplied, so no endpoint, payload, credential or SLA has been invented. Replacing one means providing another `DownstreamAdapter` implementation.
