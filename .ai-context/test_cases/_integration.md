# Integration Test Cases: Employee Internal Transfer Journey

## Precondition — signed-in actor

Every scenario below assumes the acting user has signed in and holds the role the step requires
(`.ai-context/test_cases/portal-authentication.test_cases.md`). Switching actor means signing out
and signing in as the next portal user, not changing a request header.

Employee data import is performed by the `SUPER_ADMIN` actor only; the Employee, Manager, HR, HRVP
and organisation-level authority actors receive `403` from the import API.

## Precondition — organisational mapping (R2)

Every scenario also assumes each participating employee has a complete organisational mapping:
Location, Department, Role / Designation, Reporting Manager and Assigned HR, with an Assigned HRVP
where the department has one (`employee-organisation-mapping.test_cases.md`).

The local demo organisation from migration 012 provides it:

```text
Rohan Bhattacharya  CRO         organisation-level authority, no reporting manager
  ├── Sanjana Ghosh HRVP        HR / Bengaluru;  HRVP of every demo department
  │     ├── Ankita Dutta  HR    R&D / Kolkata    → Assigned HR for R&D Kolkata
  │     └── Nikhil Rao    HR    R&D / Bengaluru  → Assigned HR for R&D Bengaluru
  └── Aditya Saha   MANAGER     R&D / Kolkata
        └── Pramit Pal  EMPLOYEE  R&D / Kolkata  Software Engineer
```

Ankita does not report to Aditya, so she can approve a request from his team without a circular
approval relationship.

## Cross-Feature Cases

| ID | Scenario | Expected |
|---|---|---|
| integration.IT01 | Imported employee opens transfer request | Current employee/org context resolves |
| integration.IT02 | Valid request submitted | Enters Manager approval once |
| integration.IT03 | Manager approves, then HR approves | Final approval `APPROVED` |
| integration.IT04 | Final HR approval completes | Downstream orchestration becomes eligible/starts once |
| integration.IT05 | Mixed downstream states | Status view reflects business-safe progress |
| integration.IT06 | All required downstream complete; optionals `NOT_REQUIRED` | Transfer becomes `COMPLETED` |
| integration.IT07 | Valid completion occurs | Correct employee can view completion confirmation |
| integration.IT08 | Manager rejects | `REJECTED`; no HR/downstream path |
| integration.IT09 | HR rejects | `REJECTED`; no downstream |
| integration.IT10 | Required downstream activity fails | No completion confirmation |
| integration.IT11 | Employee A accesses Employee B status/confirmation | Access denied |
| integration.IT12 | Duplicate approval/orchestration/completion operations | No duplicate/contradictory state |
| integration.IT13 | Import transaction fails | No partial employee dataset |
| integration.IT14 | Transfer creation transaction fails | No partial request enters approval |
| integration.IT15 | Status viewed repeatedly | Read-only; no state changes |
| integration.IT16 | Full journey security/privacy review | No secrets/tokens/raw downstream errors/unnecessary PII exposed |

## Cross-Feature Cases — Revision R2

### Organisational mapping and import

| ID | Scenario | Expected |
|---|---|---|
| integration.IT17 | Import the 500-record sample workbook into an empty portal | 500 employees persisted; one HR mapping per department and location scope; every declared portal role granted; no HR column on any employee row |
| integration.IT18 | After IT17, open Employee Details for an imported employee | Location, Department, Role, Reporting Manager, Assigned HR and Assigned HRVP all resolve |
| integration.IT19 | After IT17, verify department coverage | Every department holding an employee resolves an Assigned HR; every HR and HRVP user has a Reporting Manager |
| integration.IT20 | Re-import a workbook naming a different HR for a department and location already mapped | `422 HR_ASSIGNMENT_CONFLICT`; nothing persisted; the stored mapping unchanged |
| integration.IT21 | Import a workbook granting `HR` to an employee with no Manager Employee ID | `422 HR_USER_REQUIRES_MANAGER`; nothing persisted |
| integration.IT22 | Import a workbook granting `SUPER_ADMIN` | `422 ROLE_NOT_IMPORTABLE`; the set of users who may import is unchanged |
| integration.IT23 | Download the standard template and upload it unmodified | Accepted; the example organisation imports cleanly |
| integration.IT24 | Re-map a department's HR, then open an in-flight transfer request | The request's approval stage still names the HR snapshotted at submission |

### Same-assignment prevention

| ID | Scenario | Expected |
|---|---|---|
| integration.IT25 | Employee selects their current location, department and role and submits | Form blocks submission; a direct API call returns `400 UNCHANGED_ASSIGNMENT`; a direct `INSERT` is refused by the database constraint |
| integration.IT26 | Employee changes only the location, only the department, or only the role | Each is accepted as a valid transfer |

### Regular employee transfer — the standard route

| ID | Scenario | Expected |
|---|---|---|
| integration.IT27 | Pramit (EMPLOYEE) submits a transfer | Route `STANDARD`; status `PENDING_MANAGER_APPROVAL`; the request appears in Aditya's queue and in no other manager's |
| integration.IT28 | Aditya approves, then Ankita approves | `PENDING_HR_APPROVAL`, then `APPROVED`; downstream orchestration starts once |
| integration.IT29 | Nikhil Rao — HR for R&D **Bengaluru** — attempts Pramit's HR stage | `403`; the request stays `PENDING_HR_APPROVAL`; nothing recorded |
| integration.IT30 | Sanjana Ghosh (HRVP for R&D) attempts Pramit's HR stage | Permitted; recorded with actor role `HRVP` |

### Manager transfer — the escalated route

| ID | Scenario | Expected |
|---|---|---|
| integration.IT31 | Aditya Saha (MANAGER) submits a transfer | Route `MANAGER_TRANSFER`; status `PENDING_HR_APPROVAL`; **no** manager-confirmation stage |
| integration.IT32 | Ankita approves Aditya's transfer | `PENDING_CRO_APPROVAL`; pending with the organisation-level authority |
| integration.IT33 | Rohan (CRO) approves | `APPROVED`; history holds `HR_APPROVAL` then `CRO_APPROVAL`; downstream orchestration starts once |
| integration.IT34 | Ankita, Sanjana or another manager attempts the escalated stage | `403`; the request stays `PENDING_CRO_APPROVAL` |
| integration.IT35 | Pramit — who reports to Aditya — is granted HR and attempts Aditya's HR stage | `403 CIRCULAR_APPROVAL_FORBIDDEN`; nothing recorded; Sanjana remains eligible |

### HR transfer — the escalated route

| ID | Scenario | Expected |
|---|---|---|
| integration.IT36 | Ankita Dutta (HR) submits a transfer | Route `HR_TRANSFER`; status `PENDING_MANAGER_APPROVAL`; the approver is Sanjana, her own reporting manager |
| integration.IT37 | Sanjana approves Ankita's transfer | `PENDING_CRO_APPROVAL` |
| integration.IT38 | Rohan (CRO) approves | `APPROVED`; history holds `MANAGER_APPROVAL` then `CRO_APPROVAL`; **no** HR-validation stage was required |
| integration.IT39 | Ankita attempts to approve her own transfer at either stage | `403 SELF_APPROVAL_FORBIDDEN`; nothing recorded |
| integration.IT40 | An employee who is their own department's Assigned HR submits a transfer | The HRVP is the eligible HR approver; submission is not refused for want of an approver |

### Organisation-level authority

| ID | Scenario | Expected |
|---|---|---|
| integration.IT41 | Rohan (CRO) opens Employee Details for an employee in any department | The mapping is returned with basis `CRO` |
| integration.IT42 | Rohan attempts to import an employee workbook | `403`; his read access is unaffected |
| integration.IT43 | Rohan attempts to start orchestration or record an activity outcome | `403` on both |
| integration.IT44 | Rohan attempts to submit a transfer request of his own | Refused: a `CRO`-only account holds no `transfer.request` permission (BRD §17.3 PDD-011) |
| integration.IT45 | With no `CRO` holder in the portal, a Manager submits a transfer | `409 APPROVER_UNAVAILABLE`; no request created; the active-request slot stays free |

### Employee data access control

| ID | Scenario | Expected |
|---|---|---|
| integration.IT46 | Pramit opens his own Employee Details, transfer status and completion confirmation | All three returned with basis `SELF` |
| integration.IT47 | Aditya (his manager) opens all three for Pramit | All three returned with basis `MANAGER` |
| integration.IT48 | Ankita (his assigned HR) opens all three for Pramit | All three returned with basis `HR` |
| integration.IT49 | Sanjana (department HRVP) opens all three for Pramit | All three returned with basis `HRVP` |
| integration.IT50 | Rohan (CRO) opens all three for Pramit | All three returned with basis `CRO` |
| integration.IT51 | Vikram Sen — a manager of another team — opens all three for Pramit | `404` on Employee Details, `403` on the transfer surfaces; no content in any body |
| integration.IT52 | Meera Iyer — HR for another department — opens all three for Pramit | Refused on all three |
| integration.IT53 | An unrelated employee opens all three for Pramit | Refused on all three |
| integration.IT54 | Priya Nair (`SUPER_ADMIN`) opens all three for Pramit | Refused on all three; her import capability is unaffected |
| integration.IT55 | An unrelated user requests Employee Details for `E005` and for a non-existent `E999` | Identical status and identical body — the endpoint yields no way to tell which employee codes exist |
| integration.IT56 | An unrelated user requests the confirmation of an **incomplete** transfer | `403`, never `409`: the refusal precedes the completion check |
| integration.IT57 | Every refusal above is issued directly to the API, with no browser involved | Identical refusals; no interface behaviour grants access |
| integration.IT58 | Each actor lists employees | Only employees they have a relationship with; the CRO sees the organisation; a plain employee sees only themselves |

### Approval history and invalid attempts

| ID | Scenario | Expected |
|---|---|---|
| integration.IT59 | After any completed route, an authorised approver opens the request | The full history is returned: each stage, action, acting role, transition and timestamp, in order |
| integration.IT60 | The employee opens their own journey after the same route | Business functions and stage states only — no approver names, comments or history |
| integration.IT61 | An approval or rejection is attempted twice on the same stage | Second attempt `409`; the original decision and the history are unchanged |
| integration.IT62 | An approval is attempted on a stage that belongs to a different route | `409 INVALID_STATE_TRANSITION`; nothing recorded |
| integration.IT63 | An approval is attempted on a `REJECTED` or `APPROVED` request | `409`; nothing recorded |
| integration.IT64 | Two approvers act on the same stage concurrently | Exactly one succeeds; the other receives `409`; one history row exists for the stage |

### Journey presentation

| ID | Scenario | Expected |
|---|---|---|
| integration.IT65 | Employee views a `STANDARD` journey | Manager Review and HR Validation applicable; Organisation-Level Approval `NOT_REQUIRED` |
| integration.IT66 | Manager views their own `MANAGER_TRANSFER` journey | Manager Review `NOT_REQUIRED`; HR Validation and Organisation-Level Approval applicable |
| integration.IT67 | HR user views their own `HR_TRANSFER` journey | HR Validation `NOT_REQUIRED`; Manager Review and Organisation-Level Approval applicable |
| integration.IT68 | Any completed journey | No stage left `PENDING`, `NOT_STARTED` or `FAILED`; no pending stakeholder action |

## Gate 2 Evidence

For every executed integration case record build/commit, related AC IDs, RED/GREEN evidence where
applicable, result, defect references, and reviewer outcome.

For the R2 cases, additionally record:

- the migration set applied (001–012) and whether the demo fixtures were included;
- which approval route each transfer scenario exercised;
- for every access-control case, the observed status **and** confirmation that the response body
  contained no field of the protected record;
- for IT17, the row count persisted and the number of HR mapping rows created.
