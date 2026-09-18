import { useEffect, useState } from 'react';
import { EmployeeImportPage } from './features/employee-import/EmployeeImportPage';
import { EmployeeDetailsPage } from './features/employee-directory/EmployeeDetailsPage';
import { TransferRequestPage } from './features/transfer-request/TransferRequestPage';
import { ApprovalPage } from './features/transfer-approval/ApprovalPage';
import { TransferStatusPage } from './features/transfer-status/TransferStatusPage';
import { TransferConfirmationPage } from './features/transfer-completion/TransferConfirmationPage';
import { LoginPage } from './features/auth/LoginPage';
import { useSession } from './features/auth/SessionProvider';
import { navigationFor, type View } from './features/auth/roles';
import { AppShell } from './components/AppShell';
import { Skeleton } from '@/components/ui/skeleton';
import { Card, CardContent } from '@/components/ui/card';

export function App() {
  const { user, status, signOut } = useSession();
  const [view, setView] = useState<View | null>(null);
  const [completedRequestId, setCompletedRequestId] = useState<string | null>(null);

  const navigation = user ? navigationFor(user.roles) : [];

  // Land each user on the first screen their roles permit, and reset when the user changes.
  useEffect(() => {
    setView(navigation[0]?.view ?? null);
    setCompletedRequestId(null);
  }, [user?.portalUserId]); // eslint-disable-line react-hooks/exhaustive-deps

  if (status === 'pending') {
    return (
      <main className="bg-background flex min-h-screen items-center justify-center p-6">
        <div className="w-full max-w-md space-y-3" aria-busy="true" aria-label="Loading the portal">
          <Skeleton className="h-9 w-2/3" />
          <Skeleton className="h-32 w-full" />
        </div>
      </main>
    );
  }

  if (!user) return <LoginPage />;

  return (
    <AppShell
      user={user}
      navigation={navigation}
      view={view ?? navigation[0]?.view ?? 'request'}
      onNavigate={setView}
      onSignOut={() => void signOut()}
    >
      {/*
        Screens are chosen from the roles held rather than rendered and hidden, so a screen a user
        may not use is never mounted and never issues its API calls. The backend re-checks every
        permission regardless (portal-authentication.AC10).
      */}
      {view === 'request' && (
        <TransferRequestPage onSubmitted={() => setView('progress')} />
      )}
      {view === 'progress' && (
        <TransferStatusPage
          onViewConfirmation={(requestId) => { setCompletedRequestId(requestId); setView('confirmation'); }}
        />
      )}
      {view === 'approvals' && <ApprovalPage />}
      {view === 'confirmation' && completedRequestId && (
        <TransferConfirmationPage requestId={completedRequestId} />
      )}
      {view === 'people' && <EmployeeDetailsPage />}
      {view === 'import' && <EmployeeImportPage />}
      {navigation.length === 0 && (
        <Card>
          <CardContent>
            <p role="alert">
              Your portal account holds no internal transfer role, so there is nothing to show here.
            </p>
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}
