# Project Context — Internal Job Mobility Portal

## 1. Overview
A demo of an internal job posting and mobility flow, built to show the Spec-Driven Development (SDD) method to the Head of HR, Operations Head, CEO and CTO. The business story is in `BRD.md`.

## 2. In one paragraph
Employee data comes from a third-party HR system (Excel import). A manager or HR posts an internal job with must-have and good-to-have skills. Employees see the openings ranked by match percentage and apply. Their current manager approves with a release date or rejects. The hiring manager sees the released applicants, HR schedules interview rounds and records results, and a selected employee moves on the effective date. Everyone is notified in the app and by email.

## 3. People
Employee, manager, HR, HR Vice President, CEO, CTO, Head of HR, Head of Operations, Super Administrator. Employees with no manager are on the Bench.

## 4. How the work is organised
`BRD.md` → `specs/` → `plans/` → `tasks/` → `test_cases/`, with `constitution.md` setting the rules and `status.md` tracking progress. One spec per BRD entry (BRD-001 to BRD-014).

## 5. Stack
Node, Express, TypeScript, Zod, plain SQL with `pg`, PostgreSQL 18, Swagger UI (API); React, TanStack Query, Axios, React Router, Tailwind (web); Jest, Supertest, Vitest; Docker Compose; Mailpit.

## 6. Scope limits
A demo: no payroll, IT or facilities steps; no external candidates; no password sign-in; not for production.
