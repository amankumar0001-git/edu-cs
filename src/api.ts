export type QuizScorePayload = {
  correct: number;
  total: number;
  updatedAt: string;
};

export type TopicStatus = 'learning' | 'revised' | 'mastered';

export type SRMetaPayload = {
  dueAt: string;
  intervalDays: number;
  ease: number;
  reps: number;
};

export type ProjectPayload = {
  status: 'idea' | 'building' | 'shipped';
  note?: string | null;
  updatedAt?: string | null;
};

export type LearnerProfilePayload = {
  goal: 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup';
  weeklyHours: number;
  level: 'beginner' | 'steady' | 'advanced';
  mode?: 'steady' | 'exam';
  examDate?: string | null;
};

export type UserProgressPayload = {
  profile: LearnerProfilePayload;
  completedItemIds: string[];
  weakTopicIds: string[];
  notes: Record<string, string>;
  quizScores: Record<string, QuizScorePayload>;
  topicStatus?: Record<string, TopicStatus>;
  srMeta?: Record<string, SRMetaPayload>;
  projects?: Record<string, ProjectPayload>;
  lastSubjectId: string | null;
  version?: number;
};

export type AuthUser = {
  id: number;
  email: string | null;
  full_name: string | null;
  is_active: boolean;
  is_guest: boolean;
  is_verified: boolean;
  is_superuser: boolean;
  avatar_url: string | null;
};

type TokenPair = {
  access_token: string;
  refresh_token: string;
  token_type: string;
};

const apiUrl = '/api/v1';
const ACCESS_KEY = 'roadmap_access_token';
const REFRESH_KEY = 'roadmap_refresh_token';

// ---------------------------------------------------------------------------
// Token store
// ---------------------------------------------------------------------------

// Bumped whenever the session is cleared (logout / auth loss). An in-flight
// refresh that resolves after a bump is discarded so it can't resurrect a
// session the user just ended.
let sessionEpoch = 0;

export const tokenStore = {
  getAccess(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(ACCESS_KEY);
  },
  getRefresh(): string | null {
    if (typeof window === 'undefined') return null;
    return window.localStorage.getItem(REFRESH_KEY);
  },
  set(access: string, refresh?: string | null) {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(ACCESS_KEY, access);
    if (refresh) window.localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    sessionEpoch += 1;
    if (typeof window === 'undefined') return;
    window.localStorage.removeItem(ACCESS_KEY);
    window.localStorage.removeItem(REFRESH_KEY);
  },
  hasSession(): boolean {
    return Boolean(this.getAccess() || this.getRefresh());
  },
};

// Handler invoked when the session is irrecoverably lost (refresh failed).
let authLostHandler: (() => void) | null = null;
export const setAuthLostHandler = (fn: (() => void) | null) => {
  authLostHandler = fn;
};

// ---------------------------------------------------------------------------
// Fetch plumbing with single-flight refresh
// ---------------------------------------------------------------------------

const parseResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`API error ${response.status}: ${payload}`);
  }
  if (response.status === 204) return undefined as T;
  return response.json();
};

const withAuth = (init: RequestInit): RequestInit => {
  const token = tokenStore.getAccess();
  return {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  };
};

let refreshPromise: Promise<boolean> | null = null;

const doRefresh = async (): Promise<boolean> => {
  const refresh = tokenStore.getRefresh();
  if (!refresh) return false;
  const epochAtStart = sessionEpoch;
  try {
    const res = await fetch(`${apiUrl}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refresh_token: refresh }),
    });
    if (!res.ok) return false;
    const data = (await res.json()) as TokenPair;
    // The user logged out (or the session was cleared) while this was in flight —
    // discard the fresh tokens so we don't resurrect a dead session.
    if (sessionEpoch !== epochAtStart) return false;
    tokenStore.set(data.access_token, data.refresh_token);
    return true;
  } catch {
    return false;
  }
};

const tryRefresh = (): Promise<boolean> => {
  if (!refreshPromise) {
    refreshPromise = doRefresh().finally(() => {
      refreshPromise = null;
    });
  }
  return refreshPromise;
};

const authFetch = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  let response = await fetch(url, withAuth(init));
  if (response.status === 401) {
    const refreshed = await tryRefresh();
    if (refreshed) {
      response = await fetch(url, withAuth(init));
      // Still unauthorized after a successful refresh — the session is dead.
      if (response.status === 401) {
        tokenStore.clear();
        authLostHandler?.();
      }
    } else {
      tokenStore.clear();
      authLostHandler?.();
    }
  }
  return parseResponse<T>(response);
};

// ---------------------------------------------------------------------------
// Auth endpoints
// ---------------------------------------------------------------------------

const storePair = (pair: TokenPair): TokenPair => {
  tokenStore.set(pair.access_token, pair.refresh_token);
  return pair;
};

export const register = async (
  email: string,
  password: string,
  fullName?: string,
): Promise<TokenPair> => {
  const res = await fetch(`${apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password, full_name: fullName }),
  });
  return storePair(await parseResponse<TokenPair>(res));
};

export const login = async (email: string, password: string): Promise<TokenPair> => {
  const res = await fetch(`${apiUrl}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return storePair(await parseResponse<TokenPair>(res));
};

export const loginGuest = async (): Promise<TokenPair> => {
  const res = await fetch(`${apiUrl}/auth/guest`, { method: 'POST' });
  return storePair(await parseResponse<TokenPair>(res));
};

export const upgradeGuest = async (
  email: string,
  password: string,
  fullName?: string,
): Promise<TokenPair> => {
  const pair = await authFetch<TokenPair>(`${apiUrl}/auth/upgrade`, {
    method: 'POST',
    body: JSON.stringify({ email, password, full_name: fullName }),
  });
  return storePair(pair);
};

export const fetchMe = async (): Promise<AuthUser> => {
  return authFetch<AuthUser>(`${apiUrl}/auth/me`, { method: 'GET' });
};

export const exchangeCode = async (code: string): Promise<TokenPair> => {
  const res = await fetch(`${apiUrl}/auth/exchange`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ code }),
  });
  return storePair(await parseResponse<TokenPair>(res));
};

export const logout = async (): Promise<void> => {
  const refresh = tokenStore.getRefresh();
  if (refresh) {
    try {
      await fetch(`${apiUrl}/auth/logout`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refresh }),
      });
    } catch {
      // best-effort revoke; clear locally regardless
    }
  }
  tokenStore.clear();
};

export const googleLoginUrl = (): string => `${apiUrl}/auth/google/login`;

// ---------------------------------------------------------------------------
// App data endpoints
// ---------------------------------------------------------------------------

export const fetchProgress = async (): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me`, { method: 'GET' });
};

export const saveProgress = async (
  payload: UserProgressPayload,
): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

/** Field-level merge on the server (maps merge, id-lists union). Use for granular
 *  updates (quiz result, revision grade) so concurrent tabs don't clobber. */
export const patchProgress = async (
  patch: Partial<UserProgressPayload>,
): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me`, {
    method: 'PATCH',
    body: JSON.stringify(patch),
  });
};

export const resetProgress = async (): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/reset`, { method: 'POST' });
};

export const generateAIResponse = async (prompt: string): Promise<string> => {
  // The model is resolved server-side; the client never picks it.
  const data = await authFetch<{ response: string }>(`${apiUrl}/ai/generate`, {
    method: 'POST',
    body: JSON.stringify({ prompt }),
  });
  return data.response;
};
