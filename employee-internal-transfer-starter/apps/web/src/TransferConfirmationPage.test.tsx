import { render, screen } from '@testing-library/react';
import { TransferConfirmationPage } from './features/transfer-completion/TransferConfirmationPage';

const confirmation = {
  requestId: 'TRF-000001',
  status: 'COMPLETED',
  transfer: { department: 'Finance', location: 'Bengaluru', role: 'Analyst', effectiveDate: '2999-10-01' },
  completedAt: '2026-09-16T12:00:00.000Z'
};

function renderPage(overrides: Record<string, unknown> = {}) {
  const props = {
    requestId: 'TRF-000001',
    loadConfirmation: vi.fn().mockResolvedValue(confirmation),
    ...overrides
  };
  render(<TransferConfirmationPage {...(props as Parameters<typeof TransferConfirmationPage>[0])} />);
  return props;
}

describe('transfer-completion-notification.T13/T14 confirmation experience', () => {
  it('UT04 — shows the transfer as completed', async () => {
    renderPage();
    expect(await screen.findByText(/transfer completed/i)).toBeInTheDocument();
    expect(screen.getByText(/TRF-000001/)).toBeInTheDocument();
  });

  it('UT06 — shows the approved department, location, role and effective date', async () => {
    renderPage();
    expect(await screen.findByText(/Finance/)).toBeInTheDocument();
    expect(screen.getByText(/Bengaluru/)).toBeInTheDocument();
    expect(screen.getByText(/Analyst/)).toBeInTheDocument();
    expect(screen.getByText(/2999-10-01/)).toBeInTheDocument();
  });

  it('shows a loading state before the confirmation arrives', () => {
    renderPage({ loadConfirmation: vi.fn(() => new Promise(() => {})) });
    expect(screen.getByText(/loading/i)).toBeInTheDocument();
  });

  it('UT03 — explains that an incomplete transfer has no confirmation yet', async () => {
    renderPage({
      loadConfirmation: vi.fn().mockRejectedValue({
        response: { status: 409, data: { message: 'Transfer is not yet completed' } }
      })
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not yet completed/i);
    expect(screen.queryByText(/Finance/)).not.toBeInTheDocument();
  });

  it('UT10 — exposes nothing when access is denied', async () => {
    renderPage({
      loadConfirmation: vi.fn().mockRejectedValue({
        response: { status: 403, data: { message: 'You are not authorised to view this transfer confirmation' } }
      })
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/not authorised/i);
    expect(screen.queryByText(/Finance|Bengaluru|Analyst/)).not.toBeInTheDocument();
  });

  it('reports a controlled failure without leaking technical detail', async () => {
    renderPage({
      loadConfirmation: vi.fn().mockRejectedValue({
        response: { status: 500, data: { message: 'relation "transfer_notifications" does not exist' } }
      })
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be loaded/i);
    expect(screen.queryByText(/transfer_notifications/i)).not.toBeInTheDocument();
  });

  it('never claims an email or SMS was delivered', async () => {
    renderPage();
    await screen.findByText(/transfer completed/i);
    expect(screen.queryByText(/email|sms|text message/i)).not.toBeInTheDocument();
  });
});
