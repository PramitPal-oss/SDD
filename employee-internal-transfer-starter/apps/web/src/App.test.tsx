import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { App } from './App';
import { SessionProvider } from './features/auth/SessionProvider';
import type { SignedInUser } from './features/auth/authApi';

vi.mock('./features/transfer-request/transferRequestApi', () => ({
  loadTransferOptions: vi.fn().mockResolvedValue({
    departments: [], locations: [], jobPositions: [],
    currentAssignment: {
      departmentId: '', locationId: '', jobPositionId: '', employeeId: '', employeeName: '',
      departmentName: '', locationName: '', jobPositionName: '', reportingManagerName: null,
      assignedHrName: null, assignedHrvpName: null, employmentStatus: ''
    }
  }),
  submitTransferRequest: vi.fn()
}));
vi.mock('./features/transfer-status/transferStatusApi', () => ({
  loadTransferRequests: vi.fn().mockResolvedValue([]),
  loadTransferStatus: vi.fn()
}));
vi.mock('./features/transfer-approval/approvalApi', () => ({
  loadPendingApprovals: vi.fn().mockResolvedValue([]),
  loadApprovalView: vi.fn(),
  approveRequest: vi.fn(),
  rejectRequest: vi.fn()
}));
vi.mock('./features/employee-import/employeeImportApi', () => ({
  importEmployees: vi.fn(),
  downloadEmployeeImportTemplate: vi.fn()
}));

// A vi.mock factory is hoisted above the module body, so it cannot close over a variable declared
// here; the accounts are therefore built inside the factory.
vi.mock('./features/auth/authApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./features/auth/authApi')>()),
  searchPortalAccounts: vi.fn().mockResolvedValue({
    accounts: [
      { portalUserId: 'local-employee', displayName: 'Asha Rao', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' },
      { portalUserId: 'local-super-admin', displayName: 'Priya Nair', roles: ['SUPER_ADMIN'], primaryRoleLabel: 'Super Administrator' }
    ],
    total: 2,
    truncated: false
  })
}));

const employee: SignedInUser = {
  portalUserId: 'local-employee',
  displayName: 'Asha Rao',
  roles: ['EMPLOYEE'],
  permissions: ['transfer.request']
};

const manager: SignedInUser = {
  portalUserId: 'local-manager',
  displayName: 'Vikram Sen',
  roles: ['MANAGER'],
  permissions: ['transfer.approve.manager']
};

const superAdmin: SignedInUser = {
  portalUserId: 'local-super-admin',
  displayName: 'Priya Nair',
  roles: ['SUPER_ADMIN'],
  permissions: ['employee.import', 'transfer.orchestrate']
};

function renderApp(overrides: {
  loadSession?: () => Promise<SignedInUser | null>;
  signIn?: (portalUserId: string) => Promise<SignedInUser>;
  signOut?: () => Promise<void>;
} = {}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider
        loadSession={overrides.loadSession ?? (() => Promise.resolve(null))}
        signIn={overrides.signIn ?? (() => Promise.resolve(employee))}
        signOut={overrides.signOut ?? (() => Promise.resolve())}
      >
        <App />
      </SessionProvider>
    </QueryClientProvider>
  );
}

describe('portal-authentication.T14/T15 application shell', () => {
  // portal-authentication.UT22 / TC-UI-01
  it('shows the sign-in screen and no journey screen when unauthenticated', async () => {
    renderApp();

    expect(await screen.findByRole('heading', { name: /sign in/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /request an internal transfer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /employee data import/i })).not.toBeInTheDocument();
  });

  // portal-authentication.TC-UI-11 — the screen must not imply a credential check happened.
  it('states that no credential check is performed', async () => {
    renderApp();

    expect(await screen.findByText(/no password is checked here/i)).toBeInTheDocument();
  });

  // portal-authentication.UT23 / TC-UI-02 / TC-UI-03 / TC-UI-04
  it('signs a selected portal user in and opens their portal', async () => {
    const signIn = vi.fn().mockResolvedValue(employee);
    renderApp({ signIn });

    expect(await screen.findByRole('button', { name: /sign in/i })).toBeDisabled();

    await userEvent.click(await screen.findByRole('combobox', { name: /portal user/i }));
    await userEvent.click(await screen.findByRole('option', { name: /asha rao — employee/i }));
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('heading', { name: /request an internal transfer/i })).toBeInTheDocument();
    // TanStack Query passes a mutation context as a second argument; only the identifier matters.
    expect(signIn.mock.calls[0][0]).toBe('local-employee');
  });

  // portal-authentication.UT24 / TC-UI-05
  it('keeps the user on the sign-in screen when sign-in is refused', async () => {
    const signIn = vi.fn().mockRejectedValue({ response: { status: 401 } });
    renderApp({ signIn });

    await userEvent.click(await screen.findByRole('combobox', { name: /portal user/i }));
    await userEvent.click(await screen.findByRole('option', { name: /asha rao — employee/i }));
    await userEvent.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/sign-in failed/i);
    expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument();
  });

  // portal-authentication.UT25 / TC-UI-07
  it('displays who is signed in and the role they are acting under', async () => {
    renderApp({ loadSession: () => Promise.resolve(employee) });

    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
    expect(screen.getByText('Employee')).toBeInTheDocument();
  });

  // portal-authentication.UT27 / TC-UI-09
  it('offers an employee only their own journey screens', async () => {
    renderApp({ loadSession: () => Promise.resolve(employee) });

    expect(await screen.findByRole('button', { name: /request a transfer/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /my transfer progress/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /employee import/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^approvals$/i })).not.toBeInTheDocument();
  });

  // portal-authentication.UT28
  it('offers a manager approvals only', async () => {
    renderApp({ loadSession: () => Promise.resolve(manager) });

    expect(await screen.findByRole('heading', { name: /internal transfer approvals/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /request a transfer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /employee import/i })).not.toBeInTheDocument();
  });

  // portal-authentication.UT29 — the Super Administrator boundary, as the interface expresses it.
  it('offers a super administrator employee import and no transfer journey', async () => {
    renderApp({ loadSession: () => Promise.resolve(superAdmin) });

    expect(await screen.findByRole('heading', { name: /employee data import/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /request a transfer/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /my transfer progress/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^approvals$/i })).not.toBeInTheDocument();
  });

  it('navigates between the screens a role permits', async () => {
    renderApp({ loadSession: () => Promise.resolve(employee) });

    expect(await screen.findByRole('heading', { name: /request an internal transfer/i })).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: /my transfer progress/i }));
    expect(await screen.findByRole('heading', { name: /transfer progress/i })).toBeInTheDocument();
  });

  // portal-authentication.UT26 / TC-UI-08
  it('returns to the sign-in screen on sign out', async () => {
    const signOut = vi.fn().mockResolvedValue(undefined);
    renderApp({ loadSession: () => Promise.resolve(employee), signOut });

    await screen.findByRole('heading', { name: /request an internal transfer/i });
    await userEvent.click(screen.getByRole('button', { name: /sign out/i }));

    await waitFor(() => expect(screen.getByRole('heading', { name: /sign in/i })).toBeInTheDocument());
    expect(signOut).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Asha Rao')).not.toBeInTheDocument();
  });
});
