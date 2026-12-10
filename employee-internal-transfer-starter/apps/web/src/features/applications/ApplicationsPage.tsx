import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Check, Circle, X, Minus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { ConfirmButton } from '@/components/confirm-button';
import { get, post, type Application, type Page, type Stage } from '@/lib/api';
import { Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate, fmtDateTime } from '@/components/ui-bits';
import { useSession } from '@/features/auth/SessionProvider';

function Stages({ stages }: { stages: Stage[] }) {
  return (
    <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
      {stages.map((s, i) => (
        <li key={s.name} className="flex items-center gap-2">
          {i > 0 && <span className="bg-border h-px w-4" />}
          <span className={`flex items-center gap-1 ${s.state === 'CURRENT' ? 'text-primary font-semibold' : s.state === 'DONE' ? 'text-success' : 'text-muted-foreground'}`}>
            {s.state === 'DONE' ? <Check className="size-4" /> : s.state === 'ENDED' ? <X className="text-destructive size-4" /> : s.state === 'SKIPPED' ? <Minus className="size-4" /> : <Circle className="size-3" />}
            {s.name}{s.state === 'SKIPPED' ? ' (skipped)' : ''}
          </span>
        </li>
      ))}
    </ol>
  );
}

/** view: mine = my own, team = my direct reports, assigned = employees I am HR for. */
export function ApplicationsPage({ view }: { view: 'mine' | 'team' | 'assigned' }) {
  const qc = useQueryClient();
  const { user } = useSession();
  const isHr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  const list = useQuery({ queryKey: ['applications', view], queryFn: () => get<Page<Application>>('/applications', { view, limit: 50 }) });
  const act = useMutation({
    mutationFn: ({ id, what }: { id: string; what: 'withdrawal' | 'reminders' }) => post(`/applications/${id}/${what}`),
    onSuccess: () => qc.invalidateQueries()
  });
  const [note, setNote] = useState('');
  const title = view === 'mine' ? 'My applications' : 'Team progress';
  const hint = view === 'mine' ? 'Where each of your applications stands, and who it is waiting for.' : view === 'team' ? 'Applications from the people who report to you.' : 'Applications from the employees you look after as HR.';

  return (
    <>
      <PageTitle title={title} hint={hint} />
      {note && <Alert variant="success" className="mb-4"><AlertDescription>{note}</AlertDescription></Alert>}
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>Nothing here yet.</Empty>}
        {list.data?.items.map((a) => {
          const live = !a.ended;
          return (
            <Card key={a.applicationId}>
              <CardContent className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-semibold">{a.posting.title} <span className="text-muted-foreground text-sm font-normal">· {a.posting.department}, {a.posting.location}</span></h2>
                    <p className="text-muted-foreground text-sm">{view !== 'mine' && `${a.employee.name} · `}{a.applicationId} · applied {fmtDate(a.appliedAt)}</p>
                  </div>
                  <div className="flex gap-1"><MatchBadge percent={a.matchPercent} /><StatusBadge status={a.status} label={a.statusLabel} /></div>
                </div>
                {a.stages && <Stages stages={a.stages} />}
                {live && a.pendingWith && <p className="text-sm">Waiting for: <b>{a.pendingWith.role === 'HR' ? 'HR' : a.pendingWith.role === 'HIRING_MANAGER' ? 'hiring manager (shortlisting)' : 'current manager'}{a.pendingWith.name ? ` (${a.pendingWith.name})` : ''}</b></p>}
                {a.releaseDate && <p className="text-sm">Release date: {fmtDate(a.releaseDate)}{a.effectiveDate && <> · Joining: <b>{fmtDate(a.effectiveDate)}</b></>}</p>}
                {a.blockedReason && <Alert variant="destructive"><AlertDescription>Transfer is on hold: {a.blockedReason.replaceAll('_', ' ').toLowerCase()}. HR is looking into it.</AlertDescription></Alert>}
                {a.managerComment && <p className="bg-muted/50 rounded-md p-2 text-sm"><b>Manager's note:</b> {a.managerComment}</p>}
                {a.shortlistReason && <p className="bg-muted/50 rounded-md p-2 text-sm"><b>Not shortlisted because:</b> {a.shortlistReason}</p>}
                {a.interviewRounds?.length ? (
                  <ul className="text-sm">
                    {a.interviewRounds.filter((r) => !r.cancelled).map((r) => (
                      <li key={r.id}>Round {r.seq}: {r.name} · {fmtDateTime(r.scheduledAt)} · {r.mode === 'ONLINE' ? 'Online' : 'In person'}{r.venueOrLink ? ` (${r.venueOrLink})` : ''}{r.result ? ` — ${r.result}` : ''}</li>
                    ))}
                  </ul>
                ) : null}
                <div className="flex gap-2">
                  {view === 'mine' && live && ['APPLIED', 'MANAGER_APPROVED', 'SHORTLISTED', 'IN_INTERVIEWS'].includes(a.status) && (
                    <ConfirmButton disabled={act.isPending} destructive onConfirm={() => act.mutate({ id: a.applicationId, what: 'withdrawal' })}
                      title="Withdraw this application?" description="You can then apply for another role. Your manager and HR will see it was withdrawn." confirmLabel="Withdraw">Withdraw</ConfirmButton>
                  )}
                  {isHr && view === 'assigned' && a.status === 'APPLIED' && (
                    <Button size="sm" variant="outline" disabled={act.isPending} onClick={() => act.mutate({ id: a.applicationId, what: 'reminders' }, { onSuccess: () => setNote(`Reminder sent to the manager for ${a.employee.name}.`) })}>
                      <Bell className="size-4" /> Remind manager
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
      <div className="mt-4"><ErrorNote error={act.error} /></div>
    </>
  );
}

/** Team progress: managers see their direct reports; HR sees the employees they look after. */
export function TeamPage() {
  const { user } = useSession();
  const hr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  return <ApplicationsPage view={hr ? 'assigned' : 'team'} />;
}
