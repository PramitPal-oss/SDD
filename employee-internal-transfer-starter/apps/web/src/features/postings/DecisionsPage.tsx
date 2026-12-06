import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { get, patch, post, type Application, type Page } from '@/lib/api';
import { Chips, Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate } from '@/components/ui-bits';

const todayStr = () => new Date().toISOString().slice(0, 10);

function PendingCard({ a }: { a: Application }) {
  const qc = useQueryClient();
  const [date, setDate] = useState(todayStr());
  const [comment, setComment] = useState('');
  const [rejecting, setRejecting] = useState(false);
  const decide = useMutation({
    mutationFn: () => post(`/applications/${a.applicationId}/manager-decision`, rejecting ? { decision: 'REJECTED', comment } : { decision: 'APPROVED', releaseDate: date }),
    onSuccess: () => qc.invalidateQueries()
  });
  return (
    <Card><CardContent className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold">{a.employee.name} <span className="text-muted-foreground text-sm font-normal">wants to move to {a.posting.title}</span></h2>
          <p className="text-muted-foreground text-sm">{a.posting.department}, {a.posting.location} · applied {fmtDate(a.appliedAt)}</p>
        </div>
        <MatchBadge percent={a.matchPercent} />
      </div>
      <div className="grid gap-2 text-sm sm:grid-cols-2">
        <div><p className="mb-1 font-medium">Matches</p><Chips items={a.matchedSkills} /></div>
        <div><p className="mb-1 font-medium">Missing</p><Chips items={a.missingSkills} /></div>
      </div>
      {rejecting ? (
        <div className="space-y-2">
          <Textarea placeholder="Why are you saying no? Only HR sees this, not the employee." maxLength={500} value={comment} onChange={(e) => setComment(e.target.value)} />
          <div className="flex gap-2">
            <Button size="sm" variant="destructive" disabled={!comment.trim() || decide.isPending} onClick={() => decide.mutate()}>Confirm reject</Button>
            <Button size="sm" variant="ghost" onClick={() => setRejecting(false)}>Back</Button>
          </div>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-sm">Release date <Input type="date" className="inline-block w-auto" min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate()}>Approve</Button>
          <Button size="sm" variant="outline" onClick={() => setRejecting(true)}>Reject…</Button>
        </div>
      )}
      <ErrorNote error={decide.error} />
    </CardContent></Card>
  );
}

function HistoryCard({ a }: { a: Application }) {
  const qc = useQueryClient();
  const [date, setDate] = useState('');
  const earlier = useMutation({ mutationFn: () => patch(`/applications/${a.applicationId}/release-date`, { releaseDate: date }), onSuccess: () => qc.invalidateQueries() });
  return (
    <Card><CardContent className="space-y-2">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2 className="font-semibold">{a.employee.name} <span className="text-muted-foreground text-sm font-normal">→ {a.posting.title}</span></h2>
        <StatusBadge status={a.status} label={a.statusLabel} />
      </div>
      {a.releaseDate && <p className="text-sm">Release date: {fmtDate(a.releaseDate)}</p>}
      {a.status === 'MANAGER_APPROVED' && a.releaseDate && (
        <div className="flex items-center gap-2 text-sm">
          <span>Release earlier:</span>
          <Input type="date" className="w-auto" max={a.releaseDate} min={todayStr()} value={date} onChange={(e) => setDate(e.target.value)} />
          <Button size="sm" variant="outline" disabled={!date || earlier.isPending} onClick={() => earlier.mutate()}>Change</Button>
        </div>
      )}
      <ErrorNote error={earlier.error} />
    </CardContent></Card>
  );
}

export function DecisionsPage() {
  const [scope, setScope] = useState<'pending' | 'history'>('pending');
  const list = useQuery({ queryKey: ['decisions', scope], queryFn: () => get<Page<Application>>('/manager/decisions', { scope, limit: 50 }) });
  return (
    <>
      <PageTitle title="Approvals" hint="Your team members who applied for a role elsewhere. Their application waits for you.">
        <div className="flex gap-1">
          <Button size="sm" variant={scope === 'pending' ? 'default' : 'outline'} onClick={() => setScope('pending')}>Waiting for me</Button>
          <Button size="sm" variant={scope === 'history' ? 'default' : 'outline'} onClick={() => setScope('history')}>Past decisions</Button>
        </div>
      </PageTitle>
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>{scope === 'pending' ? 'Nothing is waiting for you.' : 'No decisions yet.'}</Empty>}
        {list.data?.items.map((a) => scope === 'pending' ? <PendingCard key={a.applicationId} a={a} /> : <HistoryCard key={a.applicationId} a={a} />)}
      </div>
    </>
  );
}
