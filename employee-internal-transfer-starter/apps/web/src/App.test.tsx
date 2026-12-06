import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { App } from './App';
import { SessionProvider } from './features/auth/SessionProvider';

vi.mock('./features/auth/authApi', async (orig) => ({
  ...(await orig<typeof import('./features/auth/authApi')>()),
  searchAccounts: async () => ({ items: [{ userId: 'user-e1', displayName: 'Asha Rao', employeeCode: 'E1', department: 'Data Labs', roles: [] }], total: 1 })
}));

const wrap = (loadSession: () => Promise<null | { userId: string; employeeCode: string; displayName: string; capabilities: ['EMPLOYEE'] }>) => (
  <QueryClientProvider client={new QueryClient()}>
    <SessionProvider loadSession={loadSession}><MemoryRouter><App /></MemoryRouter></SessionProvider>
  </QueryClientProvider>
);

describe('App', () => {
  it('shows the sign-in list when nobody is signed in', async () => {
    render(wrap(async () => null));
    expect(await screen.findByText('Asha Rao')).toBeInTheDocument();
  });

  it('shows only the employee menu to a plain employee', async () => {
    render(wrap(async () => ({ userId: 'user-e1', employeeCode: 'E1', displayName: 'Asha Rao', capabilities: ['EMPLOYEE'] })));
    expect(await screen.findByRole('link', { name: 'Job openings' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Approvals' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });
});
