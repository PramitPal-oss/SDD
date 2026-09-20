import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ApprovalPage } from './features/transfer-approval/ApprovalPage';

const pending = [{
  requestId: 'TRF-000001',
  employeeName: 'Asha Rao',
  approvalRoute: 'STANDARD',
  proposedDepartment: 'Finance',
  proposedLocation: 'Bengaluru',
  proposedRole: 'Analyst',
  effectiveDate: '2999-10-01',
  requestStatus: 'PENDING_MANAGER_APPROVAL',
  pendingWith: 'MANAGER'
}];

const approvalView = {
  requestId: 'TRF-000001',
  approvalRoute: 'STANDARD',
  employee: {
    employeeId: 'E001', name: 'Asha Rao', currentDepartment: 'Engineering',
    currentLocation: 'Kolkata', currentRole: 'Software Engineer',
    currentManager: 'Vikram Sen', assignedHr: 'Meera Iyer'
  },
  proposedTransfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01', reason: 'Career growth' },
  requestStatus: 'PENDING_MANAGER_APPROVAL',
  pendingWith: 'MANAGER',
  managerApprovalCompleted: false,
  hrApprovalCompleted: false,
  history: []
};

/** A manager's own transfer: HR validates it, then the organisation-level authority approves. */
const managerTransferView = {
  ...approvalView,
  approvalRoute: 'MANAGER_TRANSFER',
  requestStatus: 'PENDING_HR_APPROVAL',
  pendingWith: 'HR'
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

  it('reports the completed chain when the last approver leaves nobody pending', async () => {
    // The final approver returns pendingWith: null, which must not reach the banner as "null".
    const { approveRequest } = renderPage({
      approveRequest: vi.fn().mockResolvedValue({ requestStatus: 'APPROVED', pendingWith: null })
    });
    await openRequest();
    await userEvent.click(await screen.findByRole('button', { name: /^approve$/i }));
    await waitFor(() => expect(approveRequest).toHaveBeenCalled());
    const banner = await screen.findByRole('alert');
    expect(banner).toHaveTextContent(/fully approved/i);
    expect(banner).not.toHaveTextContent(/null/i);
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

/**
 * transfer-approval-workflow.T32 — the approver-facing context added by revision R2.
 *
 * An approver on an escalated route needs to know why the request reached them, and the
 * organisational mapping of the employee they are judging.
 */
describe('transfer-approval-workflow.T32 approval route context', () => {
  it('UT02 — labels the approval route in the queue and on the opened request', async () => {
    renderPage();
    expect(await screen.findByText('Employee transfer')).toBeInTheDocument();
    await openRequest();
    expect(
      await screen.findByText(/manager confirmation, then HR validation/i)
    ).toBeInTheDocument();
  });

  it('UT21 — explains an escalated route to its approver', async () => {
    renderPage({
      loadPendingApprovals: vi.fn().mockResolvedValue([
        { ...pending[0], approvalRoute: 'MANAGER_TRANSFER', requestStatus: 'PENDING_HR_APPROVAL', pendingWith: 'HR' }
      ]),
      loadApprovalView: vi.fn().mockResolvedValue(managerTransferView)
    });
    expect(await screen.findByText('Manager transfer')).toBeInTheDocument();
    await openRequest();
    expect(
      await screen.findByText(/HR validation, then organisation-level approval/i)
    ).toBeInTheDocument();
  });

  it('UT02 — shows the employee organisational mapping the decision needs', async () => {
    renderPage();
    await openRequest();
    expect(await screen.findByText('Vikram Sen')).toBeInTheDocument();
    expect(screen.getByText('Meera Iyer')).toBeInTheDocument();
  });

  it('shows which earlier stage has already been decided on an escalated route', async () => {
    renderPage({
      loadApprovalView: vi.fn().mockResolvedValue({
        ...managerTransferView,
        requestStatus: 'PENDING_CRO_APPROVAL',
        pendingWith: 'CRO',
        hrApprovalCompleted: true
      })
    });
    await openRequest();
    // Exact text, so the detail label is matched and not the route sentence that also mentions it.
    expect(await screen.findByText('HR validation')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });
});