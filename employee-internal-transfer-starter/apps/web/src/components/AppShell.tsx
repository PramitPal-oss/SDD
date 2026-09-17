import type { ReactNode } from 'react';
import { Building2, LogOut } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { primaryRoleLabel, type NavigationItem, type View } from '@/features/auth/roles';
import type { SignedInUser } from '@/features/auth/authApi';

interface Props {
  user: SignedInUser;
  navigation: NavigationItem[];
  view: View;
  onNavigate: (view: View) => void;
  onSignOut: () => void;
  children: ReactNode;
}

export function AppShell({ user, navigation, view, onNavigate, onSignOut, children }: Props) {
  const initials = user.displayName
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="bg-background min-h-screen">
      <header className="bg-card/80 sticky top-0 z-10 border-b backdrop-blur">
        <div className="mx-auto flex w-full max-w-5xl items-center gap-4 px-6 py-3">
          <div className="bg-primary text-primary-foreground flex size-9 shrink-0 items-center justify-center rounded-lg">
            <Building2 className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold">One-Point Employee Portal</p>
            <p className="text-muted-foreground truncate text-xs">Employee Internal Transfer</p>
          </div>

          {/* BR-024: who is signed in, and the role they are acting under, is always visible. */}
          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight font-medium">{user.displayName}</p>
              <p className="text-muted-foreground text-xs leading-tight">
                {primaryRoleLabel(user.roles)}
              </p>
            </div>
            <div
              aria-hidden="true"
              className="bg-secondary text-secondary-foreground flex size-9 items-center justify-center rounded-full text-xs font-semibold"
            >
              {initials}
            </div>
            <Button variant="ghost" size="sm" onClick={onSignOut}>
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sign out</span>
            </Button>
          </div>
        </div>

        <Separator />

        <nav
          aria-label="Internal transfer navigation"
          className="mx-auto flex w-full max-w-5xl flex-wrap gap-1 px-6 py-2"
        >
          {navigation.map((item) => (
            <button
              key={item.view}
              type="button"
              aria-current={view === item.view ? 'page' : undefined}
              onClick={() => onNavigate(item.view)}
              className={cn(
                'rounded-md px-3 py-1.5 text-sm font-medium transition-colors',
                'focus-visible:ring-ring/50 outline-none focus-visible:ring-[3px]',
                view === item.view
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:bg-accent hover:text-accent-foreground'
              )}
            >
              {item.label}
            </button>
          ))}
          <div className="ml-auto flex items-center gap-1">
            {user.roles.map((role) => (
              <Badge key={role} variant="outline">{role}</Badge>
            ))}
          </div>
        </nav>
      </header>

      <main className="mx-auto w-full max-w-5xl px-6 py-8">{children}</main>
    </div>
  );
}
