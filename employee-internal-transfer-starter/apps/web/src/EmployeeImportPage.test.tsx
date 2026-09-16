import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { EmployeeImportPage } from "./features/employee-import/EmployeeImportPage";

describe("employee-data-import.T07", () => {
  it("prevents import without a workbook and rejects unsupported files", async () => {
    const importEmployees = vi.fn();
    render(<EmployeeImportPage authorised importEmployees={importEmployees} />);
    await userEvent.click(
      screen.getByRole("button", { name: /import employees/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /select an .xlsx/i,
    );
    const input = screen.getByLabelText(/employee workbook/i);
    await userEvent.upload(
      input,
      new File(["x"], "employees.csv", { type: "text/csv" }),
      { applyAccept: false },
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(/only .xlsx/i);
    expect(importEmployees).not.toHaveBeenCalled();
  });

  it("submits once, shows processing, and displays successful count", async () => {
    let resolveImport!: (value: { summary: { importedRows: number } }) => void;
    const importEmployees = vi.fn(
      () =>
        new Promise<{ summary: { importedRows: number } }>((resolve) => {
          resolveImport = resolve;
        }),
    );
    render(<EmployeeImportPage authorised importEmployees={importEmployees} />);
    await userEvent.upload(
      screen.getByLabelText(/employee workbook/i),
      new File(["x"], "employees.xlsx", {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /import employees/i }),
    );
    expect(screen.getByRole("button", { name: /importing/i })).toBeDisabled();
    resolveImport({ summary: { importedRows: 100 } });
    expect(
      await screen.findByText(/100 employees imported successfully/i),
    ).toBeInTheDocument();
    expect(importEmployees).toHaveBeenCalledTimes(1);
  });

  it("renders safe row validation errors and access denial", async () => {
    const importEmployees = vi
      .fn()
      .mockRejectedValue({
        response: {
          status: 422,
          data: {
            errors: [
              {
                row: 4,
                field: "email",
                message: "Corporate email format is invalid",
              },
            ],
          },
        },
      });
    const { rerender } = render(
      <EmployeeImportPage authorised importEmployees={importEmployees} />,
    );
    await userEvent.upload(
      screen.getByLabelText(/employee workbook/i),
      new File(["x"], "employees.xlsx"),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /import employees/i }),
    );
    expect(
      await screen.findByText(/row 4.*email.*invalid/i),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /import employees/i }),
      ).not.toBeDisabled(),
    );
    rerender(
      <EmployeeImportPage
        authorised={false}
        importEmployees={importEmployees}
      />,
    );
    expect(screen.getByText(/not authorised/i)).toBeInTheDocument();
  });

  it("downloads the standard template once and reports a controlled failure", async () => {
    const downloadTemplate = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <EmployeeImportPage
        authorised
        importEmployees={vi.fn()}
        downloadTemplate={downloadTemplate}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /download sample excel/i }),
    );
    expect(downloadTemplate).toHaveBeenCalledTimes(1);

    downloadTemplate.mockRejectedValueOnce(new Error("internal detail"));
    rerender(
      <EmployeeImportPage
        authorised
        importEmployees={vi.fn()}
        downloadTemplate={downloadTemplate}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: /download sample excel/i }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /template could not be downloaded/i,
    );
    expect(screen.queryByText(/internal detail/i)).not.toBeInTheDocument();
  });
});
