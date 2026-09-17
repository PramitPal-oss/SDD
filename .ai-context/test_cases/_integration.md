# Integration Test Cases: Employee Internal Transfer Journey

## Precondition — signed-in actor

Every scenario below assumes the acting user has signed in and holds the role the step requires
(`.ai-context/test_cases/portal-authentication.test_cases.md`). Switching actor means signing out
and signing in as the next portal user, not changing a request header.

Employee data import is performed by the `SUPER_ADMIN` actor only; the Employee, Manager and HR
actors receive `403` from the import API.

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

## Gate 2 Evidence
For every executed integration case record build/commit, related AC IDs, RED/GREEN evidence where applicable, result, defect references, and reviewer outcome.
