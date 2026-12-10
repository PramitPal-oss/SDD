import { useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Field } from '@/components/ui/field';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { apiClient } from '@/lib/apiClient';
import { get, patch, post, type Page } from '@/lib/api';
import { ErrorNote, PageTitle } from '@/components/ui-bits';

interface Skill { id: string; name: string; retired: boolean }

function Skills() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const list = useQuery({ queryKey: ['skills', 'all'], queryFn: () => get<Page<Skill>>('/skills', { includeRetired: true, limit: 100 }) });
  const add = useMutation({ mutationFn: () => post('/admin/skills', { name }), onSuccess: () => { setName(''); void qc.invalidateQueries(); } });
  const toggle = useMutation({ mutationFn: (s: Skill) => patch(`/admin/skills/${s.id}`, { retired: !s.retired }), onSuccess: () => qc.invalidateQueries() });
  return (
    <Card>
      <CardHeader><CardTitle>Skills list</CardTitle><CardDescription>The only skills people can put on a profile or a posting. Retiring hides a skill from new use.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        <div className="flex flex-wrap items-end gap-2">
          <Field label="New skill" htmlFor="new-skill"><Input id="new-skill" placeholder="e.g. Kubernetes" value={name} onChange={(e) => setName(e.target.value)} className="w-72" /></Field>
          <Button disabled={!name.trim() || add.isPending} onClick={() => add.mutate()}>Add</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          {list.data?.items.map((s) => (
            <Button key={s.id} size="sm" variant={s.retired ? 'secondary' : 'outline'} className={s.retired ? 'line-through' : ''}
              onClick={() => toggle.mutate(s)} title={s.retired ? 'Click to bring back' : 'Click to retire'}>{s.name}</Button>
          ))}
        </div>
        <ErrorNote error={add.error ?? toggle.error} />
      </CardContent>
    </Card>
  );
}

function Import() {
  const qc = useQueryClient();
  const file = useRef<HTMLInputElement>(null);
  const run = useMutation({
    mutationFn: async () => {
      const form = new FormData();
      form.append('file', file.current!.files![0]!);
      return (await apiClient.post('/v1/admin/employees/import', form, { headers: { 'Content-Type': 'multipart/form-data' } })).data as Record<string, number>;
    },
    onSuccess: () => qc.invalidateQueries()
  });
  const template = async () => {
    const r = await apiClient.get('/v1/admin/employees/import-template', { responseType: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(r.data); a.download = 'employee-import-template.xlsx'; a.click();
  };
  return (
    <Card>
      <CardHeader><CardTitle>Import employees</CardTitle><CardDescription>Upload the Excel file. It is all or nothing: if any row has a problem, nothing is imported and each problem is listed. Anyone missing from the file becomes inactive.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        <Button variant="outline" onClick={() => void template()}><Download className="size-4" /> Download template</Button>
        <div className="flex flex-wrap items-end gap-2">
          <Field label="Employee workbook (.xlsx)" htmlFor="workbook"><Input id="workbook" ref={file} type="file" accept=".xlsx" className="w-80" /></Field>
          <Button disabled={run.isPending} onClick={() => file.current?.files?.[0] && run.mutate()}><Upload className="size-4" /> Import</Button>
        </div>
        {run.isSuccess && <Alert variant="success"><AlertDescription>Imported {run.data.imported} employees ({run.data.created} new, {run.data.updated} updated, {run.data.madeInactive} made inactive, {run.data.benchCount} on the Bench).</AlertDescription></Alert>}
        <ErrorNote error={run.error} />
      </CardContent>
    </Card>
  );
}

function DueTransfers() {
  const run = useMutation({ mutationFn: () => post<Record<string, number>>('/admin/transfers/process-due') });
  return (
    <Card>
      <CardHeader><CardTitle>Apply due transfers</CardTitle><CardDescription>Moves selected employees whose joining date has come. This also runs by itself every few minutes.</CardDescription></CardHeader>
      <CardContent className="space-y-3">
        <Button variant="outline" disabled={run.isPending} onClick={() => run.mutate()}>Run now</Button>
        {run.data && <Alert variant="success"><AlertDescription>Moved {run.data.processed}, blocked {run.data.blocked}, already done {run.data.alreadyDone}.</AlertDescription></Alert>}
        <ErrorNote error={run.error} />
      </CardContent>
    </Card>
  );
}

export function AdminPage() {
  return (<><PageTitle title="Admin" hint="Super Administrator tools." /><div className="space-y-4"><Import /><Skills /><DueTransfers /></div></>);
}
