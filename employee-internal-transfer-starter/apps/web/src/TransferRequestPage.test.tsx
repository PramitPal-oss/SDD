import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransferRequestPage } from './features/transfer-request/TransferRequestPage';

const options = {
  departments: [{ id: 'dept-1', name: 'Engineering' }, { id: 'dept-2', name: 'Finance' }],
  locations: [{ id: 'loc-1', name: 'Bengaluru' }, { id: 'loc-2', name: 'Kolkata' }],
  jobPositions: [{ id: 'role-1', name: 'Senior Engineer' }]
};

function renderPage(overrides: Partial<Parameters<typeof TransferRequestPage>[0]> = {}) {
  const props = {
    loadOptions: vi.fn().mockResolvedValue(options),
    submitTransferRequest: vi.fn().mockResolvedValue({ requestId: 'TRF-000001', status: 'SUBMITTED' }),
    ...overrides
  };
  render(<TransferRequestPage {...(props as Parameters<typeof TransferRequestPage>[0])} />);
  return props;
}

/*
 * The selects are listbox-based controls rather than native <select> elements (ADR-0002), so a
 * choice is made the way a user makes it: open the control, then pick the option by its name.
 */
async function chooseOption(field: RegExp, optionName: string) {
  await userEvent.click(await screen.findByRole('combobox', { name: field }));
  await userEvent.click(await screen.findByRole('option', { name: optionName }));
}

async function fillValidForm() {
  await chooseOption(/proposed department/i, 'Finance');
  await chooseOption(/proposed location/i, 'Kolkata');
  await chooseOption(/proposed role/i, 'Senior Engineer');
  await userEvent.type(screen.getByLabelText(/effective date/i), '2999-10-01');
}

describe('employee-transfer-request.T10/T11 transfer request form', () => {
  it('UT02 — loads organisational options into the selectors', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('combobox', { name: /proposed department/i }));
    expect(await screen.findByRole('option', { name: 'Engineering' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('combobox', { name: /proposed location/i }));
    expect(await screen.findByRole('option', { name: 'Kolkata' })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('combobox', { name: /proposed role/i }));
    expect(await screen.findByRole('option', { name: 'Senior Engineer' })).toBeInTheDocument();
  });

  it('UT05/UT06 — blocks submission when mandatory fields are missing', async () => {
    const { submitTransferRequest } = renderPage();
    await screen.findByRole('combobox', { name: /proposed department/i });
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/complete all required fields/i);
    expect(submitTransferRequest).not.toHaveBeenCalled();
  });

  it('UT04 — submits successfully without a reason and shows the request reference', async () => {
    const { submitTransferRequest } = renderPage();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(await screen.findByText(/TRF-000001/)).toBeInTheDocument();
    expect(submitTransferRequest).toHaveBeenCalledWith({
      proposedDepartmentId: 'dept-2',
      proposedLocationId: 'loc-2',
      proposedJobPositionId: 'role-1',
      effectiveDate: '2999-10-01'
    });
  });

  it('never sends an employee identity from the client', async () => {
    const { submitTransferRequest } = renderPage();
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    await waitFor(() => expect(submitTransferRequest).toHaveBeenCalled());
    const payload = (submitTransferRequest as ReturnType<typeof vi.fn>).mock.calls[0][0];
    expect(payload).not.toHaveProperty('employeeId');
  });

  it('prevents duplicate submission while a request is in flight', async () => {
    let resolveSubmit!: (value: { requestId: string; status: string }) => void;
    const submitTransferRequest = vi.fn(
      () => new Promise<{ requestId: string; status: string }>((resolve) => { resolveSubmit = resolve; })
    );
    renderPage({ submitTransferRequest });
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(screen.getByRole('button', { name: /submitting/i })).toBeDisabled();
    resolveSubmit({ requestId: 'TRF-000002', status: 'SUBMITTED' });
    expect(await screen.findByText(/TRF-000002/)).toBeInTheDocument();
    expect(submitTransferRequest).toHaveBeenCalledTimes(1);
  });

  it('UT03 — surfaces field validation errors returned by the API', async () => {
    const submitTransferRequest = vi.fn().mockRejectedValue({
      response: { status: 400, data: { code: 'VALIDATION_ERROR', errors: [{ field: 'effectiveDate', message: 'Effective date must be a current or future date' }] } }
    });
    renderPage({ submitTransferRequest });
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(await screen.findByText(/effective date must be a current or future date/i)).toBeInTheDocument();
  });

  it('UT08 — explains an existing active transfer request conflict', async () => {
    const submitTransferRequest = vi.fn().mockRejectedValue({
      response: { status: 409, data: { code: 'ACTIVE_TRANSFER_EXISTS', message: 'An active internal transfer request already exists' } }
    });
    renderPage({ submitTransferRequest });
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/active internal transfer request already exists/i);
  });

  it('UT13 — shows a controlled message for an unexpected server failure', async () => {
    const submitTransferRequest = vi.fn().mockRejectedValue({
      response: { status: 500, data: { message: 'insert into employee_transfer_requests failed' } }
    });
    renderPage({ submitTransferRequest });
    await fillValidForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/could not be submitted/i);
    expect(screen.queryByText(/employee_transfer_requests/i)).not.toBeInTheDocument();
  });

  it('reports a controlled failure when options cannot be loaded', async () => {
    renderPage({ loadOptions: vi.fn().mockRejectedValue(new Error('pg connection refused')) });
    expect(await screen.findByRole('alert')).toHaveTextContent(/transfer options could not be loaded/i);
    expect(screen.queryByText(/pg connection refused/i)).not.toBeInTheDocument();
  });
});
