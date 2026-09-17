import { useState, type FormEvent } from 'react';
import { Download, FileSpreadsheet, Upload } from 'lucide-react';
import type { AxiosError } from 'axios';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import {
  downloadEmployeeImportTemplate,
  importEmployees as defaultImportEmployees,
  type ImportErrorDetail
} from './employeeImportApi';

interface Props {
  importEmployees?: (file: File) => Promise<{ summary: { importedRows: number } }>;
  downloadTemplate?: () => Promise<void>;
}

const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

/**
 * Employee data import.
 *
 * Reaching this screen requires the SUPER_ADMIN role, which the application shell decides. That is
 * a usability behaviour only: the API enforces the `employee.import` permission on every request
 * regardless of what the interface showed (portal-authentication.AC12).
 */
export function EmployeeImportPage({
  importEmployees = defaultImportEmployees,
  downloadTemplate = downloadEmployeeImportTemplate
}: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [success, setSuccess] = useState(false);
  const [errors, setErrors] = useState<ImportErrorDetail[]>([]);
  const [templateLoading, setTemplateLoading] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!file) { setSuccess(false); setMessage('Select an .xlsx employee workbook before importing.'); return; }
    if (loading) return;
    setLoading(true); setMessage(''); setSuccess(false); setErrors([]);
    try {
      const result = await importEmployees(file);
      setSuccess(true);
      setMessage(`${result.summary.importedRows} employees imported successfully.`);
      setFile(null);
    } catch (caught) {
      const error = caught as AxiosError<{ errors?: ImportErrorDetail[] }>;
      const details = error.response?.data?.errors ?? [];
      setErrors(details);
      if (!details.length) {
        setMessage(
          error.response?.status === 401 || error.response?.status === 403
            ? 'Your session does not permit employee import.'
            : 'Employee import could not be completed. Please try again.'
        );
      }
    } finally { setLoading(false); }
  };

  return (
    <Card>
      <CardHeader>
        <p className="text-muted-foreground text-xs font-semibold tracking-wider uppercase">
          Administration
        </p>
        <CardTitle>Employee data import</CardTitle>
        <CardDescription>
          Upload the approved Excel workbook. The complete file is validated before any employees
          are imported.
        </CardDescription>
      </CardHeader>

      <CardContent className="flex flex-col gap-5">
        <div className="bg-muted/40 flex flex-wrap items-center gap-3 rounded-lg border p-4">
          <FileSpreadsheet className="text-muted-foreground size-5 shrink-0" />
          <p className="text-muted-foreground flex-1 text-sm">
            Start from the standard template so your workbook uses the supported columns.
          </p>
          <Button
            type="button"
            variant="outline"
            disabled={templateLoading}
            onClick={async () => {
              if (templateLoading) return;
              setTemplateLoading(true); setMessage(''); setSuccess(false);
              try { await downloadTemplate(); }
              catch { setMessage('The sample Excel template could not be downloaded. Please try again.'); }
              finally { setTemplateLoading(false); }
            }}
          >
            <Download className="size-4" />
            {templateLoading ? 'Downloading…' : 'Download sample Excel'}
          </Button>
        </div>

        <form onSubmit={submit} className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="employee-workbook">Employee workbook (.xlsx)</Label>
            <Input
              id="employee-workbook"
              type="file"
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              disabled={loading}
              className="file:text-foreground h-auto py-2 file:mr-3 file:cursor-pointer"
              onChange={(event) => {
                const selected = event.target.files?.[0] ?? null;
                if (selected && (!selected.name.toLowerCase().endsWith('.xlsx') || (selected.type && selected.type !== XLSX_MIME))) {
                  setFile(null); setSuccess(false); setMessage('Only .xlsx employee workbooks are supported.');
                  return;
                }
                setFile(selected); setMessage(''); setSuccess(false); setErrors([]);
              }}
            />
          </div>

          <Button type="submit" disabled={loading} className="self-start">
            <Upload className="size-4" />
            {loading ? 'Importing…' : 'Import employees'}
          </Button>
        </form>

        {message && (
          <Alert variant={success ? 'success' : 'destructive'}>
            <AlertDescription>{message}</AlertDescription>
          </Alert>
        )}

        {errors.length > 0 && (
          <Alert variant="destructive">
            <AlertTitle>Correct these workbook errors</AlertTitle>
            <AlertDescription>
              <ul className="list-disc pl-4">
                {errors.map((error, index) => (
                  <li key={`${error.row}-${error.field}-${index}`}>
                    Row {error.row}, {error.field}: {error.message}
                  </li>
                ))}
              </ul>
            </AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
