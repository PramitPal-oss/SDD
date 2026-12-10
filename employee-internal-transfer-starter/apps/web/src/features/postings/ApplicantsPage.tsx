import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Field } from '@/components/ui/field';
import { get, post, type Ref } from '@/lib/api';
import { Chips, Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate } from '@/components/ui-bits';

interface Applicant {
  applicationId: string; employee: { name: string; department: string; location: string; benched: boolean }; tag: string | null;
  experienceYears: number; skills: string[]; matchPercent: number; experienceMet: boolean; relocation: boolean;
  matchedSkills: Ref[]; missingSkills: Ref[]; releaseDate: string | null; status: string; statusLabel: string; shortlistReason: string | null;
}
interface Counts {
  waitingForCurrentManager: number; released: number;
  awaitingShortlist: number; notShortlisted: number; closedBeforeShortlist: number;
  shortlisted: number; inInterviews: number; notSelected: number; selected: number; closedAfterShortlist: number;
}

/** Two lines that add up: released = to decide + not shortlisted + shortlisted (+ closed); shortlisted = its outcomes. */
function CountLine({ c }: { c: Counts }) {
  const part = (label: string, n: number) => <span key={label}>{label}: <b>{n}</b></span>;
  const join = (parts: React.ReactNode[]) => parts.flatMap((p, i) => (i ? [' · ', p] : [p]));
  return (
    <div className="text-muted-foreground mb-4 space-y-1 text-sm">
      <p>{join([
        part('Still with their manager', c.waitingForCurrentManager),
        part('Released to you', c.released)
      ])}</p>
      <p>Of the {c.released} released: {join([
        part('To decide', c.awaitingShortlist), part('Not shortlisted', c.notShortlisted), part('Shortlisted', c.shortlisted),
        ...(c.closedBeforeShortlist ? [part('Closed before a decision', c.closedBeforeShortlist)] : [])
      ])}</p>
      <p>Of the {c.shortlisted} shortlisted: {join([
        part('In interviews', c.inInterviews), part('Not selected after interview', c.notSelected), part('Selected', c.selected),
        ...(c.closedAfterShortlist ? [part('Closed (position filled or posting ended)', c.closedAfterShortlist)] : [])
      ])}</p>
    </div>
  );
}

/** The hiring manager shortlists a released applicant for interview, or declines them with a reason (BR-007.6). */
function Decide({ a }: { a: Applicant }) {
  const qc = useQueryClient();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const decide = useMutation({
    mutationFn: () => post(`/applications/${a.applicationId}/shortlist-decision`, declining ? { decision: 'NOT_SHORTLISTED', reason } : { decision: 'SHORTLISTED' }),
    onSuccess: () => qc.invalidateQueries()
  });
  return (
    <div className="space-y-2">
      {declining ? (<>
        <Field label="Reason for not shortlisting" htmlFor={`ns-${a.applicationId}`} hint="HR sees this; the employee does not.">
          <Textarea id={`ns-${a.applicationId}`} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <div className="flex gap-2">
          <Button size="sm" variant="destructive" disabled={!reason.trim() || decide.isPending} onClick={() => decide.mutate()}>Confirm: not shortlisted</Button>
          <Button size="sm" variant="ghost" onClick={() => setDeclining(false)}>Back</Button>
        </div>
      </>) : (
        <div className="flex gap-2">
          <Button size="sm" disabled={decide.isPending} onClick={() => decide.mutate()}>Shortlist for interview</Button>
          <Button size="sm" variant="outline" onClick={() => setDeclining(true)}>Not shortlist…</Button>
        </div>
      )}
      <ErrorNote error={decide.error} />
    </div>
  );
}

export function ApplicantsPage() {
  const { id } = useParams();
  const list = useQuery({ queryKey: ['applicants', id], queryFn: () => get<{ items: Applicant[]; total: number; counts: Counts }>(`/job-postings/${id}/applicants`, { limit: 100 }) });
  const c = list.data?.counts;
  return (
    <>
      <PageTitle title={`Applicants for ${id}`} hint="People released by their manager (or on the Bench), best match first. Shortlist the ones you want HR to interview.">
        <Link className="text-sm underline" to="/postings">← Back to postings</Link>
      </PageTitle>
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      {c && <CountLine c={c} />}
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>No released applicants yet.</Empty>}
        {list.data?.items.map((a) => (
          <Card key={a.applicationId}><CardContent className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{a.employee.name} {a.tag && <Badge variant="secondary" className="ml-1">{a.tag}</Badge>}</h2>
                <p className="text-muted-foreground text-sm">{a.employee.department}, {a.employee.location} · {a.experienceYears} yrs · available from {a.releaseDate ? fmtDate(a.releaseDate) : 'now'}</p>
              </div>
              <div className="flex gap-1"><MatchBadge percent={a.matchPercent} /><StatusBadge status={a.status} label={a.statusLabel} />
                {!a.experienceMet && <Badge variant="warning">Experience below ask</Badge>}{a.relocation && <Badge variant="outline">Relocation</Badge>}</div>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div><p className="mb-1 font-medium">Has</p><Chips items={a.matchedSkills} /></div>
              <div><p className="mb-1 font-medium">Missing</p><Chips items={a.missingSkills} /></div>
            </div>
            {a.shortlistReason && <p className="bg-muted/50 rounded-md p-2 text-sm"><b>Your reason:</b> {a.shortlistReason}</p>}
            {a.status === 'MANAGER_APPROVED' && <Decide a={a} />}
          </CardContent></Card>
        ))}
      </div>
    </>
  );
}
