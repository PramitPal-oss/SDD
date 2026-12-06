import { type ReactNode } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Briefcase, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { get } from '@/lib/api';
import type { Capability, SignedInUser } from '@/features/auth/authApi';

interface NavItem { to: string; label: string; show: (c: Capability[]) => boolean }
const has = (c: Capability[], ...w: Capability[]) => w.some((x) => c.includes(x));
const HEADS: Capability[] = ['CEO', 'CTO', 'HEAD_HR', 'HEAD_OPS', 'SUPER_ADMIN'];

export const NAV: NavItem[] = [
  { to: '/openings', label: 'Job openings', show: () => true },
  { to: '/applications', label: 'My applications', show: () => true },
  { to: '/decisions', label: 'Approvals', show: (c) => has(c, 'MANAGER') },
  { to: '/postings', label: 'Job postings', show: (c) => has(c, 'MANAGER', 'HR', 'HRVP') },
  { to: '/team', label: 'Team progress', show: (c) => has(c, 'MANAGER', 'HR', 'HRVP') },
  { to: '/interviews', label: 'Interviews', show: (c) => has(c, 'HR', 'HRVP') },
  { to: '/oversight', label: 'Overview', show: (c) => has(c, ...HEADS) },
  { to: '/admin', label: 'Admin', show: (c) => has(c, 'SUPER_ADMIN') }
];

export function AppShell({ user, onSignOut, children }: { user: SignedInUser; onSignOut: () => void; children: ReactNode }) {
  const unread = useQuery({ queryKey: ['unread'], queryFn: () => get<{ count: number }>('/notifications/unread-count'), refetchInterval: 30000 });
  const docsUrl = `${(import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:4000/api')}/docs`;
  return (
    <div className="bg-background min-h-screen">
      <header className="bg-card/80 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-6 py-3">
          <div className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-lg"><Briefcase className="size-5" /></div>
          <p className="flex-1 text-sm font-semibold">Internal Job Postings</p>
          <a href={docsUrl} target="_blank" rel="noreferrer" className="text-muted-foreground hover:text-foreground text-xs underline">API docs (Swagger)</a>
          <Link to="/notifications" aria-label="Notifications" className="hover:bg-accent relative rounded-md p-2">
            <Bell className="size-5" />
            {!!unread.data?.count && <span className="bg-destructive text-destructive-foreground absolute -top-0.5 -right-0.5 rounded-full px-1.5 text-[10px] font-semibold">{unread.data.count}</span>}
          </Link>
          <div className="hidden text-right sm:block">
            <p className="text-sm leading-tight font-medium">{user.displayName}</p>
            <p className="text-muted-foreground text-xs leading-tight">{user.employeeCode}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onSignOut}><LogOut className="size-4" /><span className="hidden sm:inline">Sign out</span></Button>
        </div>
        <nav aria-label="Main" className="mx-auto flex w-full max-w-6xl flex-wrap gap-1 px-6 pb-2">
          {NAV.filter((n) => n.show(user.capabilities)).map((n) => (
            <NavLink key={n.to} to={n.to} className={({ isActive }) => cn('rounded-md px-3 py-1.5 text-sm font-medium transition-colors', isActive ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent')}>{n.label}</NavLink>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
