import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { get, post, type Page } from '@/lib/api';
import { Empty, ErrorNote, Loading, PageTitle, fmtDateTime } from '@/components/ui-bits';
import { useSession } from '@/features/auth/SessionProvider';

interface Note { id: string; type: string; title: string; body: string; read: boolean; createdAt: string }
interface Failure { employee?: string; employeeName?: string; title?: string; error?: string; [k: string]: unknown }

export function NotificationsPage() {
  const qc = useQueryClient();
  const { user } = useSession();
  const hr = !!user?.capabilities.some((c) => c === 'HR' || c === 'HRVP');
  const list = useQuery({ queryKey: ['notifications'], queryFn: () => get<Page<Note>>('/notifications', { limit: 50 }) });
  const failures = useQuery({ queryKey: ['failures'], enabled: hr, queryFn: () => get<Page<Failure>>('/hr/notification-failures') });
  const refresh = () => qc.invalidateQueries();
  const read = useMutation({ mutationFn: (id: string) => post(`/notifications/${id}/read`), onSuccess: refresh });
  const readAll = useMutation({ mutationFn: () => post('/notifications/read-all'), onSuccess: refresh });

  return (
    <>
      <PageTitle title="Notifications" hint="Updates about your applications and postings. Each one is also emailed.">
        <Button variant="outline" size="sm" onClick={() => readAll.mutate()}>Mark all as read</Button>
      </PageTitle>
      {list.isPending && <Loading />}
      <ErrorNote error={list.error} />
      {hr && !!failures.data?.items.length && (
        <Card className="border-destructive/40 mb-4"><CardContent>
          <p className="text-destructive font-medium">Emails that could not be delivered ({failures.data.total})</p>
          <p className="text-muted-foreground text-sm">The in-app message was still shown. You may want to tell these people yourself.</p>
          <ul className="mt-2 list-disc pl-5 text-sm">{failures.data.items.map((f, i) => <li key={i}>{String(f.title ?? f.employeeName ?? f.employee ?? 'Email')}</li>)}</ul>
        </CardContent></Card>
      )}
      <div className="space-y-2">
        {list.data?.items.length === 0 && <Empty>You have no notifications.</Empty>}
        {list.data?.items.map((n) => (
          <Card key={n.id} className={n.read ? 'opacity-70' : 'border-primary/40'}>
            <CardContent className="flex items-start justify-between gap-3">
              <div>
                <p className="font-medium">{n.title}</p>
                <p className="text-sm">{n.body}</p>
                <p className="text-muted-foreground mt-1 text-xs">{fmtDateTime(n.createdAt)}</p>
              </div>
              {!n.read && <Button size="sm" variant="ghost" onClick={() => read.mutate(n.id)}>Mark read</Button>}
            </CardContent>
          </Card>
        ))}
      </div>
    </>
  );
}
