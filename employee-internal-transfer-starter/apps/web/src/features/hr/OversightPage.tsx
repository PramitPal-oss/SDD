import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { get } from '@/lib/api';
import { ErrorNote, Loading, PageTitle, fmtDate } from '@/components/ui-bits';

interface Summary {
  period: { from: string; to: string };
  postings: { totals: Record<string, number>; byDepartment: { department: string; published: number; open: number; closed: number; withdrawn: number }[] };
  applications: { total: number; byStatus: Record<string, number> };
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
          <Tile label="Postings published" value={s.postings.totals.published} hint={`${s.postings.totals.open} open · ${s.postings.totals.closed} closed`} />
          <Tile label="Applications" value={s.applications.total} />
          <Tile label="Average time to fill" value={avg(s.timeToFill.averageDaysToFill)} hint={`${s.timeToFill.filledPostings} filled`} />
          <Tile label="Manager decision time" value={avg(s.managerDecisions.averageDaysToDecide)} hint={`${s.managerDecisions.stillWaitingMoreThanFiveDays} waiting over 5 days`} />
          <Tile label="Rejected by managers" value={s.rejections.byManager} />
          <Tile label="Not shortlisted" value={s.rejections.notShortlisted} />
          <Tile label="Rejected after interview" value={s.rejections.afterInterview} />
        </div>
        <Card>
          <CardHeader><CardTitle>Movement between departments</CardTitle></CardHeader>
          <CardContent><table className="w-full text-sm">
            <thead><tr className="text-muted-foreground text-left"><th>Department</th><th>Moved in</th><th>Moved out</th><th>Net</th></tr></thead>
            <tbody>{s.movement.map((m) => <tr key={m.department} className="border-t"><td className="py-1">{m.department}</td><td>{m.movedIn}</td><td>{m.movedOut}</td><td className={m.net < 0 ? 'text-destructive' : ''}>{m.net > 0 ? `+${m.net}` : m.net}</td></tr>)}</tbody>
          </table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Postings by department</CardTitle></CardHeader>
          <CardContent><table className="w-full text-sm">
            <thead><tr className="text-muted-foreground text-left"><th>Department</th><th>Published</th><th>Open</th><th>Closed</th><th>Withdrawn</th></tr></thead>
            <tbody>{s.postings.byDepartment.map((d) => <tr key={d.department} className="border-t"><td className="py-1">{d.department}</td><td>{d.published}</td><td>{d.open}</td><td>{d.closed}</td><td>{d.withdrawn}</td></tr>)}</tbody>
          </table></CardContent>
        </Card>
        <Card>
          <CardHeader><CardTitle>Applications by status</CardTitle></CardHeader>
          <CardContent className="flex flex-wrap gap-4 text-sm">
            {Object.entries(s.applications.byStatus).map(([k, v]) => <span key={k}>{k.replaceAll('_', ' ').toLowerCase()}: <b>{v}</b></span>)}
          </CardContent>
        </Card>
      </div>)}
    </>
  );
}
