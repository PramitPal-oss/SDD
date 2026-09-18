import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { TransferRequestPage } from './features/transfer-request/TransferRequestPage';
import { chooseFromCombobox, searchCombobox, typeDate } from './test/controls';

const options = {
  departments: [{ id: 'dept-1', name: 'Engineering' }, { id: 'dept-2', name: 'Finance' }],
  locations: [{ id: 'loc-1', name: 'Bengaluru' }, { id: 'loc-2', name: 'Kolkata' }],
  jobPositions: [{ id: 'role-1', name: 'Senior Engineer' }, { id: 'role-2', name: 'Analyst' }],
  // The employee currently holds Engineering / Bengaluru / Senior Engineer.
  currentAssignment: {
    departmentId: 'dept-1',
    locationId: 'loc-1',
    jobPositionId: 'role-1',
    employeeId: 'E005',
    employeeName: 'Pramit Pal',
    departmentName: 'Engineering',
    locationName: 'Bengaluru',
    jobPositionName: 'Senior Engineer',
    reportingManagerName: 'Aditya Saha',
    assignedHrName: 'Ankita Dutta',
    assignedHrvpName: 'Sanjana Ghosh',
    employmentStatus: 'ACTIVE'
  }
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

async function fillValidForm() {
  await chooseFromCombobox(/proposed department/i, 'Finance');
  await chooseFromCombobox(/proposed location/i, 'Kolkata');
  await chooseFromCombobox(/proposed role/i, /^Senior Engineer/);
  await typeDate(/effective date/i, '2999-10-01');
}

/** Selects exactly the assignment the employee already holds. */
async function fillUnchangedForm() {
  await chooseFromCombobox(/proposed department/i, /^Engineering/);
  await chooseFromCombobox(/proposed location/i, /^Bengaluru/);
  await chooseFromCombobox(/proposed role/i, /^Senior Engineer/);
  await typeDate(/effective date/i, '2999-10-01');
}

describe('employee-transfer-request.T10/T11 transfer request form', () => {
  it('UT02 — loads organisational options into the selectors', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('combobox', { name: /proposed department/i }));
    expect(await screen.findByRole('option', { name: /^Engineering/ })).toBeInTheDocument();
    expect(screen.getByRole('option', { name: /^Finance/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('combobox', { name: /proposed location/i }));
    expect(await screen.findByRole('option', { name: /^Kolkata/ })).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    await userEvent.click(screen.getByRole('combobox', { name: /proposed role/i }));
    expect(await screen.findByRole('option', { name: /^Senior Engineer/ })).toBeInTheDocument();
  });

  // UT22 — every dropdown on the form is searchable, not a plain list to scroll.
  it('UT22 — filters each dropdown by what the employee types', async () => {
    renderPage();

    await searchCombobox(/proposed department/i, 'fin');
    expect(await screen.findByRole('option', { name: /^Finance/ })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: /^Engineering/ })).not.toBeInTheDocument();
  });

  // UT23 — the employee sees the assignment they are transferring from (BR-029, BR-030).
  it('UT23 — shows the employee current organisational details on the form', async () => {
    renderPage();

    expect(await screen.findByText(/your current details/i)).toBeInTheDocument();
    expect(screen.getByText(/Pramit Pal \(E005\)/)).toBeInTheDocument();
    expect(screen.getByText('Bengaluru')).toBeInTheDocument();
    expect(screen.getByText('Engineering')).toBeInTheDocument();
    expect(screen.getByText('Senior Engineer')).toBeInTheDocument();
    expect(screen.getByText('Aditya Saha')).toBeInTheDocument();
    expect(screen.getByText('Ankita Dutta')).toBeInTheDocument();
    expect(screen.getByText('Sanjana Ghosh')).toBeInTheDocument();
  });

  // UT24 — the date is chosen with the shadcn calendar, not a browser-native control.
  it('UT24 — offers a calendar for the effective date', async () => {
    renderPage();

    await userEvent.click(await screen.findByRole('button', { name: /open calendar/i }));
    expect(await screen.findByRole('grid')).toBeInTheDocument();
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

/**
 * employee-transfer-request.T09 — same-assignment prevention, as the form expresses it.
 *
 * The form refusing an unchanged selection is a courtesy, not the control: the tests below assert
 * that the client never sends it, while the backend and a database constraint refuse it as well.
 */
describe('employee-transfer-request.T09 same-assignment prevention in the form', () => {
  it('UT19 — warns and disables submission when the selection matches the current assignment', async () => {
    const { submitTransferRequest } = renderPage();
    await fillUnchangedForm();

    expect(await screen.findByText(/must change at least one of location, department or role/i))
      .toBeInTheDocument();
    expect(screen.getByRole('button', { name: /submit transfer request/i })).toBeDisabled();
    expect(submitTransferRequest).not.toHaveBeenCalled();
  });

  it('UT20 — clears the warning as soon as one dimension changes', async () => {
    renderPage();
    await fillUnchangedForm();
    await screen.findByText(/must change at least one of location, department or role/i);

    await chooseFromCombobox(/proposed location/i, 'Kolkata');

    await waitFor(() =>
      expect(screen.queryByText(/must change at least one of location, department or role/i)).not.toBeInTheDocument()
    );
    expect(screen.getByRole('button', { name: /submit transfer request/i })).toBeEnabled();
  });

  it('UT21 — still reports the backend refusal if the rule is reached server-side', async () => {
    const submitTransferRequest = vi.fn().mockRejectedValue({
      response: {
        status: 400,
        data: {
          code: 'UNCHANGED_ASSIGNMENT',
          message: 'A transfer must change at least one of location, department or role or job position',
          errors: [{ field: 'proposedDepartmentId', message: 'A transfer must change at least one of location, department or role or job position' }]
        }
      }
    });
    // Options without a current assignment: the client-side check cannot fire, so the server's does.
    renderPage({
      submitTransferRequest,
      loadOptions: vi.fn().mockResolvedValue({ ...options, currentAssignment: undefined })
    });
    await fillUnchangedForm();
    await userEvent.click(screen.getByRole('button', { name: /submit transfer request/i }));

    expect(await screen.findByText(/must change at least one of location, department or role/i))
      .toBeInTheDocument();
    expect(submitTransferRequest).toHaveBeenCalledTimes(1);
  });
});
