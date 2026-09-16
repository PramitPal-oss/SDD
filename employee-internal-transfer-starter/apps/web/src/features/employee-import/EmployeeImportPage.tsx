import { useState, type FormEvent } from 'react';
import type { AxiosError } from 'axios';
import { downloadEmployeeImportTemplate, importEmployees as defaultImportEmployees, type ImportErrorDetail } from './employeeImportApi';

interface Props {
  authorised: boolean;
  importEmployees?: (file: File) => Promise<{ summary: { importedRows: number } }>;
  downloadTemplate?: () => Promise<void>;
}
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function EmployeeImportPage({ authorised, importEmployees = defaultImportEmployees, downloadTemplate = downloadEmployeeImportTemplate }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<ImportErrorDetail[]>([]);
  const [templateLoading, setTemplateLoading] = useState(false);
  if (!authorised) return <section className="card"><h1>Employee data import</h1><p role="alert">You are not authorised to import employee data.</p></section>;

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) { setMessage('Select an .xlsx employee workbook before importing.'); return; }
    if (loading) return;
    setLoading(true); setMessage(''); setErrors([]);
    try {
      const result = await importEmployees(file);
      setMessage(`${result.summary.importedRows} employees imported successfully.`);
      setFile(null);
    } catch (caught) {
      const error = caught as AxiosError<{ errors?: ImportErrorDetail[] }>;
      const details = error.response?.data?.errors ?? [];
      setErrors(details);
      if (!details.length) setMessage(error.response?.status === 401 || error.response?.status === 403 ? 'Your session does not permit employee import.' : 'Employee import could not be completed. Please try again.');
    } finally { setLoading(false); }
  };

  return <section className="card">
    <p className="eyebrow">Administration</p><h1>Employee data import</h1>
    <p>Upload the approved Excel workbook. The complete file is validated before any employees are imported.</p>
    <button type="button" className="secondary" disabled={templateLoading} onClick={async () => {
      if (templateLoading) return;
      setTemplateLoading(true); setMessage('');
      try { await downloadTemplate(); }
      catch { setMessage('The sample Excel template could not be downloaded. Please try again.'); }
      finally { setTemplateLoading(false); }
    }}>{templateLoading ? 'Downloading…' : 'Download sample Excel'}</button>
    <form onSubmit={submit}>
      <label htmlFor="employee-workbook">Employee workbook (.xlsx)</label>
      <input id="employee-workbook" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" disabled={loading} onChange={(event) => {
        const selected = event.target.files?.[0] ?? null;
        if (selected && (!selected.name.toLowerCase().endsWith('.xlsx') || (selected.type && selected.type !== XLSX_MIME))) { setFile(null); setMessage('Only .xlsx employee workbooks are supported.'); return; }
        setFile(selected); setMessage(''); setErrors([]);
      }} />
      <button type="submit" disabled={loading}>{loading ? 'Importing…' : 'Import employees'}</button>
    </form>
    {message && <p role="alert" className="result">{message}</p>}
    {errors.length > 0 && <div role="alert" className="validation-errors"><h2>Correct these workbook errors</h2><ul>{errors.map((error, index) => <li key={`${error.row}-${error.field}-${index}`}>Row {error.row}, {error.field}: {error.message}</li>)}</ul></div>}
  </section>;
}
