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

type SessionResponse = { access_token: string; token_type: string };

const configuredApiBase = (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, '');
export const apiUrl: string = configuredApiBase || '/api/v1';

// The refresh credential travels only as an HttpOnly cookie. Access tokens
// expire in memory and disappear on reload. A nonsecret user id pins refresh
// to the account that owns this tab's pending progress.
let sessionEpoch = 0;
let access: string | null = null;
let owner: number | undefined;
let shared = false;
let refreshPromise: Promise<boolean> | null = null;
let authLostHandler: (() => void) | null = null;
export const setAuthLostHandler = (fn: (() => void) | null) => { authLostHandler = fn; };

export const tokenStore = {
  getAccess: () => access,
  set(value: string) { access = value; },
  bind(userId: number, sharedDevice: boolean) {
    owner = userId;
    shared = sharedDevice;
  },
  clear() {
    sessionEpoch++;
    access = null;
    owner = undefined;
    shared = false;
    refreshPromise = null;
  },
  hasSession: () => Boolean(access),
};

export class ApiError extends Error {
  constructor(public readonly status: number, public readonly body: string) {
    super(`API error ${status}`);
    this.name = 'ApiError';
  }
}

const parseResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) throw new ApiError(response.status, await response.text());
  if (response.status === 204) return undefined as T;
  return response.json();
};

const sessionPost = (path: string, body: object, sharedDevice: boolean) =>
  fetch(`${apiUrl}/auth/${path}`, {
    method: 'POST',
    credentials: 'include',
    cache: 'no-store',
    signal: AbortSignal.timeout(15_000),
    headers: {
      'Content-Type': 'application/json',
      'X-Lattice-Session': sharedDevice ? 'shared' : 'browser',
    },
    body: JSON.stringify(body),
  });

// A cookie belongs to the whole browser. Serialize rotations across tabs
// where Web Locks are available, plus a per-tab single-flight promise.
function serialSession<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? navigator.locks.request('lattice-session', work) : work();
}

const tryRefresh = (): Promise<boolean> => {
  if (!refreshPromise) {
    const epoch = sessionEpoch;
    refreshPromise = serialSession(async () => {
      if (epoch !== sessionEpoch) return false;
      const res = await sessionPost('refresh', { expected_user_id: owner }, shared);
      if (res.status === 401) return false;
      const data = await parseResponse<SessionResponse>(res);
      if (epoch !== sessionEpoch || !data.access_token) return false;
      tokenStore.set(data.access_token);
      return true;
    }).finally(() => {
      if (epoch === sessionEpoch) refreshPromise = null;
    });
  }
  return refreshPromise;
};

export async function restoreSession(userId: number | undefined, sharedDevice: boolean) {
  owner = userId;
  shared = sharedDevice;
  return tryRefresh();
}

const authFetch = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  if (!access) throw new ApiError(401, '');
  const epoch = sessionEpoch;
  const original = access;
  const send = () => fetch(url, {
    ...init,
    credentials: init.credentials ?? 'omit',
    cache: 'no-store',
    signal: init.signal ?? AbortSignal.timeout(30_000),
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${access}`,
      ...(init.headers ?? {}),
    },
  });
  let response = await send();
  if (response.status === 401 && epoch === sessionEpoch) {
    // During initial /me lookup the account is unknown. Never substitute a
    // different tab's cookie for the user who just registered or signed in.
    const renewed = access !== original || (owner !== undefined && await tryRefresh());
    if (renewed && epoch === sessionEpoch) response = await send();
    if (response.status === 401 && epoch === sessionEpoch) {
      tokenStore.clear();
      authLostHandler?.();
    }
  }
  if (sessionEpoch !== epoch) throw new ApiError(401, '');
  const result = await parseResponse<T>(response);
  if (sessionEpoch !== epoch) throw new ApiError(401, '');
  return result;
};

const authenticate = async (path: string, payload: object, sharedDevice: boolean) => {
  tokenStore.clear();
  const epoch = sessionEpoch;
  const response = await serialSession(() => sessionPost(path, payload, sharedDevice));
  const data = await parseResponse<SessionResponse>(response);
  if (epoch !== sessionEpoch || !data.access_token) throw new ApiError(401, '');
  shared = sharedDevice;
  tokenStore.set(data.access_token);
};

export const register = (email: string, password: string, fullName?: string, sharedDevice = false) =>
  authenticate('register', { email, password, full_name: fullName }, sharedDevice);

export const login = (email: string, password: string, sharedDevice = false) =>
  authenticate('login', { email, password }, sharedDevice);

export const upgradeGuest = async (email: string, password: string, fullName?: string) => {
  const pair = await authFetch<SessionResponse>(`${apiUrl}/auth/upgrade`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'X-Lattice-Session': shared ? 'shared' : 'browser' },
    body: JSON.stringify({ email, password, full_name: fullName }),
  });
  tokenStore.set(pair.access_token);
};

export const fetchMe = () => authFetch<AuthUser>(`${apiUrl}/auth/me`, { method: 'GET' });
export const exportAccount = () => authFetch<unknown>(`${apiUrl}/auth/me/export`);
export const deleteAccount = (password?: string) =>
  authFetch<void>(`${apiUrl}/auth/me`, { method: 'DELETE', body: JSON.stringify({ password }) });

export const requestPasswordReset = async (email: string): Promise<void> => {
  await parseResponse(await sessionPost('password-reset/request', { email }, false));
};

export const confirmPasswordReset = async (token: string, newPassword: string): Promise<void> => {
  await parseResponse(await sessionPost('password-reset/confirm', { token, new_password: newPassword }, false));
};

export const confirmEmail = async (code: string): Promise<void> => {
  await parseResponse(await sessionPost('verify-email/confirm', { code }, false));
};

export const resendVerificationEmail = () =>
  authFetch<{ detail: string }>(`${apiUrl}/auth/verify-email/send`, { method: 'POST' });

export const logout = async (): Promise<void> => {
  const current = owner;
  const sharedDevice = shared;
  tokenStore.clear();
  await serialSession(async () => {
    await parseResponse(await sessionPost('logout', { expected_user_id: current }, sharedDevice));
  });
};

export const googleAvailable = async () => {
  const status = await parseResponse<{ enabled: boolean; callback_origin?: string }>(
    await fetch(`${apiUrl}/auth/google/status`, { signal: AbortSignal.timeout(8000), cache: 'no-store' }),
  );
  if (!status.enabled) return false;
  if (status.callback_origin) {
    // The state cookie is host-only. An upstream proxy's Host header cannot
    // identify the origin the browser actually used to enter the flow.
    const callback = new URL(status.callback_origin);
    const api = new URL(apiUrl, window.location.origin);
    return api.hostname === callback.hostname && api.protocol === callback.protocol;
  }
  return true;
};

export const googleLoginUrl = (sharedDevice: boolean) =>
  `${apiUrl}/auth/google/login${sharedDevice ? '?shared=true' : ''}`;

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

export const generateAIResponse = async (
  prompt: string,
  lesson: { subjectSlug?: string; topicId?: number } = {},
  signal?: AbortSignal,
): Promise<string> => {
  // The model is resolved server-side; the client never picks it.
  const data = await authFetch<{ response: string }>(`${apiUrl}/ai/generate`, {
    method: 'POST',
    body: JSON.stringify({ prompt, subjectSlug: lesson.subjectSlug, topicId: lesson.topicId }),
    signal,
  });
  if (typeof data.response !== 'string' || !data.response.trim()) throw new Error('Empty tutor response');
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
  subjectSlug?: string;
  topics?: string[];
  count?: number;
  difficulty?: string;
}, signal?: AbortSignal): Promise<QuizQuestion[]> => {
  const data = await authFetch<{ questions: QuizQuestion[] }>(`${apiUrl}/ai/quiz`, {
    method: 'POST',
    body: JSON.stringify(params),
    signal,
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
