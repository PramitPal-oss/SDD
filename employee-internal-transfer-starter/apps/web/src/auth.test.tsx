import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LoginPage } from './features/auth/LoginPage';
import { SessionProvider, useSession } from './features/auth/SessionProvider';
import { navigationFor, primaryRoleLabel } from './features/auth/roles';
import type { PortalAccount, SignedInUser } from './features/auth/authApi';

const ACCOUNTS: PortalAccount[] = [
  { portalUserId: 'local-employee', displayName: 'Asha Rao', roles: ['EMPLOYEE'], primaryRoleLabel: 'Employee' },
  { portalUserId: 'local-manager', displayName: 'Vikram Sen', roles: ['EMPLOYEE', 'MANAGER'], primaryRoleLabel: 'Manager' },
  { portalUserId: 'local-super-admin', displayName: 'Priya Nair', roles: ['SUPER_ADMIN'], primaryRoleLabel: 'Super Administrator' }
];

/**
 * The sign-in list is searched on the server, so the stub filters the way the API does and reports
 * the total — which is what lets the screen say a list is truncated.
 */
const accountPage = (search = '') => {
  const matches = ACCOUNTS.filter((account) =>
    account.displayName.toLowerCase().includes(search.toLowerCase())
  );
  return Promise.resolve({ accounts: matches, total: matches.length, truncated: false });
};

const employee: SignedInUser = {
  portalUserId: 'local-employee',
  displayName: 'Asha Rao',
  roles: ['EMPLOYEE'],
  permissions: ['transfer.request']
};

function withSession(
  ui: React.ReactNode,
  overrides: {
    loadSession?: () => Promise<SignedInUser | null>;
    signIn?: (portalUserId: string) => Promise<SignedInUser>;
    signOut?: () => Promise<void>;
  } = {}
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={queryClient}>
      <SessionProvider
        loadSession={overrides.loadSession ?? (() => Promise.resolve(null))}
        signIn={overrides.signIn ?? (() => Promise.resolve(employee))}
        signOut={overrides.signOut ?? (() => Promise.resolve())}
      >
        {ui}
      </SessionProvider>
    </QueryClientProvider>
  );
}

describe('portal-authentication.T14 sign-in screen', () => {
  // portal-authentication.TC-UI-02
  it('lists each selectable portal user with their role', async () => {
    withSession(<LoginPage searchAccounts={accountPage} />);

    await userEvent.click(await screen.findByRole('combobox', { name: /portal user/i }));

    expect(await screen.findByRole('option', { name: /asha rao — employee/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /vikram sen — manager/i })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /priya nair — super administrator/i })).toBeInTheDocument();
  });

  // portal-authentication.TC-UI-03
  it('does not sign in until a portal user is chosen', async () => {
    const signIn = vi.fn().mockResolvedValue(employee);
    withSession(<LoginPage searchAccounts={accountPage} />, { signIn });

    const button = await screen.findByRole('button', { name: /^sign in$/i });
    expect(button).toBeDisabled();

    await userEvent.click(button);
    expect(signIn).not.toHaveBeenCalled();
  });

  it('shows the roles of the chosen portal user before signing in', async () => {
    withSession(<LoginPage searchAccounts={accountPage} />);

    await userEvent.click(await screen.findByRole('combobox', { name: /portal user/i }));
    await userEvent.click(await screen.findByRole('option', { name: /priya nair/i }));

    expect(await screen.findByText('SUPER_ADMIN')).toBeInTheDocument();
  });

  // portal-authentication.TC-UI-06
  it('reports a controlled failure when portal users cannot be loaded', async () => {
    withSession(
      <LoginPage searchAccounts={() => Promise.reject(new Error('pg connection refused'))} />
    );

    expect(await screen.findByRole('alert')).toHaveTextContent(/portal users could not be loaded/i);
    expect(screen.queryByText(/pg connection refused/i)).not.toBeInTheDocument();
  });
});

function SessionProbe() {
  const { user, status } = useSession();
  return (
    <div>
      <span data-testid="status">{status}</span>
      <span data-testid="user">{user ? user.displayName : 'anonymous'}</span>
    </div>
  );
}

describe('portal-authentication.T14 session state', () => {
  it('reports the pending state before the session is known', async () => {
    withSession(<SessionProbe />, {
      loadSession: () => new Promise(() => {}) // never settles
    });

    expect(screen.getByTestId('status')).toHaveTextContent('pending');
  });

  it('reports no user when the caller is not signed in', async () => {
    withSession(<SessionProbe />, { loadSession: () => Promise.resolve(null) });

    await waitFor(() => expect(screen.getByTestId('status')).toHaveTextContent('ready'));
    expect(screen.getByTestId('user')).toHaveTextContent('anonymous');
  });

  it('reports the signed-in user when a session exists', async () => {
    withSession(<SessionProbe />, { loadSession: () => Promise.resolve(employee) });

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('Asha Rao'));
  });

  // portal-authentication.TC-UI-08 — a failed sign-out must not strand the user signed in.
  function SignOutProbe() {
    const { user, signOut } = useSession();
    return (
      <div>
        <span data-testid="user">{user ? user.displayName : 'anonymous'}</span>
        <button type="button" onClick={() => void signOut().catch(() => {})}>leave</button>
      </div>
    );
  }

  it('ends the local session even when sign-out fails', async () => {
    withSession(<SignOutProbe />, {
      loadSession: () => Promise.resolve(employee),
      signOut: () => Promise.reject(new Error('network down'))
    });

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('Asha Rao'));
    await userEvent.click(screen.getByRole('button', { name: /leave/i }));

    await waitFor(() => expect(screen.getByTestId('user')).toHaveTextContent('anonymous'));
  });
});

describe('portal-authentication.T15 role mapping', () => {
  // portal-authentication.UT27 / UT28 / UT29
  // Every recognised role also reaches 'people': the employee-details screen shows the viewer their
  // own organisational mapping, and the server decides whose other records they may open.
  it.each([
    [['EMPLOYEE'], ['request', 'progress', 'people']],
    [['MANAGER'], ['approvals', 'people']],
    [['HR'], ['approvals', 'people']],
    [['HRVP'], ['approvals', 'people']],
    [['CRO'], ['approvals', 'people']],
    [['SUPER_ADMIN'], ['import', 'people']],
    [['EMPLOYEE', 'MANAGER'], ['request', 'progress', 'approvals', 'people']]
  ])('maps roles %j to screens %j', (roles, expected) => {
    expect(navigationFor(roles).map((item) => item.view)).toEqual(expected);
  });

  it('offers no screen to a user holding no recognised role', () => {
    expect(navigationFor([])).toEqual([]);
    expect(navigationFor(['UNKNOWN_ROLE'])).toEqual([]);
  });

  it('describes a multi-role user by their most specific role', () => {
    expect(primaryRoleLabel(['EMPLOYEE', 'MANAGER'])).toBe('Manager');
    expect(primaryRoleLabel(['EMPLOYEE', 'HR'])).toBe('Human Resources');
    expect(primaryRoleLabel(['SUPER_ADMIN'])).toBe('Super Administrator');
    expect(primaryRoleLabel(['EMPLOYEE'])).toBe('Employee');
    expect(primaryRoleLabel(['EMPLOYEE', 'HRVP'])).toBe('HR Vice President');
    expect(primaryRoleLabel(['CRO'])).toBe('Chief Resourcing Officer');
  });
});

