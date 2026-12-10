import { useEffect, useState } from 'react';
import { Briefcase } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useDebouncedValue } from '@/lib/useDebouncedValue';
import { searchAccounts, type Account } from './authApi';
import { useSession } from './SessionProvider';

export function LoginPage() {
  const { signIn, signingIn } = useSession();
  const [search, setSearch] = useState('');
  const [accounts, setAccounts] = useState<Account[] | null>(null);
  const [message, setMessage] = useState('');
  const debounced = useDebouncedValue(search);

  useEffect(() => {
    let live = true;
    searchAccounts(debounced).then((r) => live && setAccounts(r.items)).catch(() => live && setMessage('The people list could not be loaded.'));
    return () => { live = false; };
  }, [debounced]);

  const choose = async (a: Account) => {
    setMessage('');
    try { await signIn(a.userId); } catch { setMessage('Sign-in failed. Please try again.'); }
  };

  return (
    <main className="bg-background flex min-h-screen items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="mb-6 flex flex-col items-center gap-3 text-center">
          <div className="bg-primary text-primary-foreground flex size-12 items-center justify-center rounded-xl"><Briefcase className="size-6" /></div>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">Internal Job Postings</h1>
            <p className="text-muted-foreground text-sm">Find your next role inside the company</p>
          </div>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Sign in</CardTitle>
            <CardDescription>Demo sign-in: pick who you are. No password is needed here.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Input placeholder="Search by name or employee code…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search people" />
            {message && <Alert variant="destructive"><AlertDescription>{message}</AlertDescription></Alert>}
            <ul className="max-h-80 divide-y overflow-auto rounded-md border">
              {accounts?.map((a) => (
                <li key={a.userId}>
                  <Button variant="ghost" disabled={signingIn} onClick={() => void choose(a)} className="h-auto w-full justify-between rounded-none px-3 py-2 font-normal">
                    <span><span className="font-medium">{a.displayName}</span> <span className="text-muted-foreground">· {a.employeeCode} · {a.department}</span></span>
                    <span className="flex gap-1">{a.roles.map((r) => <Badge key={r} variant="secondary">{r.replace('_', ' ')}</Badge>)}</span>
                  </Button>
                </li>
              ))}
              {accounts?.length === 0 && <li className="text-muted-foreground p-3 text-sm">Nobody matches. If this is a fresh system, the Super Administrator (E900) must import employees first.</li>}
            </ul>
          </CardContent>
        </Card>
      </div>
    </main>
  );
}
