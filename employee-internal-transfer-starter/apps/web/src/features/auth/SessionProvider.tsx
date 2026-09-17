import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../lib/apiClient';
import {
  loadCurrentSession as defaultLoadSession,
  signIn as defaultSignIn,
  signOut as defaultSignOut,
  type SignedInUser
} from './authApi';

export const SESSION_QUERY_KEY = ['session'] as const;

interface SessionContextValue {
  user: SignedInUser | null;
  status: 'pending' | 'ready' | 'error';
  signIn: (portalUserId: string) => Promise<void>;
  signOut: () => Promise<void>;
  signingIn: boolean;
  /** Discards the session and every cached view. Used when a call reports the session has gone. */
  endSession: () => void;
}

const SessionContext = createContext<SessionContextValue | null>(null);

interface Props {
  children: ReactNode;
  loadSession?: () => Promise<SignedInUser | null>;
  signIn?: (portalUserId: string) => Promise<SignedInUser>;
  signOut?: () => Promise<void>;
}

export function SessionProvider({
  children,
  loadSession = defaultLoadSession,
  signIn = defaultSignIn,
  signOut = defaultSignOut
}: Props) {
  const queryClient = useQueryClient();

  const session = useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: loadSession,
    // A 401 is answered by rendering the sign-in screen; retrying it only delays that.
    retry: false,
    staleTime: 5 * 60 * 1000
  });

  /*
   * Clearing the whole cache — not just the session — matters here. Screens cache approvals and
   * transfer requests under keys that do not include the user, so without this the next person to
   * sign in on this browser would briefly see the previous user's data.
   */
  const endSession = useCallback(() => {
    queryClient.clear();
    queryClient.setQueryData(SESSION_QUERY_KEY, null);
  }, [queryClient]);

  /*
   * A 401 from any journey call means the session has gone — expired, revoked, or signed out in
   * another tab. Returning to the sign-in screen is the honest response; leaving the user on a
   * screen whose every request fails is not (portal-authentication.AC9).
   */
  useEffect(() => {
    const interceptor = apiClient.interceptors.response.use(
      (response) => response,
      (error) => {
        const status = error?.response?.status;
        const url: string = error?.config?.url ?? '';
        // The sign-in endpoints report 401 as their normal answer; they handle it themselves.
        if (status === 401 && !url.includes('/v1/auth/')) endSession();
        return Promise.reject(error);
      }
    );
    return () => apiClient.interceptors.response.eject(interceptor);
  }, [endSession]);

  const signInMutation = useMutation({
    mutationFn: signIn,
    onSuccess: (user) => {
      queryClient.clear();
      queryClient.setQueryData(SESSION_QUERY_KEY, user);
    }
  });

  const signOutMutation = useMutation({
    mutationFn: signOut,
    // The local session ends either way: a failed sign-out must not strand the user signed in.
    onSettled: endSession
  });

  const value = useMemo<SessionContextValue>(
    () => ({
      user: session.data ?? null,
      status: session.isPending ? 'pending' : session.isError ? 'error' : 'ready',
      signIn: async (portalUserId: string) => {
        await signInMutation.mutateAsync(portalUserId);
      },
      signOut: async () => {
        await signOutMutation.mutateAsync();
      },
      signingIn: signInMutation.isPending,
      endSession
    }),
    [session.data, session.isPending, session.isError, signInMutation, signOutMutation, endSession]
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const context = useContext(SessionContext);
  if (!context) throw new Error('useSession must be used within a SessionProvider');
  return context;
}
