import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalPage } from './features/transfer-approval/ApprovalPage';

const pending = [{
  requestId: 'TRF-000001',
  employeeName: 'Asha Rao',
  proposedDepartment: 'Finance',
  proposedLocation: 'Bengaluru',
  proposedRole: 'Analyst',
  effectiveDate: '2999-10-01',
  requestStatus: 'PENDING_MANAGER_APPROVAL',
  pendingWith: 'MANAGER'
}];

const approvalView = {
  requestId: 'TRF-000001',
  employee: { employeeId: 'E001', name: 'Asha Rao', currentDepartment: 'Engineering', currentLocation: 'Kolkata', currentRole: 'Software Engineer' },
  proposedTransfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01', reason: 'Career growth' },
  requestStatus: 'PENDING_MANAGER_APPROVAL',
  pendingWith: 'MANAGER',
  managerApprovalCompleted: false
};

function renderPage(overrides: Record<string, unknown> = {}) {
  const props = {
    loadPendingApprovals: vi.fn().mockResolvedValue(pending),
    loadApprovalView: vi.fn().mockResolvedValue(approvalView),
    approveRequest: vi.fn().mockResolvedValue({ requestStatus: 'PENDING_HR_APPROVAL', pendingWith: 'HR' }),
    rejectRequest: vi.fn().mockResolvedValue({ requestStatus: 'REJECTED', pendingWith: null }),
    ...overrides
  };
  render(<ApprovalPage {...(props as Parameters<typeof ApprovalPage>[0])} />);
  return props;
}

async function openRequest() {
  await userEvent.click(await screen.findByRole('button', { name: /review TRF-000001/i }));
}

describe('transfer-approval-workflow.T17/T18/T19 approval experience', () => {
  it('lists requests pending the approver’s action', async () => {
    renderPage();
    expect(await screen.findByRole('button', { name: /review TRF-000001/i })).toBeInTheDocument();
    expect(screen.getByText(/Asha Rao/)).toBeInTheDocument();
  });

  it('UT02 — shows current and proposed details plus the employee reason', async () => {
    renderPage();
    await openRequest();
    expect(await screen.findByText(/Software Engineer/)).toBeInTheDocument();
    expect(screen.getByText(/Kolkata/)).toBeInTheDocument();
    expect(screen.getByText(/Analyst/)).toBeInTheDocument();
    expect(screen.getByText(/Career growth/)).toBeInTheDocument();
  });

  it('UT03 — approves and reports the new pending stakeholder', async () => {
    const { approveRequest } = renderPage();
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    await waitFor(() => expect(approveRequest).toHaveBeenCalledWith('TRF-000001', undefined));
    expect(await screen.findByRole('alert')).toHaveTextContent(/now pending with HR/i);
  });

  it('UT05 — requires a comment before rejection is sent', async () => {
    const { rejectRequest } = renderPage();
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^reject$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/comment is required/i);
    expect(rejectRequest).not.toHaveBeenCalled();
  });

  it('UT04 — rejects with a comment', async () => {
    const { rejectRequest } = renderPage();
    await openRequest();
    await userEvent.type(await screen.findByLabelText(/decision comment/i), 'Team capacity');
    await userEvent.click(screen.getByRole('button', { name: /^reject$/i }));
    await waitFor(() => expect(rejectRequest).toHaveBeenCalledWith('TRF-000001', 'Team capacity'));
    expect(await screen.findByRole('alert')).toHaveTextContent(/rejected/i);
  });

  it('UT10 — explains a stale decision and refreshes', async () => {
    const approveRequest = vi.fn().mockRejectedValue({
      response: { status: 409, data: { message: 'Request is not available for approval' } }
    });
    const { loadPendingApprovals } = renderPage({ approveRequest });
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not available for approval/i);
    await waitFor(() => expect(loadPendingApprovals).toHaveBeenCalledTimes(2));
  });

  it('UT09 — shows a controlled message when authorisation is denied', async () => {
    const approveRequest = vi.fn().mockRejectedValue({
      response: { status: 403, data: { message: 'You are not authorised to approve this request' } }
    });
    renderPage({ approveRequest });
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/not authorised/i);
  });

  it('prevents duplicate clicks while a decision is in flight', async () => {
    let resolveApprove!: (value: unknown) => void;
    const approveRequest = vi.fn(() => new Promise((resolve) => { resolveApprove = resolve; }));
    renderPage({ approveRequest });
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    expect(screen.getByRole('button', { name: /submitting/i })).toBeDisabled();
    resolveApprove({ requestStatus: 'PENDING_HR_APPROVAL', pendingWith: 'HR' });
    await waitFor(() => expect(approveRequest).toHaveBeenCalledTimes(1));
  });

  it('shows an empty state when nothing is pending', async () => {
    renderPage({ loadPendingApprovals: vi.fn().mockResolvedValue([]) });
    expect(await screen.findByText(/no transfer requests are waiting/i)).toBeInTheDocument();
  });
});
