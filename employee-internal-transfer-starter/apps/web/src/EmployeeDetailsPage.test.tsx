import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { EmployeeDetailsPage } from './features/employee-directory/EmployeeDetailsPage';
import type {
  EmployeeDirectoryEntry,
  EmployeeOrgProfile
} from './features/employee-directory/employeeDirectoryApi';

const pramit: EmployeeOrgProfile = {
  employeeId: 'E005',
  name: 'Pramit Pal',
  email: 'pramit.pal@example.com',
  employmentStatus: 'ACTIVE',
  location: { code: 'KOL', name: 'Kolkata' },
  department: { code: 'RND', name: 'Research & Development' },
  role: { code: 'SOFTWARE_ENGINEER', name: 'Software Engineer' },
  reportingManager: { employeeId: 'E003', name: 'Aditya Saha' },
  assignedHr: { employeeId: 'E004', name: 'Ankita Dutta' },
  assignedHrvp: { employeeId: 'E002', name: 'Sanjana Ghosh' },
  accessBasis: 'SELF'
};

const pramitEntry: EmployeeDirectoryEntry = {
  employeeId: 'E005',
  name: 'Pramit Pal',
  department: pramit.department,
  location: pramit.location,
  role: pramit.role,
  reportingManager: pramit.reportingManager,
  assignedHr: pramit.assignedHr,
  accessBasis: 'MANAGER'
};

function renderPage(overrides: Partial<Parameters<typeof EmployeeDetailsPage>[0]> = {}) {
  const props = {
    loadOwnProfile: vi.fn().mockResolvedValue(pramit),
    searchVisibleEmployees: vi.fn().mockResolvedValue({ employees: [], total: 0, truncated: false }),
    loadEmployeeProfile: vi.fn().mockResolvedValue({ ...pramit, accessBasis: 'MANAGER' }),
    ...overrides
  };
  render(<EmployeeDetailsPage {...(props as Parameters<typeof EmployeeDetailsPage>[0])} />);
  return props;
}

describe('employee-organisation-mapping.T08 employee details screen', () => {
  /*
   * The requirement's worked example: every element of Pramit's organisational mapping is visible
   * on his own record — location, department, role, reporting manager and assigned HR / HRVP.
   */
  it('UT12 — shows the complete organisational mapping of the signed-in employee', async () => {
    renderPage();

    expect(await screen.findByText('Pramit Pal')).toBeInTheDocument();
    expect(screen.getByText('Kolkata')).toBeInTheDocument();
    expect(screen.getByText('Research & Development')).toBeInTheDocument();
    expect(screen.getByText('Software Engineer')).toBeInTheDocument();
    expect(screen.getByText(/Aditya Saha \(E003\)/)).toBeInTheDocument();
    expect(screen.getByText(/Ankita Dutta \(E004\)/)).toBeInTheDocument();
    expect(screen.getByText(/Sanjana Ghosh \(E002\)/)).toBeInTheDocument();
  });

  it('says so plainly when a mapping is missing rather than rendering a blank field', async () => {
    renderPage({
      loadOwnProfile: vi.fn().mockResolvedValue({ ...pramit, reportingManager: null, assignedHrvp: null })
    });
    await screen.findByText('Pramit Pal');
    expect(screen.getAllByText('Not assigned')).toHaveLength(2);
  });

  it('UT13 — tells a viewer with no responsibilities that there is nothing else to see', async () => {
    renderPage();
    await screen.findByText('Pramit Pal');
    expect(screen.getByText(/not responsible for any other employee records/i)).toBeInTheDocument();
  });

  it('UT14 — lists the employees the viewer is responsible for, with the reason', async () => {
    renderPage({
      searchVisibleEmployees: vi.fn().mockResolvedValue({ employees: [pramitEntry], total: 1, truncated: false })
    });

    expect(await screen.findByRole('button', { name: /view details/i })).toBeInTheDocument();
    expect(screen.getByText(/you are the reporting manager/i)).toBeInTheDocument();
  });

  it('opens a colleague record the server allows', async () => {
    const { loadEmployeeProfile } = renderPage({
      searchVisibleEmployees: vi.fn().mockResolvedValue({ employees: [pramitEntry], total: 1, truncated: false })
    });
    await userEvent.click(await screen.findByRole('button', { name: /view details/i }));

    await waitFor(() => expect(loadEmployeeProfile).toHaveBeenCalledWith('E005'));
    expect(await screen.findByText(/^employee details$/i)).toBeInTheDocument();
    // Once in the colleague list, once on the opened record.
    expect(screen.getAllByText(/you are the reporting manager/i)).toHaveLength(2);
  });

  // UT15 — the screen is not the control: a refusal from the API is reported, never worked around.
  it('reports a controlled message when the server refuses a record', async () => {
    renderPage({
      searchVisibleEmployees: vi.fn().mockResolvedValue({ employees: [pramitEntry], total: 1, truncated: false }),
      loadEmployeeProfile: vi.fn().mockRejectedValue({ response: { status: 404 } })
    });
    await userEvent.click(await screen.findByRole('button', { name: /view details/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/not available to you/i);
  });

  it('reports a controlled message when no employee information is available at all', async () => {
    renderPage({
      loadOwnProfile: vi.fn().mockRejectedValue({ response: { status: 404 } }),
      searchVisibleEmployees: vi.fn().mockRejectedValue(new Error('pg connection refused'))
    });

    expect(await screen.findByRole('alert')).toHaveTextContent(/no employee information is available/i);
    expect(screen.queryByText(/pg connection refused/i)).not.toBeInTheDocument();
  });
});
