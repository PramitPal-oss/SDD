import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { App } from './App';

vi.mock('./features/transfer-request/transferRequestApi', () => ({
  loadTransferOptions: vi.fn().mockResolvedValue({ departments: [], locations: [], jobPositions: [] }),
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

describe('App shell', () => {
  it('opens on the employee transfer request journey', async () => {
    render(<App />);
    expect(await screen.findByRole('heading', { name: /request an internal transfer/i })).toBeInTheDocument();
  });

  it('navigates between the internal transfer journeys', async () => {
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: /my transfer progress/i }));
    expect(await screen.findByRole('heading', { name: /transfer progress/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /^approvals$/i }));
    expect(await screen.findByRole('heading', { name: /internal transfer approvals/i })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /employee import/i }));
    expect(await screen.findByRole('heading', { name: /employee data import/i })).toBeInTheDocument();
  });
});
