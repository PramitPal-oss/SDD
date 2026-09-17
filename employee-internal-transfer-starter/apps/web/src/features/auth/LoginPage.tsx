import { useEffect, useState } from 'react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue
} from '@/components/ui/select';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { Badge } from '@/components/ui/badge';
import { loadPortalAccounts as defaultLoadAccounts, type PortalAccount } from './authApi';
import { useSession } from './SessionProvider';

interface Props {
  loadAccounts?: () => Promise<PortalAccount[]>;
}

export function LoginPage({ loadAccounts = defaultLoadAccounts }: Props) {
  const { signIn, signingIn } = useSession();
  const [accounts, setAccounts] = useState<PortalAccount[] | null>(null);
  const [selected, setSelected] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    loadAccounts()
      .then((loaded) => { if (active) setAccounts(loaded); })
      .catch(() => {
        if (!active) return;
        setAccounts([]);
        setMessage('Portal users could not be loaded. Please try again.');
      });
    return () => { active = false; };
  }, [loadAccounts]);

  const submit = async () => {
    if (!selected || signingIn) return;
    setMessage('');
    try {
      await signIn(selected);
    } catch {
      setMessage('Sign-in failed. Select a portal user and try again.');
    }
  };

  const chosen = accounts?.find((account) => account.portalUserId === selected);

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
              Choose the portal user you are signing in as to continue to the internal transfer journey.
            </CardDescription>
          </CardHeader>

          <CardContent className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="portal-user">Portal user</Label>
              {accounts === null ? (
                <Skeleton className="h-9 w-full" />
              ) : (
                <Select value={selected} onValueChange={setSelected} disabled={signingIn}>
                  <SelectTrigger id="portal-user" aria-label="Portal user">
                    <SelectValue placeholder="Select a portal user" />
                  </SelectTrigger>
                  <SelectContent>
                    {accounts.map((account) => (
                      <SelectItem key={account.portalUserId} value={account.portalUserId}>
                        {account.displayName} — {account.primaryRoleLabel}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
