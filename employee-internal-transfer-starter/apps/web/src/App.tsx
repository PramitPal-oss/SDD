import { Navigate, Route, Routes } from 'react-router-dom';
import { LoginPage } from './features/auth/LoginPage';
import { useSession } from './features/auth/SessionProvider';
import { AppShell } from './components/AppShell';
import { Skeleton } from '@/components/ui/skeleton';
import { OpeningsPage } from './features/openings/OpeningsPage';
import { ApplicationsPage, TeamPage } from './features/applications/ApplicationsPage';
import { NotificationsPage } from './features/applications/NotificationsPage';
import { PostingsPage } from './features/postings/PostingsPage';
import { PostingForm } from './features/postings/PostingForm';
import { ApplicantsPage } from './features/postings/ApplicantsPage';
import { DecisionsPage } from './features/postings/DecisionsPage';
import { InterviewsPage } from './features/hr/InterviewsPage';
import { OversightPage } from './features/hr/OversightPage';
import { AdminPage } from './features/admin/AdminPage';

export function App() {
  const { user, status, signOut } = useSession();
  if (status === 'pending') {
    return <main className="flex min-h-screen items-center justify-center p-6"><Skeleton className="h-32 w-full max-w-md" aria-label="Loading" /></main>;
  }
  if (!user) return <LoginPage />;
  // Menu items are a convenience only: the API checks every action again.
  return (
    <AppShell user={user} onSignOut={() => void signOut()}>
      <Routes>
        <Route path="/openings" element={<OpeningsPage />} />
        <Route path="/applications" element={<ApplicationsPage view="mine" />} />
        <Route path="/team" element={<TeamPage />} />
        <Route path="/decisions" element={<DecisionsPage />} />
        <Route path="/postings" element={<PostingsPage />} />
        <Route path="/postings/new" element={<PostingForm />} />
        <Route path="/postings/:id/edit" element={<PostingForm />} />
        <Route path="/postings/:id/applicants" element={<ApplicantsPage />} />
        <Route path="/interviews" element={<InterviewsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/oversight" element={<OversightPage />} />
        <Route path="/admin" element={<AdminPage />} />
        <Route path="*" element={<Navigate to={user.capabilities.includes('SUPER_ADMIN') && user.capabilities.length === 2 ? '/admin' : '/openings'} replace />} />
      </Routes>
    </AppShell>
  );
}
