import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import { healthRouter } from './routes/health.routes.js';
import { notFound } from './middleware/notFound.js';
import { errorHandler } from './middleware/errorHandler.js';
import { db } from './db/pool.js';
import { XlsxEmployeeFileParser } from './features/employee-import/employee-file.parser.js';
import { PostgresEmployeeImportRepository } from './features/employee-import/employee-import.repository.js';
import { EmployeeImportService } from './features/employee-import/employee-import.service.js';
import { employeeImportAudit } from './features/employee-import/employee-import.audit.js';
import { createEmployeeImportRouter } from './features/employee-import/employee-import.routes.js';
import { PostgresEmployeeDirectoryRepository } from './features/employee-directory/employee-directory.repository.js';
import { EmployeeDirectoryService } from './features/employee-directory/employee-directory.service.js';
import { createEmployeeDirectoryRouter } from './features/employee-directory/employee-directory.routes.js';
import { PostgresTransferRequestRepository } from './features/transfer-request/transfer-request.repository.js';
import { TransferRequestService } from './features/transfer-request/transfer-request.service.js';
import { createTransferRequestRouter } from './features/transfer-request/transfer-request.routes.js';
import { PostgresApprovalRepository } from './features/transfer-approval/transfer-approval.repository.js';
import { TransferApprovalService } from './features/transfer-approval/transfer-approval.service.js';
import { createTransferApprovalRouter } from './features/transfer-approval/transfer-approval.routes.js';
import { PostgresOrchestrationRepository } from './features/transfer-orchestration/transfer-orchestration.repository.js';
import { TransferOrchestrationService } from './features/transfer-orchestration/transfer-orchestration.service.js';
import { createSimulatedAdapters } from './features/transfer-orchestration/transfer-orchestration.adapters.js';
import { createTransferOrchestrationRouter } from './features/transfer-orchestration/transfer-orchestration.routes.js';
import { PostgresStatusRepository } from './features/transfer-status/transfer-status.repository.js';
import { TransferStatusService } from './features/transfer-status/transfer-status.service.js';
import { createTransferStatusRouter } from './features/transfer-status/transfer-status.routes.js';
import { PostgresCompletionRepository } from './features/transfer-completion/transfer-completion.repository.js';
import { TransferCompletionService } from './features/transfer-completion/transfer-completion.service.js';
import { createTransferCompletionRouter } from './features/transfer-completion/transfer-completion.routes.js';
import { PostgresPortalSessionRepository } from './features/portal-session/portal-session.repository.js';
import { PortalSessionService } from './features/portal-session/portal-session.service.js';
import { mountPortalSessionAuth } from './features/portal-session/portal-session.mount.js';
import {
  requireEmployeeImportPermission,
  requireOrchestrationPermission,
  requirePortalIdentity
} from './middleware/portalAuth.js';

export const app = express();

app.disable('x-powered-by');
app.use(helmet());
app.use(
  cors({
    origin: env.CORS_ORIGIN,
    credentials: true
  })
);
app.use(express.json({ limit: '1mb' }));

// Identity comes either from the hosting portal's authentication adapter or, when the portal is
// absent, from portal session authentication. Nothing below this line knows which (ADR-0001).
mountPortalSessionAuth(app, {
  enabled: env.PORTAL_SESSION_AUTH_ENABLED,
  service: new PortalSessionService({
    repository: new PostgresPortalSessionRepository(db),
    sessionTtlHours: env.PORTAL_SESSION_TTL_HOURS
  }),
  secureCookie: env.PORTAL_SESSION_COOKIE_SECURE
});

app.use('/api/health', healthRouter);

const employeeImportService = new EmployeeImportService({
  parser: new XlsxEmployeeFileParser(env.EMPLOYEE_IMPORT_MAX_ROWS),
  repository: new PostgresEmployeeImportRepository(db),
  audit: employeeImportAudit
});
app.use('/api/v1/admin/employees', createEmployeeImportRouter(
  employeeImportService,
  [requirePortalIdentity, requireEmployeeImportPermission],
  env.EMPLOYEE_IMPORT_MAX_FILE_BYTES
));

// Employee organisational mapping. Authorisation is relationship-based and lives in the service, so
// the route needs an identity and nothing more: holding a portal account grants no employee data.
app.use('/api/v1/employees', createEmployeeDirectoryRouter(
  new EmployeeDirectoryService(new PostgresEmployeeDirectoryRepository(db)),
  [requirePortalIdentity]
));

const completionService = new TransferCompletionService(new PostgresCompletionRepository(db));

const orchestrationService = new TransferOrchestrationService({
  repository: new PostgresOrchestrationRepository(db),
  adapters: createSimulatedAdapters(),
  // Confirmation follows a committed completion state; it never decides completion itself.
  onCompleted: async (requestId) => {
    try {
      await completionService.initiateCompletionNotification(requestId);
    } catch (error) {
      // A notification problem must never roll back a successfully completed transfer.
      console.error('Completion notification could not be recorded', {
        requestId,
        name: error instanceof Error ? error.name : 'UnknownError'
      });
    }
  }
});

const approvalService = new TransferApprovalService({
  repository: new PostgresApprovalRepository(db),
  // Final HR approval makes the transfer eligible for downstream fulfilment (BUS-RULE-013).
  onApproved: async (requestId) => {
    try {
      await orchestrationService.start(requestId);
    } catch (error) {
      // Approval already committed; orchestration can be started again through API01.
      console.error('Downstream orchestration could not be started automatically', {
        requestId,
        name: error instanceof Error ? error.name : 'UnknownError'
      });
    }
  }
});

const transferRequestService = new TransferRequestService({
  repository: new PostgresTransferRequestRepository(db),
  // A committed submission immediately enters the approval workflow (approval Gate 1: workflow entry).
  onSubmitted: (requestId) => approvalService.routeSubmittedRequest(requestId)
});

app.use('/api/v1/internal-transfers', createTransferRequestRouter(transferRequestService, [requirePortalIdentity]));
app.use('/api/v1/internal-transfers', createTransferApprovalRouter(approvalService, [requirePortalIdentity]));
app.use('/api/v1/internal-transfers', createTransferOrchestrationRouter(orchestrationService, [
  requirePortalIdentity,
  requireOrchestrationPermission
]));
app.use('/api/v1/internal-transfers', createTransferStatusRouter(
  new TransferStatusService(new PostgresStatusRepository(db)),
  [requirePortalIdentity]
));
app.use('/api/v1/internal-transfers', createTransferCompletionRouter(
  completionService,
  [requirePortalIdentity],
  [requirePortalIdentity, requireOrchestrationPermission]
));

app.use(notFound);
app.use(errorHandler);
