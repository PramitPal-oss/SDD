import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { get, patch, post, type Application, type Page } from '@/lib/api';
import { Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate, fmtDateTime } from '@/components/ui-bits';

const sel = 'border-input bg-background h-9 rounded-md border px-2 text-sm';

function Schedule({ a }: { a: Application }) {
  const qc = useQueryClient();
  const [f, setF] = useState({ name: '', scheduledAt: '', mode: 'ONLINE', venueOrLink: '', interviewers: '' });
  const add = useMutation({
    mutationFn: () => post<{ warnings?: { message: string }[] }>(`/applications/${a.applicationId}/interview-rounds`, {
      name: f.name, scheduledAt: new Date(f.scheduledAt).toISOString(), mode: f.mode, venueOrLink: f.venueOrLink || undefined,
      interviewers: f.interviewers.split(',').map((s) => s.trim()).filter(Boolean)
    }),
    onSuccess: () => { setF({ ...f, name: '', scheduledAt: '' }); void qc.invalidateQueries(); }
  });
  return (
    <div className="space-y-2 rounded-md border p-3">
      <p className="text-sm font-medium">Schedule the next round</p>
      <div className="flex flex-wrap gap-2">
        <Input className="w-36" placeholder="Round name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <Input className="w-auto" type="datetime-local" value={f.scheduledAt} onChange={(e) => setF({ ...f, scheduledAt: e.target.value })} />
        <select className={sel} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value })}><option value="ONLINE">Online</option><option value="IN_PERSON">In person</option></select>
        <Input className="w-40" placeholder="Link or room" value={f.venueOrLink} onChange={(e) => setF({ ...f, venueOrLink: e.target.value })} />
        <Input className="w-48" placeholder="Interviewers (comma separated)" value={f.interviewers} onChange={(e) => setF({ ...f, interviewers: e.target.value })} />
        <Button size="sm" disabled={!f.name || !f.scheduledAt || !f.interviewers || add.isPending} onClick={() => add.mutate()}>Schedule</Button>
      </div>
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
      {a.status === 'IN_INTERVIEWS' && <Button disabled={!canSelect || select.isPending} onClick={() => { if (confirm(`Select ${a.employee.name}? This is final.`)) select.mutate(); }}>Select {a.employee.name}</Button>}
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
