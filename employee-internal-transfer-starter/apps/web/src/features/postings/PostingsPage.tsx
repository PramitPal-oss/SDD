import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { ConfirmButton } from '@/components/confirm-button';
import { del, get, post, type Page, type Posting } from '@/lib/api';
import { Empty, ErrorNote, Loading, PageTitle, StatusBadge, fmtDate } from '@/components/ui-bits';
import { useSession } from '@/features/auth/SessionProvider';
import { useState } from 'react';

export function PostingsPage() {
  const qc = useQueryClient();
  const { user } = useSession();
  const hr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  const list = useQuery({ queryKey: ['postings'], queryFn: () => get<Page<Posting>>('/job-postings', { limit: 100 }) });
  const run = useMutation({
    mutationFn: async (a: { id: string; what: 'publish' | 'withdrawal' | 'delete' | 'reassign'; owner?: string }) => {
      if (a.what === 'delete') return del(`/job-postings/${a.id}`);
      if (a.what === 'reassign') return post(`/job-postings/${a.id}/reassignment`, { ownerCode: a.owner });
      return post(`/job-postings/${a.id}/${a.what}`);
    },
    onSuccess: () => qc.invalidateQueries()
  });
  const [owner, setOwner] = useState('');

  return (
    <>
      <PageTitle title="Job postings" hint={hr ? 'Postings for the departments you serve, and your own.' : 'Roles you are hiring for.'}>
        <Button asChild><Link to="/postings/new"><Plus className="size-4" /> New posting</Link></Button>
      </PageTitle>
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      <div className="space-y-3">
        {list.data?.items.length === 0 && <Empty>No postings yet. Start with “New posting”.</Empty>}
        {list.data?.items.map((p) => (
          <Card key={p.id}>
            <CardContent className="space-y-2">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-semibold">{p.title} <span className="text-muted-foreground text-sm font-normal">· {p.id}</span></h2>
                  <p className="text-muted-foreground text-sm">{p.department}, {p.location} · {p.openings} opening(s) · closes {fmtDate(p.closingDate)} · hiring manager {p.hiringManager.name}</p>
                </div>
                <div className="flex gap-1">
                  <StatusBadge status={p.status} />
                  {p.closedReason && <Badge variant="outline">{p.closedReason === 'FILLED' ? 'filled' : 'closing date passed'}</Badge>}
                </div>
              </div>
              {p.needsReassignment && (
                <div className="bg-warning/15 flex flex-wrap items-center gap-2 rounded-md p-2 text-sm">
                  <span>The owner of this posting has left or moved. {hr ? 'Hand it to a new owner:' : 'HR will reassign it.'}</span>
                  {hr && (<>
                    <Input className="h-8 w-32" placeholder="Employee code" value={owner} onChange={(e) => setOwner(e.target.value)} />
                    <Button size="sm" onClick={() => run.mutate({ id: p.id, what: 'reassign', owner })}>Reassign</Button>
                  </>)}
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                {p.status === 'DRAFT' && (<>
                  <Button size="sm" asChild variant="outline"><Link to={`/postings/${p.id}/edit`}>Edit</Link></Button>
                  <Button size="sm" onClick={() => run.mutate({ id: p.id, what: 'publish' })}>Publish</Button>
                  <ConfirmButton variant="ghost" destructive onConfirm={() => run.mutate({ id: p.id, what: 'delete' })}
                    title="Delete this draft?" description="The draft will be removed. This cannot be undone." confirmLabel="Delete">Delete</ConfirmButton>
                </>)}
                {p.status !== 'DRAFT' && <Button size="sm" variant="outline" asChild><Link to={`/postings/${p.id}/applicants`}>Applicants</Link></Button>}
                {p.status === 'OPEN' && (
                  <ConfirmButton variant="ghost" destructive onConfirm={() => run.mutate({ id: p.id, what: 'withdrawal' })}
                    title="Withdraw this posting?" description="Every live application against it will end, and each employee and their manager will be told." confirmLabel="Withdraw">Withdraw</ConfirmButton>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="mt-4"><ErrorNote error={run.error} /></div>
    </>
  );
}
