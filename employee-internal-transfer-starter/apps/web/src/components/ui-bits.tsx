import type { ReactNode } from 'react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { errMsg } from '@/lib/api';

export function PageTitle({ title, hint, children }: { title: string; hint?: string; children?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {hint && <p className="text-muted-foreground mt-1 text-sm">{hint}</p>}
      </div>
      {children}
    </div>
  );
}

export function ErrorNote({ error }: { error: unknown }) {
  if (!error) return null;
  return <Alert variant="destructive"><AlertDescription className="whitespace-pre-line">{errMsg(error)}</AlertDescription></Alert>;
}

export function Loading() {
  return <div className="space-y-3" aria-busy="true"><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" /></div>;
}

export function Empty({ children }: { children: ReactNode }) {
  return <p className="text-muted-foreground rounded-lg border border-dashed p-8 text-center text-sm">{children}</p>;
}

export function MatchBadge({ percent }: { percent: number }) {
  return <Badge variant={percent >= 70 ? 'success' : percent >= 40 ? 'warning' : 'secondary'}>{percent}% match</Badge>;
}

const TONE: Record<string, 'success' | 'warning' | 'destructive' | 'secondary' | 'default'> = {
  SELECTED: 'success', TRANSFERRED: 'success', MANAGER_APPROVED: 'warning', SHORTLISTED: 'default', IN_INTERVIEWS: 'default', APPLIED: 'warning',
  OPEN: 'success', DRAFT: 'secondary', CLOSED: 'secondary', WITHDRAWN: 'secondary'
};
export function StatusBadge({ status, label }: { status: string; label?: string }) {
  return <Badge variant={TONE[status] ?? 'destructive'}>{label ?? status.replaceAll('_', ' ').toLowerCase()}</Badge>;
}

export function Chips({ items, tone }: { items: { name: string; matched?: boolean }[]; tone?: 'must' | 'good' }) {
  if (!items.length) return <span className="text-muted-foreground text-sm">None</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {items.map((s) => (
        <Badge key={s.name} variant={s.matched === undefined ? 'outline' : s.matched ? 'success' : 'secondary'}
          className={tone === 'must' && s.matched === false ? 'line-through' : ''}>{s.name}</Badge>
      ))}
    </div>
  );
}

export const fmtDate = (d: string | null | undefined) => (d ? new Date(d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '—');
export const fmtDateTime = (d: string) => new Date(d).toLocaleString(undefined, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
