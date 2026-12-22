import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ApiError,
  fetchMe,
  login as apiLogin,
  logout as apiLogout,
  register as apiRegister,
  restoreSession,
  setAuthLostHandler,
  tokenStore,
  upgradeGuest as apiUpgradeGuest,
  type AuthUser,
} from '../api';
import { clearProgressCache } from '../hooks/usePersistentState';
import {
  clearLegacyTokens, finishGoogle, readSessionHint, SESSION_HINT, setSessionHint,
} from '../session';

type GuestTransfer = (id: number) => void;
type Session = { user: AuthUser; shared: boolean };
type AuthContextValue = {
  user: AuthUser | null;
  status: 'loading' | 'authenticated' | 'anonymous';
  isGuest: boolean;
  isLocalGuest: boolean;
  sharedDevice: boolean;
  sessionNotice: string | null;
  login: (email: string, password: string, shared?: boolean) => Promise<void>;
  signup: (email: string, password: string, fullName?: string, shared?: boolean) => Promise<void>;
  continueAsGuest: (sharedDevice?: boolean) => Promise<void>;
  upgradeGuest: (email: string, password: string, fullName?: string, transfer?: GuestTransfer) => Promise<void>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  completeGoogle: () => Promise<void>;
};

const localGuest: AuthUser = {
  id: 0, is_active: true, is_guest: true, is_verified: false, is_superuser: false,
  full_name: null, email: null, avatar_url: null,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Undefined while restoring, null once we know there is no session.
  const [session, setSession] = useState<Session | null>();
  const [sessionNotice, setNotice] = useState<string | null>(null);
  const attempt = useRef(0);

  const publish = useCallback((user: AuthUser, shared: boolean, transfer?: GuestTransfer) => {
    if (user !== localGuest) {
      if (!user.is_active || !Number.isSafeInteger(user.id) || user.id <= 0) {
        tokenStore.clear();
        throw new ApiError(401, '');
      }
      tokenStore.bind(user.id, shared);
      transfer?.(user.id);
    }
    setSessionHint({ id: user.id, shared });
    setNotice(null);
    setSession({ user, shared });
  }, []);

  useEffect(() => {
    clearLegacyTokens();
    // The callback alone consumes the Google intent, even with an old account hint.
    if (window.location.pathname === '/auth/callback') return;
    let active = true;
    const current = () => active && attempt.current === 0;
    const hint = readSessionHint();
    async function restore() {
      if (!current()) return;
      if (!tokenStore.hasSession() && (!hint || hint.id === 0)) {
        setSession(hint ? { user: localGuest, shared: hint.shared } : null);
        return;
      }
      try {
        if (!tokenStore.hasSession() && !await restoreSession(hint!.id, hint!.shared)) {
          throw new ApiError(401, '');
        }
        if (!current()) return;
        const me = await fetchMe();
        if (hint && me.id !== hint.id) throw new ApiError(401, '');
        if (current()) publish(me, hint?.shared ?? false);
      } catch (error) {
        if (!current()) return;
        tokenStore.clear();
        if (error instanceof ApiError && error.status === 401) {
          if (readSessionHint()?.id === hint?.id) setSessionHint(null);
          if (hint?.shared) clearProgressCache(hint.id, true);
          setNotice('Your session ended. Sign in again to continue.');
        } else {
          // Preserve the hint and unsynced progress on a temporary outage.
          setNotice('We couldn’t reconnect to your account. Reload to retry or sign in again.');
        }
        setSession(null);
      }
    }
    // StrictMode probes this effect twice. Only the live mount rotates a cookie.
    void Promise.resolve().then(restore);
    return () => { active = false; };
  }, [publish]);

  useEffect(() => {
    if (!session) return;
    const { user, shared } = session;
    const endSession = () => {
      if (shared) clearProgressCache(user.id, true);
      if (readSessionHint()?.id === user.id) setSessionHint(null);
      setSession(null);
      setNotice('Your session ended. Sign in again to continue.');
    };
    const onStorage = (event: StorageEvent) => {
      if (shared || (event.key !== SESSION_HINT && event.key !== null)) return;
      if (readSessionHint()?.id === user.id) return;
      tokenStore.clear();
      endSession();
    };
    // A local guest has no remote credentials to expire. A failed upgrade
    // therefore cannot clear their guest session or its pending work.
    if (user.id !== 0) setAuthLostHandler(endSession);
    window.addEventListener('storage', onStorage);
    return () => {
      setAuthLostHandler(null);
      window.removeEventListener('storage', onStorage);
    };
  }, [session]);

  const signIn = useCallback(async (
    start: () => Promise<void>, shared: boolean, transfer?: GuestTransfer,
  ) => {
    const current = ++attempt.current;
    try {
      await start();
      const me = await fetchMe();
      if (attempt.current !== current) throw new ApiError(401, '');
      publish(me, shared, transfer);
    } catch (error) {
      if (attempt.current !== current) throw error;
      // A failed /me after registration must never lend a guest account access.
      tokenStore.clear();
      setSession((previous) => previous?.user.id === 0 ? previous : null);
      throw error;
    }
  }, [publish]);

  const login = useCallback((email: string, password: string, shared = false) =>
    signIn(() => apiLogin(email, password, shared), shared), [signIn]);

  const signup = useCallback((email: string, password: string, fullName?: string, shared = false) =>
    signIn(() => apiRegister(email, password, fullName, shared), shared), [signIn]);

  const continueAsGuest = useCallback(async (shared = false) => {
    attempt.current++;
    tokenStore.clear();
    publish(localGuest, shared);
  }, [publish]);

  const upgradeGuest = useCallback(async (
    email: string, password: string, fullName?: string, transfer?: GuestTransfer,
  ) => {
    if (!session?.user.is_guest) throw new ApiError(403, '');
    if (session.user.id === 0) {
      await signIn(() => apiRegister(email, password, fullName, session.shared), session.shared, transfer);
    } else {
      await apiUpgradeGuest(email, password, fullName);
      publish(await fetchMe(), session.shared);
    }
  }, [publish, session, signIn]);

  const logout = useCallback(async () => {
    if (!session) return;
    attempt.current++;
    const { user, shared } = session;
    if (readSessionHint()?.id === user.id) setSessionHint(null);
    setSession(null);
    if (shared || user.id !== 0) clearProgressCache(user.id, shared);
    if (user.id === 0) {
      tokenStore.clear();
      return;
    }
    try {
      await apiLogout();
    } catch {
      setNotice('Signed out here. We couldn’t reach the server to end the session. Clear this site’s cookies before leaving a shared device.');
    }
  }, [session]);

  const refreshUser = useCallback(async () => {
    if (!session || session.user.id === 0) return;
    try {
      const user = await fetchMe();
      if (user.id === session.user.id) setSession({ ...session, user });
    } catch { /* authFetch handles expiry. Keep the existing profile on network errors. */ }
  }, [session]);

  const completeGoogle = useCallback(async () => {
    attempt.current++;
    try {
      const shared = finishGoogle();
      tokenStore.clear();
      if (!await restoreSession(undefined, shared)) throw new ApiError(401, '');
      publish(await fetchMe(), shared);
    } catch (error) {
      tokenStore.clear();
      setSession(null);
      throw error;
    }
  }, [publish]);

  const value = useMemo<AuthContextValue>(() => ({
    user: session?.user ?? null,
    status: session === undefined ? 'loading' : session ? 'authenticated' : 'anonymous',
    isGuest: Boolean(session?.user.is_guest),
    isLocalGuest: session?.user.id === 0,
    sharedDevice: session?.shared ?? false,
    sessionNotice,
    login, signup, continueAsGuest, upgradeGuest, logout, refreshUser, completeGoogle,
  }), [session, sessionNotice, login, signup, continueAsGuest, upgradeGuest, logout, refreshUser, completeGoogle]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = (): AuthContextValue => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
};
