import type { RequestHandler } from 'express';

export interface PortalIdentity {
  userId: string;
  permissions: string[];
  /** Organisational roles held by the signed-in user, where the identity source supplies them. */
  roles?: string[];
  employeeId?: string;
  displayName?: string;
}

declare global {
  namespace Express { interface Request { portalIdentity?: PortalIdentity } }
}

// The request identity is populated either by the hosting portal's authentication adapter or, when
// the portal is absent, by portal session authentication (ADR-0001). There is deliberately no
// header-based path: no request header can assert an identity in any environment.
//
// This feature remains deny-by-default when an upstream identity is absent.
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
