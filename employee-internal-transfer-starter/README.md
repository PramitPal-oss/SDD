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
      ↓ (system routes)
manager confirms                         POST /api/v1/internal-transfers/:id/approval
      ↓
HR validates and approves                POST /api/v1/internal-transfers/:id/approval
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
│       └── migrations/      # applied in filename order, 001 … 007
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

The containerised stack is a **demo**: the API runs with development portal auth enabled and the
database is seeded with the demo employees from migration 007, so the journey can be walked without
the hosting portal's identity provider. The portal shows an "acting as" selector for switching
between the employee, manager and HR actors. For a real deployment, set `NODE_ENV=production` (or
`DEV_AUTH_ENABLED=false`) on the `api` service, build the web image with
`VITE_DEV_AUTH_ENABLED=false`, and skip migration 007.

## Start (local development, database in Docker)

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d
# Apply every migration in apps/api/migrations in filename order (001 … 007).
npm run dev
```

Migration `007_local_demo_fixtures.sql` is for local demos only. It seeds three employees whose
`portal_user_id` values match the local development identities, so the multi-actor journey can be
walked on one machine. Do not apply it to a shared or production database.

| Identity | Employee | Role in the journey |
| --- | --- | --- |
| `local-employee` | Asha Rao | Raises the transfer request |
| `local-manager` | Vikram Sen | Asha's manager, confirms the request |
| `local-hr` | Meera Iyer | HR, validates and approves |

With `DEV_AUTH_ENABLED=true` (development only), an `x-dev-user` request header selects which of
these identities to act as, so one developer can walk the whole journey.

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

201 tests currently pass (161 API, 40 web). For each approved feature task:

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
- For standalone local development only, `DEV_AUTH_ENABLED=true` and `VITE_DEV_AUTH_ENABLED=true` provide the `local-admin` identity with `employee.import`. Backend development auth is forcibly disabled unless `NODE_ENV=development`.
- In an integrated environment, disable both development flags. The existing portal authentication adapter must populate `req.portalIdentity` with a verified user ID and permissions, and expose those permissions to the web runtime as `window.portalIdentity.permissions`. Backend permission enforcement remains authoritative. The `x-dev-user` header is read only while development auth is active and is therefore unreachable once those flags are off.
- `employees.portal_user_id` links a verified portal identity to an employee record. Every Internal Transfer endpoint derives employee identity from it; none accepts an employee identifier from the client.
- Payroll, IT and Facilities are simulated adapter boundaries. No production contract was supplied, so no endpoint, payload, credential or SLA has been invented. Replacing one means providing another `DownstreamAdapter` implementation.
