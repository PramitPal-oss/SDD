import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { get } from '@/lib/api';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { ErrorNote, Loading, PageTitle, fmtDate } from '@/components/ui-bits';

interface Summary {
  period: { from: string; to: string };
  postings: { totals: Record<string, number>; byDepartment: { department: string; published: number; open: number; closed: number; withdrawn: number }[] };
  applications: { total: number; byStatus: Record<string, number>; reached: { applied: number; released: number; shortlisted: number; interviewed: number; selected: number; transferred: number } };
  benchCount: number;
  managerDecisions: { decided: number; averageDaysToDecide: number | null; waitedMoreThanFiveDays: number; stillWaitingMoreThanFiveDays: number };
  timeToFill: { filledPostings: number; averageDaysToFill: number | null };
  movement: { department: string; movedIn: number; movedOut: number; net: number }[];
  rejections: { byManager: number; notShortlisted: number; afterInterview: number };
}

const Tile = ({ label, value, hint }: { label: string; value: string | number; hint?: string }) => (
  <Card><CardContent>
    <p className="text-muted-foreground text-sm">{label}</p>
    <p className="text-3xl font-semibold">{value}</p>
    {hint && <p className="text-muted-foreground text-xs">{hint}</p>}
  </CardContent></Card>
);

const NOW_LABEL: Record<string, string> = {
  APPLIED: 'With their manager', MANAGER_APPROVED: 'Waiting for shortlist', SHORTLISTED: 'Shortlisted, not yet interviewed',
  IN_INTERVIEWS: 'In interviews', SELECTED: 'Selected, not yet moved', TRANSFERRED: 'Transferred',
  MANAGER_REJECTED: 'Not released by manager', NOT_SHORTLISTED: 'Not shortlisted', INTERVIEW_REJECTED: 'Not selected after interview',
  WITHDRAWN: 'Withdrawn by employee', POSITION_FILLED: 'Position filled', POSTING_CLOSED: 'Posting closed',
  POSTING_WITHDRAWN: 'Posting withdrawn', EMPLOYEE_LEFT: 'Employee left'
};

export function OversightPage() {
  const q = useQuery({ queryKey: ['oversight'], queryFn: () => get<Summary>('/oversight/summary') });
  const s = q.data;
  const avg = (n: number | null) => (n === null ? '—' : `${n} days`);
  return (
    <>
      <PageTitle title="Overview" hint={s ? `Totals only, ${fmtDate(s.period.from)} to ${fmtDate(s.period.to)}. No individual names or comments are shown.` : 'Totals only.'} />
      {q.isPending && <Loading />}
      <ErrorNote error={q.error} />
      {s && (<div className="space-y-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Tile label="Postings published in the period" value={s.postings.totals.published} hint={`${s.postings.totals.closed} closed · ${s.postings.totals.withdrawn} withdrawn in the period · ${s.postings.totals.open} open right now`} />
          <Tile label="Applications made in the period" value={s.applications.total} />
          <Tile label="Average time to fill" value={avg(s.timeToFill.averageDaysToFill)} hint={`${s.timeToFill.filledPostings} filled`} />
          <Tile label="Manager decision time" value={avg(s.managerDecisions.averageDaysToDecide)} hint={`${s.managerDecisions.decided} decided in the period · ${s.managerDecisions.stillWaitingMoreThanFiveDays} waiting over 5 days right now`} />
          <Tile label="On the Bench" value={s.benchCount} hint="Active employees with no manager, right now" />
          <Tile label="Not released by their manager" value={s.rejections.byManager} hint="Ended in the period" />
          <Tile label="Not shortlisted" value={s.rejections.notShortlisted} hint="Ended in the period" />
          <Tile label="Not selected after interview" value={s.rejections.afterInterview} hint="Ended in the period" />
        </div>
        <Card>
          <CardHeader><CardTitle>How far the {s.applications.reached.applied} applications got</CardTitle></CardHeader>
          <CardContent><Table>
            <TableHeader><TableRow><TableHead>Step</TableHead><TableHead>Reached it</TableHead></TableRow></TableHeader>
            <TableBody>{([
              ['Applied', s.applications.reached.applied], ['Released by their manager', s.applications.reached.released],
              ['Shortlisted for interview', s.applications.reached.shortlisted], ['Interviewed', s.applications.reached.interviewed],
              ['Selected', s.applications.reached.selected], ['Transferred', s.applications.reached.transferred]
            ] as const).map(([label, n]) => <TableRow key={label}><TableCell>{label}</TableCell><TableCell>{n}</TableCell></TableRow>)}</TableBody>
          </Table><p className="text-muted-foreground mt-2 text-xs">Each step counts everyone who got that far, even if they later moved on or stopped.</p></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Movement between departments</CardTitle></CardHeader>
          <CardContent><Table>
            <TableHeader><TableRow><TableHead>Department</TableHead><TableHead>Moved in</TableHead><TableHead>Moved out</TableHead><TableHead>Net</TableHead></TableRow></TableHeader>
            <TableBody>{s.movement.map((m) => <TableRow key={m.department}><TableCell>{m.department}</TableCell><TableCell>{m.movedIn}</TableCell><TableCell>{m.movedOut}</TableCell><TableCell className={m.net < 0 ? 'text-destructive' : ''}>{m.net > 0 ? `+${m.net}` : m.net}</TableCell></TableRow>)}</TableBody>
          </Table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Postings by department</CardTitle></CardHeader>
          <CardContent><Table>
            <TableHeader><TableRow><TableHead>Department</TableHead><TableHead>Published</TableHead><TableHead>Open</TableHead><TableHead>Closed</TableHead><TableHead>Withdrawn</TableHead></TableRow></TableHeader>
            <TableBody>{s.postings.byDepartment.map((d) => <TableRow key={d.department}><TableCell>{d.department}</TableCell><TableCell>{d.published}</TableCell><TableCell>{d.open}</TableCell><TableCell>{d.closed}</TableCell><TableCell>{d.withdrawn}</TableCell></TableRow>)}</TableBody>
          </Table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Where those applications are now</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm">
            {Object.entries(s.applications.byStatus).map(([k, v]) => <span key={k}>{NOW_LABEL[k] ?? k}: <b>{v}</b></span>)}
          </CardContent>
        </Card>
      </div>)}
    </>
  );
}
