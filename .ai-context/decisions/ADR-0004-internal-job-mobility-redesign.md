# ADR-0004 — Replace the Transfer Request with Internal Job Mobility

## Status
Accepted — 2026-12-07

## Context
The first design let an employee raise a transfer request, which the manager and HR approved, followed by simulated payroll, IT and facilities steps. Management said an employee should not start a transfer on their own, and that the destination department must actually need the employee's skills. The new requirement is an internal job posting flow: managers and HR post openings, employees apply and are ranked by skill match, and HR runs interviews.

## Decision
- Replace the transfer-request workflow with job postings and applications (BRD-004 to BRD-009).
- Match employees to openings by skills: 70% must-have and 30% good-to-have, frozen when the employee applies.
- Employee data stays an Excel import from a third-party system; skills come from one master list.
- Remove the approval routes, escalations and simulated payroll, IT and facilities steps.
- Keep cookie sign-in (ADR-0001) and the design system (ADR-0002).

## Consequences
- The old tables `employee_transfer_requests`, `transfer_approval_actions`, `transfer_downstream_activities` and `transfer_notifications` are retired; new tables are listed in `data-model.md`.
- ADR-0003 is superseded.
- Existing transfer code and tests are replaced as each new spec is built.
- Reversing this later would mean rewriting the workflow, which is why it is recorded here.
