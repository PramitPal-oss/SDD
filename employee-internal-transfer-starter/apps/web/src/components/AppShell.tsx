import { type ReactNode } from 'react';
import { NavLink, Link, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Bell, Briefcase, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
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
  const { pathname } = useLocation();
  return (
    <div className="bg-background min-h-screen">
      <header className="bg-card/80 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-6xl items-center gap-4 px-6 py-3">
          <div className="bg-primary text-primary-foreground flex size-9 items-center justify-center rounded-lg"><Briefcase className="size-5" /></div>
          <p className="flex-1 text-sm font-semibold">Internal Job Postings</p>
          <Button variant="ghost" size="icon" asChild className="relative">
            <Link to="/notifications" aria-label="Notifications">
              <Bell className="size-5" />
              {!!unread.data?.count && <Badge variant="destructive" className="absolute -top-1 -right-1 h-4 min-w-4 px-1 text-[10px]">{unread.data.count}</Badge>}
            </Link>
          </Button>
          <div className="hidden text-right sm:block">
            <p className="text-sm leading-tight font-medium">{user.displayName}</p>
            <p className="text-muted-foreground text-xs leading-tight">{user.employeeCode}</p>
          </div>
          <Button variant="ghost" size="sm" onClick={onSignOut}><LogOut className="size-4" /><span className="hidden sm:inline">Sign out</span></Button>
        </div>
        <nav aria-label="Main" className="mx-auto flex w-full max-w-6xl flex-wrap gap-1 px-6 pb-2">
          {NAV.filter((n) => n.show(user.capabilities)).map((n) => (
            <Button key={n.to} asChild size="sm" variant={pathname.startsWith(n.to) ? 'default' : 'ghost'}>
              <NavLink to={n.to}>{n.label}</NavLink>
            </Button>
          ))}
        </nav>
      </header>
      <main className="mx-auto w-full max-w-6xl px-6 py-8">{children}</main>
    </div>
  );
}
