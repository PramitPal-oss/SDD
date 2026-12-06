# Spec: Skills Master List

## Spec ID
skills-master-list

## Status
In Review v1.0

## Linked BRD
.ai-context/BRD.md#BRD-003

## Intent
Keep one controlled list of skills so that employees, job postings and match percentages all use the same names.

## Context
- Builds on: `.ai-context/architecture.md` (§4 Backend, §6 Access control); rules in `.ai-context/constitution.md`
- Data: `.ai-context/data-model.md`
- Only the Super Administrator maintains the list. Everyone signed in can read it.
- A skill that is retired stays on old records but cannot be used on new postings or imports.

## API Contract

### skills-master-list.API01 — GET /api/v1/skills?includeRetired=false
Success 200: `{ items:[{ id, name, retired }], total }`

### skills-master-list.API02 — POST /api/v1/admin/skills
Request: `{ "name": "string (1–60)" }` · Success 201: `{ id, name, retired:false }`

### skills-master-list.API03 — PATCH /api/v1/admin/skills/{id}
Request: `{ "name"?: "string", "retired"?: boolean }` · Success 200: updated skill.

**Exceptions:**

| Code | Condition | Response body |
|---|---|---|
| 400 | Name empty or too long | `{ "code": "VALIDATION_ERROR", "message": "…", "errors": [{ "field", "message" }] }` |
| 401 | No session | `{ "code": "UNAUTHENTICATED", "message": "…" }` |
| 403 | Caller is not SUPER_ADMIN (write calls) | `{ "code": "FORBIDDEN", "message": "…" }` |
| 404 | Unknown id | `{ "code": "SKILL_NOT_FOUND", "message": "…" }` |
| 409 | Same name already exists (ignoring case and spaces) | `{ "code": "SKILL_EXISTS", "message": "…" }` |

## Acceptance Criteria
1. skills-master-list.AC1 — Given the Super Administrator, when a skill is added, then it appears in the list.
2. skills-master-list.AC2 — Given "java " and "Java", then they are treated as the same skill and the second is refused.
3. skills-master-list.AC3 — Given a retired skill, then it is hidden from the default list and refused on new postings and imports.
4. skills-master-list.AC4 — Given any other role, when a write is attempted, then 403 is returned.
5. skills-master-list.AC5 — Given a rename, then existing employees and postings show the new name.
6. skills-master-list.AC6 — Given a retired skill, then past postings and applications still show it.

## Unit Test Cases (spec-derived)

| Test ID | Maps to AC | Scenario | Expected |
|---|---|---|---|
| skills-master-list.UT01 | AC1 | Add skill | 201, listed |
| skills-master-list.UT02 | AC2 | Duplicate with different case | 409 |
| skills-master-list.UT03 | AC3 | Retire then list | Hidden by default |
| skills-master-list.UT04 | AC4 | HR adds skill | 403 |
| skills-master-list.UT05 | AC5 | Rename | Same id, new name |
| skills-master-list.UT06 | AC6 | Retire a skill used on a posting | Posting unchanged |

## Explicitly Out of Scope
- Skill categories, proficiency levels, synonyms.
- Deleting a skill.

## Non-Functional Constraints (from constitution.md)
- Names are stored trimmed, with a case-insensitive unique index.
