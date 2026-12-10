# Internal Job Postings & Employee Mobility

A demo of an internal job-posting flow, built with Spec-Driven Development. The business story is in `.ai-context/BRD.md`; the specs, plans, tasks and test cases are in `.ai-context/`.

## The journey

```text
Super Administrator imports employees (Excel)
      ↓
Manager or HR posts a job (must-have and good-to-have skills) → publishes
      ↓
Employee sees openings ranked by match % → applies
      ↓
Current manager approves (with a release date) or rejects      (a Bench employee skips this)
      ↓
Hiring manager sees released applicants, best match first →
   shortlists the ones to interview, or declines with a reason
      ↓
HR schedules interview rounds for the shortlisted, records results → selects
      ↓
On the effective date the employee moves to the new team
      ↓
Everyone is told in the app and by email at each step
```

Heads (CEO, CTO, Head of HR, Head of Operations) see totals only on the Overview screen.

## Project structure

```text
apps/
├── api/                    # Node + Express + TypeScript, plain SQL with pg
│   ├── migrations/         # 001_schema.sql, 002_reference_data.sql (safe to re-run)
│   ├── scripts/            # migrate, generate-sample-employees, reset-demo-data
│   └── src/modules/        # access, auth, skills, employees, postings, applications,
│                           # transfers, notifications, oversight, docs (Swagger)
└── web/                    # React + Vite + Tailwind (served by nginx in Docker)
sample-data/                # employee-import-sample.xlsx (32 people)
../docker-compose.yml       # full stack: database, migrations, API, web, Mailpit
```

## Run everything in Docker

From the repository root (`SDD/`):

```bash
docker compose up -d --build
```

| What | Where |
|---|---|
| Portal | http://localhost:8080 |
| API docs (Swagger) | http://localhost:4000/api/docs (raw: `/api/docs.json`) |
| Emails caught by Mailpit | http://localhost:8025 |

## Try the demo

1. Open the portal and sign in as **Priya Nair** (`E900`, Super Administrator).
2. Admin → **Import employees** → upload `sample-data/employee-import-sample.xlsx`. (Regenerate it with `npm run sample:employees -w apps/api`.)
3. Sign out, then sign in as the people below. Sign-in is a demo list: pick a name, no password.

| Who | Role in the demo |
|---|---|
| Kavita Rao (E030) | Manager in Emerge: posts and publishes a job, then shortlists applicants (Job postings → Applicants) |
| Amit Kulkarni (E042) | Employee in Insurance: sees the opening, applies |
| Suresh Patil (E040) | Amit's manager: approves with a release date |
| Nikhil Rao (E012) | Amit's HR: schedules rounds, records results, selects |
| Neha Kapoor (E080) | On the Bench (no manager): applies straight to HR |
| Rohan Bhattacharya (E001), Tanvi Kulkarni (E002), Imran Qureshi (E003), Leela Menon (E004) | CEO, CTO, Head of Operations, Head of HR: Overview |

Admin → **Run now** applies transfers whose date has come (it also runs by itself every few minutes).

## Local development (database in Docker)

```bash
npm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
docker compose -f ../docker-compose.yml up -d postgres mailpit
npm run migrate -w apps/api
npm run dev
```

| What | Where |
|---|---|
| Portal | http://localhost:5173 |
| API docs (Swagger) | http://localhost:4000/api/docs (raw: `/api/docs.json`) |
| Emails caught by Mailpit | http://localhost:8025 |

## Useful commands

| Command | What it does |
|---|---|
| `npm run test -w apps/api` | API tests (needs the `employee_transfer_test` database) |
| `npm run test -w apps/web` | Web tests |
| `npm run build` | Builds API and web |
| `npm run demo:reset -w apps/api` | Shows what would be cleared; add `-- --yes` to clear all people, postings and applications and keep only the Super Administrator |
| `npm run sample:employees -w apps/api` | Regenerates the sample workbook |

## Settings

See `apps/api/.env.example`. `PORTAL_SESSION_AUTH_ENABLED=true` turns on the demo sign-in (ADR-0001); never use it in production. `SMTP_HOST`/`SMTP_PORT` point at Mailpit.
