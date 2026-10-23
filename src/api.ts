import type { AdminSubjectRow, SubjectContent } from './admin/types';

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
  title?: string | null;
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
  activityLog?: Record<string, number>;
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

// API base. Same-origin '/api/v1' by default: the Vite dev server proxies /api
// to the backend (see vite.config.ts), and the nginx/Docker deployment serves
// the SPA and the API from one origin. A split deployment (e.g. frontend on
// Vercel, API on its own host — where no proxy exists and relative calls 404
// inside the CDN) sets VITE_API_BASE_URL at build time to the FULL public base
// including the /api/v1 prefix, e.g. https://api.example.com/api/v1.
const configuredApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
export const apiUrl: string = configuredApiBase || '/api/v1';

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

/** Typed API error carrying the HTTP status so callers can branch (e.g. 409 →
 *  re-hydrate for H9). Message format is unchanged from the old string throws, so
 *  existing `err.message` consumers keep working. */
export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly body: string,
  ) {
    super(`API error ${status}: ${body}`);
    this.name = 'ApiError';
  }
}

const parseResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const payload = await response.text();
    throw new ApiError(response.status, payload);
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

/** Begin a password reset (C3). Always succeeds silently server-side (no account
 *  enumeration); surfaces rate-limit (429) via a thrown ApiError. */
export const requestPasswordReset = async (email: string): Promise<void> => {
  const res = await fetch(`${apiUrl}/auth/password-reset/request`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email }),
  });
  await parseResponse<{ detail: string }>(res);
};

/** Complete a password reset with the emailed token (C3). Throws ApiError(400) on
 *  an invalid/expired/used token. */
export const confirmPasswordReset = async (
  token: string,
  newPassword: string,
): Promise<void> => {
  const res = await fetch(`${apiUrl}/auth/password-reset/confirm`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ token, new_password: newPassword }),
  });
  await parseResponse<{ detail: string }>(res);
};

/** (Re)send the current user's verification email (H12). */
export const resendVerificationEmail = async (): Promise<{ detail: string }> => {
  return authFetch<{ detail: string }>(`${apiUrl}/auth/verify-email/send`, {
    method: 'POST',
  });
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
  expectedVersion?: number,
): Promise<UserProgressPayload> => {
  // H9: when expectedVersion is provided, the server rejects a stale overwrite
  // with 409 (surfaced as ApiError(409)) instead of clobbering a newer save.
  const query =
    expectedVersion != null ? `?expected_version=${expectedVersion}` : '';
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me${query}`, {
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

export type QuizQuestion = {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
};

/** Generate an AI quiz for a subject. The server validates every question's shape
 *  (exactly 4 options, correctIndex in range) before returning it. */
export const generateQuiz = async (params: {
  subject: string;
  topics?: string[];
  count?: number;
  difficulty?: string;
}): Promise<QuizQuestion[]> => {
  const data = await authFetch<{ questions: QuizQuestion[] }>(`${apiUrl}/ai/quiz`, {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return data.questions;
};

// ---------------------------------------------------------------------------
// Admin content CMS (superuser-only; 403s for everyone else)
// ---------------------------------------------------------------------------

export const fetchAdminSubjects = (): Promise<AdminSubjectRow[]> =>
  authFetch<AdminSubjectRow[]>(`${apiUrl}/admin/subjects`, { method: 'GET' });

export const fetchAdminSubjectContent = (slug: string): Promise<SubjectContent> =>
  authFetch<SubjectContent>(`${apiUrl}/admin/subjects/${slug}/content`, { method: 'GET' });

export const saveAdminSubjectContent = (
  slug: string,
  content: SubjectContent,
  expectedVersion?: number,
): Promise<{ contentVersion: number }> => {
  // Optimistic concurrency: the server rejects with 409 (ApiError) if the subject
  // was edited elsewhere since expectedVersion was loaded.
  const query = expectedVersion != null ? `?expected_version=${expectedVersion}` : '';
  return authFetch<{ contentVersion: number }>(`${apiUrl}/admin/subjects/${slug}/content${query}`, {
    method: 'PUT',
    body: JSON.stringify(content),
  });
};
