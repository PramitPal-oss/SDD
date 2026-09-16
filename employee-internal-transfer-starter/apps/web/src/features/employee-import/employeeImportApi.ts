import { apiClient } from '../../lib/apiClient';
export interface ImportErrorDetail { row: number; field: string; message: string }
export async function importEmployees(file: File) {
  const form = new FormData();
  form.append('file', file);
  const response = await apiClient.post('/v1/admin/employees/import', form, { headers: { 'Content-Type': 'multipart/form-data' } });
  return response.data as { summary: { totalRows: number; importedRows: number; failedRows: number } };
}

export async function downloadEmployeeImportTemplate() {
  const response = await apiClient.get<Blob>('/v1/admin/employees/import-template', { responseType: 'blob' });
  const url = URL.createObjectURL(response.data);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'employee-import-template.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
