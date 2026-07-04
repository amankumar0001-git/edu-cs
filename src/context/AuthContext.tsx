import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  fetchMe,
  login as apiLogin,
  loginGuest as apiLoginGuest,
  logout as apiLogout,
  register as apiRegister,
  setAuthLostHandler,
  tokenStore,
  upgradeGuest as apiUpgradeGuest,
  type AuthUser,
} from '../api';

type AuthStatus = 'loading' | 'authenticated' | 'anonymous';

type AuthContextValue = {
  user: AuthUser | null;
  status: AuthStatus;
  isGuest: boolean;
  login: (email: string, password: string) => Promise<void>;
  signup: (email: string, password: string, fullName?: string) => Promise<void>;
  continueAsGuest: () => Promise<void>;
  upgradeGuest: (email: string, password: string, fullName?: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  /** Adopt tokens obtained out-of-band (e.g. the Google OAuth redirect). */
  hydrateFromTokens: (access: string, refresh: string) => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');

  const loadUser = useCallback(async () => {
    if (!tokenStore.hasSession()) {
      setUser(null);
      setStatus('anonymous');
      return;
    }
    try {
      const me = await fetchMe();
      setUser(me);
      setStatus('authenticated');
    } catch {
      // fetchMe (via authFetch) clears the tokens on a genuine auth failure and
      // fires the auth-lost handler. If the tokens are gone, we're anonymous.
      // If they remain, this was a network/5xx blip — keep the session rather
      // than logging the user out; authed calls will recover or trigger auth-lost.
      if (!tokenStore.hasSession()) {
        setUser(null);
        setStatus('anonymous');
      } else {
        setStatus((prev) => (prev === 'loading' ? 'authenticated' : prev));
      }
    }
  }, []);

  // Bootstrap: hydrate the current session on first mount.
  useEffect(() => {
    loadUser();
  }, [loadUser]);

  // React to an irrecoverable session loss surfaced by the API layer.
  useEffect(() => {
    setAuthLostHandler(() => {
      setUser(null);
      setStatus('anonymous');
    });
    return () => setAuthLostHandler(null);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    await apiLogin(email, password);
    await loadUser();
  }, [loadUser]);

  const signup = useCallback(
    async (email: string, password: string, fullName?: string) => {
      await apiRegister(email, password, fullName);
      await loadUser();
    },
    [loadUser],
  );

  const continueAsGuest = useCallback(async () => {
    await apiLoginGuest();
    await loadUser();
  }, [loadUser]);

  const upgradeGuest = useCallback(
    async (email: string, password: string, fullName?: string) => {
      await apiUpgradeGuest(email, password, fullName);
      await loadUser();
    },
    [loadUser],
  );

  const logout = useCallback(async () => {
    await apiLogout();
    setUser(null);
    setStatus('anonymous');
  }, []);

  const hydrateFromTokens = useCallback(
    async (access: string, refresh: string) => {
      tokenStore.set(access, refresh);
      await loadUser();
    },
    [loadUser],
  );

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      status,
      isGuest: Boolean(user?.is_guest),
      login,
      signup,
      continueAsGuest,
      upgradeGuest,
      logout,
      refreshUser: loadUser,
      hydrateFromTokens,
    }),
    [user, status, login, signup, continueAsGuest, upgradeGuest, logout, loadUser, hydrateFromTokens],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
