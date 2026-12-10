# Plan: Skills Master List

## Derived From
.ai-context/specs/skills-master-list.spec.md

## Architecture Approach
Feature code lives under `apps/api/src/modules/` and `apps/web/src/features/`. No new service or datastore is added.

| Part | Where | Responsibility |
|---|---|---|
| Repository | `skills/skills.repository.ts` | CRUD with a case-insensitive unique index |
| Routes | `skills/skills.routes.ts` | Public read, Super Administrator write |
| Web | `Admin skills page` | List, add, rename, retire |

Decisions:
- `name_key` is the lower-cased, trimmed name, which is what makes duplicates impossible.
- Retire instead of delete so old postings keep their skills.

## Data Model
- Table in `apps/api/migrations/001_schema.sql`: `skills(id, name, name_key unique, retired, created_at)`.

## Constitution Check
- [x] No new datastore or service introduced; PostgreSQL only.
- [x] Testing discipline matches constitution.md: Jest and Supertest, test-first.
- [x] API standards match constitution.md: `/api/v1`, `{code, message}` errors, pagination on lists.
- [x] Security posture matches constitution.md: identity from the session, no secrets or personal data in logs.

## Explicitly Deferred
- Skill categories, proficiency levels, synonyms.
- Deleting a skill.

## Sequencing
1. Tests for every UT (RED)
2. Table and unique key
3. Routes and role guard
4. Retire and rename rules
5. Admin page
