import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { DateTimePicker } from '@/components/ui/date-time-picker';
import { ConfirmButton } from '@/components/confirm-button';
import { Field } from '@/components/ui/field';
import { format } from 'date-fns';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { get, patch, post, type Application, type Page } from '@/lib/api';
import { Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate, fmtDateTime } from '@/components/ui-bits';


function Schedule({ a }: { a: Application }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', date: '', time: '10:00', mode: 'ONLINE', venueOrLink: '', interviewers: '' });
  const add = useMutation({
    mutationFn: () => post<{ warnings?: { message: string }[] }>(`/applications/${a.applicationId}/interview-rounds`, {
      name: f.name, scheduledAt: new Date(`${f.date}T${f.time}:00`).toISOString(), mode: f.mode, venueOrLink: f.venueOrLink || undefined,
      interviewers: f.interviewers.split(',').map((s) => s.trim()).filter(Boolean)
    }),
    onSuccess: () => { setF({ ...f, name: '', date: '' }); void qc.invalidateQueries(); }
  });
  return (
    <div className="space-y-4 rounded-md border p-4">
      <p className="text-sm font-medium">Schedule the next round</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Round name" htmlFor={`rn-${a.applicationId}`}>
          <Input id={`rn-${a.applicationId}`} placeholder="e.g. Technical" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        </Field>
        <Field label="Date and time">
          <DateTimePicker date={f.date} time={f.time} minDate={format(new Date(), 'yyyy-MM-dd')} aria-label="Interview date"
            onDateChange={(date) => setF((c) => ({ ...c, date }))} onTimeChange={(time) => setF((c) => ({ ...c, time }))} />
        </Field>
        <Field label="Mode" htmlFor={`md-${a.applicationId}`}>
          <Select value={f.mode} onValueChange={(mode) => setF((c) => ({ ...c, mode }))}>
            <SelectTrigger id={`md-${a.applicationId}`} className="w-full"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="ONLINE">Online</SelectItem><SelectItem value="IN_PERSON">In person</SelectItem></SelectContent>
          </Select>
        </Field>
        <Field label={f.mode === 'ONLINE' ? 'Meeting link' : 'Room or place'} htmlFor={`vn-${a.applicationId}`}>
          <Input id={`vn-${a.applicationId}`} value={f.venueOrLink} onChange={(e) => setF({ ...f, venueOrLink: e.target.value })} />
        </Field>
        <Field label="Interviewers" htmlFor={`iv-${a.applicationId}`} hint="Separate names with commas." className="sm:col-span-2">
          <Input id={`iv-${a.applicationId}`} placeholder="e.g. Ravi Kumar, Sana Ali" value={f.interviewers} onChange={(e) => setF({ ...f, interviewers: e.target.value })} />
        </Field>
      </div>
      <Button size="sm" disabled={!f.name || !/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !f.interviewers || add.isPending} onClick={() => add.mutate()}>Schedule</Button>
      {add.data?.warnings?.map((w, i) => <Alert key={i}><AlertDescription>{w.message}</AlertDescription></Alert>)}
      <ErrorNote error={add.error} />
    </div>
  );
}

function Card1({ a }: { a: Application }) {
  const qc = useQueryClient();
  const rounds = (a.interviewRounds ?? []).filter((r) => !r.cancelled);
  const result = useMutation({
    mutationFn: ({ rid, res }: { rid: string; res: string }) => post(`/applications/${a.applicationId}/interview-rounds/${rid}/result`, { result: res }),
    onSuccess: () => qc.invalidateQueries()
  });
  const cancel = useMutation({
    mutationFn: (rid: string) => patch(`/applications/${a.applicationId}/interview-rounds/${rid}`, { cancelled: true }),
    onSuccess: () => qc.invalidateQueries()
  });
  const select = useMutation({ mutationFn: () => post(`/applications/${a.applicationId}/selection`), onSuccess: () => qc.invalidateQueries() });
  const canSelect = a.status === 'IN_INTERVIEWS' && rounds.length > 0 && rounds.every((r) => r.result === 'PASSED');
  const open = a.status === 'IN_INTERVIEWS' || a.status === 'SHORTLISTED';

  return (
    <Card><CardContent className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{a.employee.name} <span className="text-muted-foreground text-sm font-normal">→ {a.posting.title} ({a.posting.department})</span></h2>
          <p className="text-muted-foreground text-sm">{a.applicationId} · available from {fmtDate(a.releaseDate)}{a.effectiveDate && ` · joining ${fmtDate(a.effectiveDate)}`}</p>
        </div>
        <div className="flex gap-1"><MatchBadge percent={a.matchPercent} /><StatusBadge status={a.status} label={a.statusLabel} /></div>
      </div>
      {a.blockedReason && <Alert variant="destructive"><AlertDescription>Transfer blocked: {a.blockedReason.replaceAll('_', ' ').toLowerCase()}</AlertDescription></Alert>}
      {rounds.length > 0 && (
        <ul className="space-y-2">
          {rounds.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <span>Round {r.seq}: <b>{r.name}</b> · {fmtDateTime(r.scheduledAt)} · {r.interviewers}{r.result && <> — <b>{r.result.replace('_', ' ')}</b></>}</span>
              {a.status !== 'SELECTED' && a.status !== 'TRANSFERRED' && (
                <span className="flex gap-1">
                  {(['PASSED', 'FAILED', 'NO_SHOW'] as const).map((res) => (
                    <Button key={res} size="sm" variant={r.result === res ? 'default' : 'outline'} disabled={result.isPending} onClick={() => result.mutate({ rid: r.id, res })}>{res === 'NO_SHOW' ? 'No show' : res === 'PASSED' ? 'Pass' : 'Fail'}</Button>
                  ))}
                  {!r.result && <Button size="sm" variant="ghost" onClick={() => cancel.mutate(r.id)}>Cancel</Button>}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      {open && <Schedule a={a} />}
      {a.status === 'IN_INTERVIEWS' && (
        <ConfirmButton variant="default" size="default" disabled={!canSelect || select.isPending} onConfirm={() => select.mutate()}
          title={`Select ${a.employee.name}?`} description="Selection is final. The employee will move on the later of their release date and today." confirmLabel="Select">
          Select {a.employee.name}
        </ConfirmButton>
      )}
      <ErrorNote error={result.error ?? cancel.error ?? select.error} />
    </CardContent></Card>
  );
}

export function InterviewsPage() {
  const list = useQuery({ queryKey: ['interviews'], queryFn: () => get<Page<Application>>('/hr/interviews', { limit: 50 }) });
  return (
    <>
      <PageTitle title="Interviews" hint="Applicants the hiring manager has shortlisted. Schedule rounds, record results, then select." />
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>Nobody is shortlisted for interview yet. The hiring manager shortlists from the posting’s applicants.</Empty>}
        {list.data?.items.map((a) => <Card1 key={a.applicationId} a={a} />)}
      </div>
    </>
  );
}
