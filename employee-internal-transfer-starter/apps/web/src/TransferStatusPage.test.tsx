import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransferStatusPage } from './features/transfer-status/TransferStatusPage';

const requests = [{
  requestId: 'TRF-000001',
  proposedDepartment: 'Finance',
  proposedLocation: 'Bengaluru',
  proposedRole: 'Analyst',
  effectiveDate: '2999-10-01',
  overallStatus: 'PENDING_HR_APPROVAL'
}];

const statusView = {
  requestId: 'TRF-000001',
  overallStatus: 'PENDING_HR_APPROVAL',
  pendingActions: [{ stakeholder: 'HR', action: 'Validate transfer eligibility', status: 'PENDING' }],
  stages: [
    { stage: 'REQUEST_SUBMITTED', status: 'COMPLETED' },
    { stage: 'MANAGER_REVIEW', status: 'COMPLETED' },
    { stage: 'HR_VALIDATION', status: 'PENDING' },
    { stage: 'PAYROLL_UPDATE', status: 'NOT_REQUIRED' },
    { stage: 'IT_ACCESS_UPDATE', status: 'NOT_STARTED' },
    { stage: 'TRANSFER_COMPLETED', status: 'NOT_STARTED' }
  ]
};

function renderPage(overrides: Record<string, unknown> = {}) {
  const props = {
    loadRequests: vi.fn().mockResolvedValue(requests),
    loadStatus: vi.fn().mockResolvedValue(statusView),
    ...overrides
  };
  render(<TransferStatusPage {...(props as Parameters<typeof TransferStatusPage>[0])} />);
  return props;
}

describe('transfer-status-tracking.T15/T16/T17 employee progress view', () => {
  it('UT01 — lists the employee’s transfer requests with their status', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /view TRF-000001/i })).toBeInTheDocument();
    expect(screen.getByText(/Finance/)).toBeInTheDocument();
    expect(screen.getByText(/Awaiting HR validation/i)).toBeInTheDocument();
  });

  it('UT03/UT05 — shows the journey with completed, pending and not-started stages', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    expect(await screen.findByText('Manager review')).toBeInTheDocument();
    expect(screen.getByText('HR validation')).toBeInTheDocument();
    expect(screen.getAllByText('Not started').length).toBeGreaterThanOrEqual(1);
    const completed = screen.getAllByText(/^Completed$/i);
    expect(completed.length).toBeGreaterThanOrEqual(2);
  });

  it('UT11 — marks a non-applicable stage as not required', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    expect(await screen.findByText(/Not required/i)).toBeInTheDocument();
  });

  it('UT04/UT05 — names the stakeholder currently holding the action', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    expect(await screen.findByText(/Validate transfer eligibility/i)).toBeInTheDocument();
    expect(screen.getAllByText(/HR/).length).toBeGreaterThan(0);
  });

  it('UT10 — a completed journey shows no outstanding action', async () => {
    renderPage({
      loadStatus: vi.fn().mockResolvedValue({
        ...statusView,
        overallStatus: 'COMPLETED',
        pendingActions: [],
        stages: [{ stage: 'TRANSFER_COMPLETED', status: 'COMPLETED' }]
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    expect(await screen.findByText(/no outstanding actions/i)).toBeInTheDocument();
  });

  it('UT08 — a rejected request is clearly represented', async () => {
    renderPage({
      loadStatus: vi.fn().mockResolvedValue({
        ...statusView, overallStatus: 'REJECTED', pendingActions: []
      })
    });
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    expect(await screen.findByText(/Transfer rejected/i)).toBeInTheDocument();
  });

  it('UT13 — offers no action that could change the workflow', async () => {
    renderPage();
    await userEvent.click(await screen.findByRole('button', { name: /view TRF-000001/i }));
    await screen.findByText(/Manager review/i);
    expect(screen.queryByRole('button', { name: /approve|reject|cancel|withdraw/i })).not.toBeInTheDocument();
  });

  it('shows an empty state when the employee has no requests', async () => {
    renderPage({ loadRequests: vi.fn().mockResolvedValue([]) });
    expect(await screen.findByText(/no internal transfer requests yet/i)).toBeInTheDocument();
  });

  it('reports a controlled failure without leaking technical detail', async () => {
    renderPage({ loadRequests: vi.fn().mockRejectedValue(new Error('relation does not exist')) });
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(screen.queryByText(/relation does not exist/i)).not.toBeInTheDocument();
  });
});
