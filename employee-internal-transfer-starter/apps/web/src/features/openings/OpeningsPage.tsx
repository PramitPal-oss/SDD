import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { MapPin, Building2, CalendarDays } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { get, post, type Opening, type Page } from '@/lib/api';
import { Chips, Empty, ErrorNote, Loading, MatchBadge, PageTitle, fmtDate } from '@/components/ui-bits';

export function OpeningsPage() {
  const qc = useQueryClient();
  const [open, setOpen] = useState<string | null>(null);
  const list = useQuery({ queryKey: ['openings'], queryFn: () => get<Page<Opening> & { canApply: boolean }>('/job-openings', { limit: 50 }) });
  const apply = useMutation({
    mutationFn: (id: string) => post<{ applicationId: string; bench: boolean }>(`/job-openings/${id}/applications`),
    onSuccess: () => qc.invalidateQueries()
  });

  return (
    <>
      <PageTitle title="Job openings" hint="Open roles in other teams, best match for your skills first." />
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      {apply.isSuccess && (
        <Alert variant="success" className="mb-4"><AlertDescription>
          Application sent. {apply.data.bench ? 'You are on the Bench, so it went straight to HR.' : 'Your manager will review it first.'}{' '}
          <Link className="underline" to="/applications">Track it here</Link>.
        </AlertDescription></Alert>
      )}
      {list.data && !list.data.canApply && (
        <Alert className="mb-4"><AlertDescription>You cannot apply right now (for example, while serving notice). You can still look around.</AlertDescription></Alert>
      )}
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>No open roles match you right now. Check back soon.</Empty>}
        {list.data?.items.map((o) => (
          <Card key={o.id}>
            <CardContent className="space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="text-lg font-semibold">{o.title}</h2>
                  <p className="text-muted-foreground mt-1 flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    <span className="flex items-center gap-1"><Building2 className="size-3.5" />{o.department}</span>
                    <span className="flex items-center gap-1"><MapPin className="size-3.5" />{o.location}</span>
                    <span className="flex items-center gap-1"><CalendarDays className="size-3.5" />Apply by {fmtDate(o.closingDate)}</span>
                  </p>
                </div>
                <div className="flex flex-wrap gap-1">
                  <MatchBadge percent={o.matchPercent} />
                  {!o.experienceMet && <Badge variant="warning">Experience below ask</Badge>}
                  {o.relocation && <Badge variant="outline">Relocation</Badge>}
                </div>
              </div>
              <div className="grid gap-2 text-sm sm:grid-cols-2">
                <div><p className="mb-1 font-medium">Must-have skills</p><Chips items={o.mustHaveSkills} tone="must" /></div>
                <div><p className="mb-1 font-medium">Good to have</p><Chips items={o.goodToHaveSkills} /></div>
              </div>
              {open === o.id && (
                <div className="bg-muted/50 space-y-1 rounded-md p-3 text-sm">
                  <p>{o.description || 'No description given.'}</p>
                  <p className="text-muted-foreground">{o.openings} opening(s) · Experience {o.minExperienceYears}{o.maxExperienceYears ? `–${o.maxExperienceYears}` : '+'} years · Role {o.role}</p>
                </div>
              )}
              <div className="flex items-center gap-2">
                <Button size="sm" disabled={o.applied || !list.data?.canApply || apply.isPending} onClick={() => apply.mutate(o.id)}>
                  {o.applied ? 'Applied' : 'Apply'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setOpen(open === o.id ? null : o.id)}>{open === o.id ? 'Hide details' : 'Details'}</Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-4"><ErrorNote error={apply.error} /></div>
    </>
  );
}
