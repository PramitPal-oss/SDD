import { useEffect, useMemo, useState } from 'react';
import { BadgeCheck, Building2, Info, LogIn } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { Combobox, type ComboboxOption } from '@/components/ui/combobox';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import {
  searchPortalAccounts as defaultSearchAccounts,
  type PortalAccount,
  type PortalAccountPage
} from './authApi';
import { useSession } from './SessionProvider';

interface Props {
  searchAccounts?: (search: string) => Promise<PortalAccountPage>;
}

export function LoginPage({ searchAccounts = defaultSearchAccounts }: Props) {
  const { signIn, signingIn } = useSession();
  const [search, setSearch] = useState('');
  const [page, setPage] = useState<PortalAccountPage | null>(null);
  const [searching, setSearching] = useState(false);
  const [selected, setSelected] = useState('');
  const [chosen, setChosen] = useState<PortalAccount | null>(null);
  const [message, setMessage] = useState('');

  const debouncedSearch = useDebouncedValue(search);

  /*
   * The portal user list is searched on the server. An imported organisation has hundreds of
   * sign-in accounts, so downloading all of them and filtering in the browser would get slower
   * with every employee imported — and this endpoint is reachable before sign-in.
   */
  useEffect(() => {
    let active = true;
    setSearching(true);
    searchAccounts(debouncedSearch)
      .then((result) => { if (active) setPage(result); })
      .catch(() => {
        if (!active) return;
        setPage({ accounts: [], total: 0, truncated: false });
        setMessage('Portal users could not be loaded. Please try again.');
      })
      .finally(() => { if (active) setSearching(false); });
    return () => { active = false; };
  }, [searchAccounts, debouncedSearch]);

  const options = useMemo<ComboboxOption[]>(
    () => (page?.accounts ?? []).map((account) => ({
      value: account.portalUserId,
      label: `${account.displayName} — ${account.primaryRoleLabel}`,
      description: account.portalUserId
    })),
    [page]
  );

  const select = (portalUserId: string) => {
    setSelected(portalUserId);
    // Remembered, because the next search may no longer contain the chosen account.
    setChosen(page?.accounts.find((account) => account.portalUserId === portalUserId) ?? null);
  };

  const submit = async () => {
    if (!selected || signingIn) return;
    setMessage('');
    try {
      await signIn(selected);
    } catch {
      setMessage('Sign-in failed. Select a portal user and try again.');
    }
  };

  return (
    <main className="bg-background flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-md">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <div className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-xl shadow-sm">
            <Building2 className="size-6" />
          </div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">One-Point Employee Portal</h1>
            <p className="text-muted-foreground text-sm">Employee Internal Transfer</p>
          </div>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>
              Search for the portal user you are signing in as to continue to the internal transfer
              journey.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="portal-user">Portal user</Label>
              {page === null ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Combobox
                  id="portal-user"
                  aria-label="Portal user"
                  value={selected}
                  onChange={select}
                  options={options}
                  onSearchChange={setSearch}
                  loading={searching}
                  disabled={signingIn}
                  placeholder="Select a portal user"
                  // Name and portal user id only: the endpoint is reachable before sign-in, so it
                  // must not be searchable by a value it never returns.
                  searchPlaceholder="Search by name or portal user ID…"
                  emptyMessage="No portal user matches that search."
                  footnote={
                    page.truncated
                      ? `Showing ${page.accounts.length} of ${page.total} matches. Keep typing to narrow the list.`
                      : undefined
                  }
                />
              )}
            </div>

            {chosen && (
              <div className="bg-muted/50 flex items-center gap-3 rounded-lg border p-3">
                <BadgeCheck className="text-primary size-5 shrink-0" />
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{chosen.displayName}</span>
                  <div className="flex flex-wrap gap-1">
                    {chosen.roles.map((role) => (
                      <Badge key={role} variant="secondary">{role}</Badge>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {message && (
              <Alert variant="destructive">
                <AlertDescription>{message}</AlertDescription>
              </Alert>
            )}

            <Button className="w-full" disabled={!selected || signingIn} onClick={() => void submit()}>
              <LogIn className="size-4" />
              {signingIn ? 'Signing in…' : 'Sign in'}
            </Button>
          </CardContent>

          <CardFooter>
            {/*
              ADR-0001: this deployment selects an existing portal user and performs no credential
              check. Saying so on the screen keeps it from being mistaken for production sign-in.
            */}
            <Alert variant="info" role="note">
              <Info />
              <AlertDescription>
                This assessment deployment identifies you by selecting an existing portal user. No
                password is checked here — in the hosting portal, authentication is performed by the
                organisation's identity provider.
              </AlertDescription>
            </Alert>
          </CardFooter>
        </Card>
      </div>
    </main>
  );
}
