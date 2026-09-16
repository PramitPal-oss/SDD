import { useState } from 'react';
import { EmployeeImportPage } from './features/employee-import/EmployeeImportPage';
import { TransferRequestPage } from './features/transfer-request/TransferRequestPage';
import { ApprovalPage } from './features/transfer-approval/ApprovalPage';
import { TransferStatusPage } from './features/transfer-status/TransferStatusPage';
import { TransferConfirmationPage } from './features/transfer-completion/TransferConfirmationPage';
import { DEMO_IDENTITIES, demoAuthEnabled, getDemoIdentity, setDemoIdentity } from './features/demo/demoIdentity';

declare global {
  interface Window { portalIdentity?: { permissions?: string[] } }
}

type View = 'request' | 'progress' | 'approvals' | 'confirmation' | 'import';

const VIEW_LABELS: Array<{ view: View; label: string }> = [
  { view: 'request', label: 'Request a transfer' },
  { view: 'progress', label: 'My transfer progress' },
  { view: 'approvals', label: 'Approvals' },
  { view: 'import', label: 'Employee import' }
];

export function App() {
  const [view, setView] = useState<View>('request');
  const [completedRequestId, setCompletedRequestId] = useState<string | null>(null);
  const [identity, setIdentity] = useState(getDemoIdentity);

  // Frontend visibility is a usability aid only; the backend re-checks every permission.
  const importAuthorised = window.portalIdentity
    ? window.portalIdentity.permissions?.includes('employee.import') ?? false
    : import.meta.env.DEV && import.meta.env.VITE_DEV_AUTH_ENABLED === 'true';

  return (
    <main className="shell">
      <div className="layout">
        {demoAuthEnabled() && (
          <div className="demo-bar">
            <label htmlFor="demo-identity">Demo: acting as</label>
            <select
              id="demo-identity"
              value={identity}
              onChange={(event) => {
                setDemoIdentity(event.target.value);
                setIdentity(event.target.value);
              }}
            >
              {DEMO_IDENTITIES.map((option) => (
                <option key={option.id} value={option.id}>{option.label}</option>
              ))}
            </select>
          </div>
        )}

        <nav className="nav" aria-label="Internal transfer navigation">
          {VIEW_LABELS.map((item) => (
            <button
              key={item.view}
              type="button"
              className={view === item.view ? 'nav-item active' : 'nav-item'}
              aria-current={view === item.view ? 'page' : undefined}
              onClick={() => setView(item.view)}
            >
              {item.label}
            </button>
          ))}
        </nav>

        {/* Keying on the identity remounts the active view so it reloads as the selected actor. */}
        <div key={identity}>
          {view === 'request' && (
            <TransferRequestPage
              onSubmitted={() => setView('progress')}
            />
          )}
          {view === 'progress' && (
            <TransferStatusPage
              onViewConfirmation={(requestId) => { setCompletedRequestId(requestId); setView('confirmation'); }}
            />
          )}
          {view === 'approvals' && <ApprovalPage />}
          {view === 'confirmation' && completedRequestId && (
            <TransferConfirmationPage requestId={completedRequestId} />
          )}
          {view === 'import' && <EmployeeImportPage authorised={importAuthorised} />}
        </div>
      </div>
    </main>
  );
}
