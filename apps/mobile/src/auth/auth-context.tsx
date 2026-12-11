import { createApiClient, type ApiClient } from '@yes-broker/api-client';
import type { MyProfile, PublicUser } from '@yes-broker/schemas';
import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { API_URL } from '@/config';
import { tokenStorage } from '@/lib/token-storage';
import { unregisterPush } from '@/notifications/push-token';

type AuthState =
  | { status: 'loading' }
  | { status: 'signedOut' }
  | { status: 'signedIn'; token: string; user: MyProfile };

interface AuthContextValue {
  state: AuthState;
  api: ApiClient;
  signIn(token: string, user: PublicUser): Promise<void>;
  updateUser(user: MyProfile): void;
  signOut(): Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const tokenRef = useRef<string | null>(null);
  const api = useMemo(
    () => createApiClient({ baseUrl: API_URL, getToken: () => tokenRef.current }),
    [],
  );

  // App khulte hi purana session wapas — token valid hai to seedha chats
  useEffect(() => {
    (async () => {
      const token = await tokenStorage.get();
      if (!token) return setState({ status: 'signedOut' });
      tokenRef.current = token;
      try {
        setState({ status: 'signedIn', token, user: await api.me() });
      } catch {
        tokenRef.current = null;
        await tokenStorage.clear();
        setState({ status: 'signedOut' });
      }
    })();
  }, [api]);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      api,
      async signIn(token, user) {
        tokenRef.current = token;
        await tokenStorage.set(token);
        // Login sirf basic user deta hai; role/company /me se
        setState({ status: 'signedIn', token, user: { role: null, companyName: null, ...user } });
        api
          .me()
          .then((me) => setState((s) => (s.status === 'signedIn' ? { ...s, user: me } : s)))
          .catch(() => undefined);
      },
      updateUser(user) {
        setState((s) => (s.status === 'signedIn' ? { ...s, user } : s));
      },
      async signOut() {
        // Token hatne se pehle — API call ko login chahiye
        await unregisterPush(api);
        tokenRef.current = null;
        await tokenStorage.clear();
        setState({ status: 'signedOut' });
      },
    }),
    [state, api],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}

/** Sirf logged-in screens mein */
export function useSession() {
  const { state } = useAuth();
  if (state.status !== 'signedIn') throw new Error('Not signed in');
  return state;
}
