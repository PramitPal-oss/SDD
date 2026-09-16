import type { RequestHandler } from 'express';

export interface PortalIdentity { userId: string; permissions: string[] }

declare global {
  namespace Express { interface Request { portalIdentity?: PortalIdentity } }
}

export function createDevelopmentPortalIdentity(
  enabled: boolean,
  userId: string,
  permissions: string[]
): RequestHandler {
  return (req, _res, next) => {
    if (enabled && !req.portalIdentity) {
      // Local demo only: lets one developer walk the employee, manager and HR steps of the journey.
      // Reachable solely when NODE_ENV=development and DEV_AUTH_ENABLED=true; never in an integrated
      // environment, where the portal's authentication adapter populates req.portalIdentity instead.
      const requested = req.header('x-dev-user');
      req.portalIdentity = { userId: requested?.trim() || userId, permissions };
    }
    next();
  };
}

// The hosting portal's authentication adapter sets req.portalIdentity after it verifies the session.
// This feature remains deny-by-default when that upstream identity is absent.
export const requirePortalIdentity: RequestHandler = (req, res, next) => {
  if (!req.portalIdentity) {
    res.status(401).json({ success: false, error: 'UNAUTHENTICATED', message: 'Authentication is required.' });
    return;
  }
  next();
};

export const requireEmployeeImportPermission: RequestHandler = (req, res, next) => {
  if (!req.portalIdentity?.permissions.includes('employee.import')) {
    res.status(403).json({ success: false, error: 'FORBIDDEN', message: 'You are not authorised to import employee data.' });
    return;
  }
  next();
};

// Starting downstream processing and recording activity outcomes are privileged operational actions.
export const requireOrchestrationPermission: RequestHandler = (req, res, next) => {
  if (!req.portalIdentity?.permissions.includes('transfer.orchestrate')) {
    res.status(403).json({ code: 'FORBIDDEN', message: 'Not authorised to initiate transfer processing' });
    return;
  }
  next();
};
