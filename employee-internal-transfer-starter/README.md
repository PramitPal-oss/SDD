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

The containerised stack is a **demo**: the API runs with portal session authentication enabled and
the database is seeded with the demo employees from migrations 007 and 009, so the journey can be
walked without the hosting portal's identity provider. The portal opens on a sign-in screen where
you choose which seeded portal user to act as.

For a real deployment, set `PORTAL_SESSION_AUTH_ENABLED=false` on the `api` service and skip
migrations 007 and 009. The hosting portal's authentication adapter is then the only identity
source, and no sign-in route is registered at all. See
`.ai-context/adr/ADR-0001-portal-session-authentication.md`.

## Start (local development, database in Docker)

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose up -d
# Apply every migration in apps/api/migrations in filename order (001 … 009).
npm run dev
```

Migrations `007_local_demo_fixtures.sql` and `009_local_demo_super_admin.sql` are for local demos
only. They seed the employees whose `portal_user_id` values back the sign-in screen, so the
multi-actor journey can be walked on one machine. Do not apply them to a shared or production
database.

| Portal user | Employee | Role | What they can do |
| --- | --- | --- | --- |
| `local-employee` | Asha Rao | `EMPLOYEE` | Raises and tracks her transfer request |
| `local-manager` | Vikram Sen | `MANAGER` | Asha's manager, confirms the request |
| `local-hr` | Meera Iyer | `HR` | Validates and approves |
| `local-super-admin` | Priya Nair | `SUPER_ADMIN` | Imports employee master data |

Sign in as each in turn to walk the journey. Permissions come from the role assignments in the
database, so only the Super Administrator can reach employee import — an Employee session receives
`403` from the import API, not merely a hidden navigation item.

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
