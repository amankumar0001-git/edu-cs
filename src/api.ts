import type { Semester } from './types';

export type QuizScorePayload = {
  correct: number;
  total: number;
  updatedAt: string;
};

export type UserProgressPayload = {
  profile: {
    goal: 'placements' | 'ai-ml' | 'systems' | 'research' | 'startup';
    weeklyHours: number;
    level: 'beginner' | 'steady' | 'advanced';
  };
  completedItemIds: string[];
  weakTopicIds: string[];
  notes: Record<string, string>;
  quizScores: Record<string, QuizScorePayload>;
  lastSubjectId: string | null;
};

const apiUrl = '/api/v1';
const TOKEN_STORAGE_KEY = 'roadmap_auth_token';

const getAuthToken = (): string | null => {
  if (typeof window === 'undefined') return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
};

const setAuthToken = (token: string | null) => {
  if (typeof window === 'undefined') return;
  if (token) {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  } else {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  }
};

const authHeaders = () => {
  const token = getAuthToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
};

const parseResponse = async <T>(response: Response): Promise<T> => {
  if (!response.ok) {
    const payload = await response.text();
    throw new Error(`API error ${response.status}: ${payload}`);
  }
  return response.json();
};

const authFetch = async <T>(url: string, init: RequestInit = {}): Promise<T> => {
  const headers = {
    'Content-Type': 'application/json',
    ...authHeaders(),
    ...(init.headers ?? {}),
  } as Record<string, string>;

  const response = await fetch(url, { ...init, headers });
  if (response.status === 401) {
    await loginGuest();
    const retryHeaders = {
      'Content-Type': 'application/json',
      ...authHeaders(),
      ...(init.headers ?? {}),
    } as Record<string, string>;
    const retryResponse = await fetch(url, { ...init, headers: retryHeaders });
    return parseResponse<T>(retryResponse);
  }
  return parseResponse<T>(response);
};

export const loginGuest = async (): Promise<string> => {
  const response = await fetch(`${apiUrl}/auth/guest`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
  });
  const data = await parseResponse<{ access_token: string }>(response);
  setAuthToken(data.access_token);
  return data.access_token;
};

export const login = async (email: string, password: string): Promise<string> => {
  const form = new URLSearchParams();
  form.set('username', email);
  form.set('password', password);

  const response = await fetch(`${apiUrl}/auth/access-token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: form.toString(),
  });

  const data = await parseResponse<{ access_token: string }>(response);
  setAuthToken(data.access_token);
  return data.access_token;
};

export const register = async (email: string, password: string): Promise<void> => {
  const response = await fetch(`${apiUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  await parseResponse(response);
};

export const logout = () => {
  setAuthToken(null);
};

export const fetchRoadmap = async (): Promise<Semester[]> => {
  const response = await fetch(`${apiUrl}/roadmap/`);
  return parseResponse<Semester[]>(response);
};

export const fetchProgress = async (): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me`, {
    method: 'GET',
  });
};

export const saveProgress = async (payload: UserProgressPayload): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/me`, {
    method: 'POST',
    body: JSON.stringify(payload),
  });
};

export const resetProgress = async (): Promise<UserProgressPayload> => {
  return authFetch<UserProgressPayload>(`${apiUrl}/progress/reset`, {
    method: 'POST',
  });
};

export const generateAIResponse = async (prompt: string, model = 'default'): Promise<string> => {
  const response = await fetch(`${apiUrl}/ai/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ prompt, model }),
  });
  const data = await parseResponse<{ response: string }>(response);
  return data.response;
};
