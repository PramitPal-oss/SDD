import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { get, type Ref } from '@/lib/api';
import { Chips, Empty, ErrorNote, Loading, MatchBadge, PageTitle, StatusBadge, fmtDate } from '@/components/ui-bits';

interface Applicant {
  applicationId: string; employee: { name: string; department: string; location: string; benched: boolean }; tag: string | null;
  experienceYears: number; skills: string[]; matchPercent: number; experienceMet: boolean; relocation: boolean;
  matchedSkills: Ref[]; missingSkills: Ref[]; releaseDate: string | null; status: string; statusLabel: string;
}

export function ApplicantsPage() {
  const { id } = useParams();
  const list = useQuery({ queryKey: ['applicants', id], queryFn: () => get<{ items: Applicant[]; total: number; counts: Record<string, number> }>(`/job-postings/${id}/applicants`, { limit: 100 }) });
  return (
    <>
      <PageTitle title={`Applicants for ${id}`} hint="Only people whose own manager has released them are listed, best match first.">
        <Link className="text-sm underline" to="/postings">← Back to postings</Link>
      </PageTitle>
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      {list.data && (
        <p className="text-muted-foreground mb-4 text-sm">
          Waiting for their manager: <b>{list.data.counts.waitingForCurrentManager}</b> · Released: <b>{list.data.counts.released}</b> · In interviews: <b>{list.data.counts.inInterviews}</b> · Selected: <b>{list.data.counts.selected}</b>
        </p>
      )}
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>No released applicants yet.</Empty>}
        {list.data?.items.map((a) => (
          <Card key={a.applicationId}><CardContent className="space-y-2">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <h2 className="font-semibold">{a.employee.name} {a.tag && <Badge variant="secondary" className="ml-1">{a.tag}</Badge>}</h2>
                <p className="text-muted-foreground text-sm">{a.employee.department}, {a.employee.location} · {a.experienceYears} yrs · available from {fmtDate(a.releaseDate)}</p>
              </div>
              <div className="flex gap-1"><MatchBadge percent={a.matchPercent} /><StatusBadge status={a.status} label={a.statusLabel} />
                {!a.experienceMet && <Badge variant="warning">Experience below ask</Badge>}{a.relocation && <Badge variant="outline">Relocation</Badge>}</div>
            </div>
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <div><p className="mb-1 font-medium">Has</p><Chips items={a.matchedSkills} /></div>
              <div><p className="mb-1 font-medium">Missing</p><Chips items={a.missingSkills} /></div>
            </div>
          </CardContent></Card>
        ))}
      </div>
    </>
  );
}
