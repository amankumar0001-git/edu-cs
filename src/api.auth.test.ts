import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  confirmEmail,
  confirmPasswordReset,
  googleAvailable,
  requestPasswordReset,
  resendVerificationEmail,
  saveProgress,
  setAuthLostHandler,
  tokenStore,
  type UserProgressPayload,
} from './api';

function makeResponse(status: number, body: unknown) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

const minimalProgress: UserProgressPayload = {
  profile: { goal: 'placements', weeklyHours: 12, level: 'steady' },
  completedItemIds: [],
  weakTopicIds: [],
  notes: {},
  quizScores: {},
  lastSubjectId: null,
};

beforeEach(() => {
  localStorage.clear();
  vi.restoreAllMocks();
  setAuthLostHandler(null);
  tokenStore.set('access');
});

afterEach(() => {
  tokenStore.clear();
  vi.unstubAllGlobals();
});

describe('ApiError', () => {
  it('carries the HTTP status and body for a failed request', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => makeResponse(400, { detail: 'Invalid or expired reset token' })),
    );
    await expect(confirmPasswordReset('tok', 'newpassword123')).rejects.toBeInstanceOf(ApiError);
    await expect(confirmPasswordReset('tok', 'newpassword123')).rejects.toMatchObject({
      status: 400,
    });
  });
});

describe('Google sign-in availability', () => {
  it('checks the public state-cookie host independently of the server proxy', async () => {
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(makeResponse(200, { enabled: true, callback_origin: window.location.origin }))
      .mockResolvedValueOnce(makeResponse(200, { enabled: true, callback_origin: 'https://other.example' }))
      .mockResolvedValueOnce(makeResponse(200, { enabled: false })));
    await expect(googleAvailable()).resolves.toBe(true);
    await expect(googleAvailable()).resolves.toBe(false);
    await expect(googleAvailable()).resolves.toBe(false);
  });
});

describe('saveProgress optimistic concurrency (H9)', () => {
  it('appends ?expected_version when a version is provided', async () => {
    const fetchMock = vi.fn(async (_url?: string, _init?: RequestInit) => makeResponse(200, { ...minimalProgress, version: 6 }));
    vi.stubGlobal('fetch', fetchMock);
    await saveProgress(minimalProgress, 5);
    expect(String(fetchMock.mock.calls[0][0])).toContain('expected_version=5');
  });

  it('omits the query when no version is provided', async () => {
    const fetchMock = vi.fn(async (_url?: string, _init?: RequestInit) => makeResponse(200, minimalProgress));
    vi.stubGlobal('fetch', fetchMock);
    await saveProgress(minimalProgress);
    expect(String(fetchMock.mock.calls[0][0])).not.toContain('expected_version');
  });

  it('surfaces a 409 conflict as ApiError(409)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => makeResponse(409, { detail: { current_version: 9 } })),
    );
    await expect(saveProgress(minimalProgress, 4)).rejects.toMatchObject({ status: 409 });
  });
});

describe('password-reset + verification clients (C3/H12)', () => {
  it('posts recovery and verification codes only inside request bodies', async () => {
    const requests = vi.fn(async (_url: string, _init: RequestInit) => makeResponse(200, {}));
    vi.stubGlobal('fetch', requests);
    await confirmPasswordReset('synthetic-reset', 'example-password');
    await confirmEmail('synthetic-verify');
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/password-reset/confirm', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ token: 'synthetic-reset', new_password: 'example-password' }),
    }));
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/verify-email/confirm', expect.objectContaining({
      method: 'POST', body: JSON.stringify({ code: 'synthetic-verify' }),
    }));
    for (const [url] of requests.mock.calls) expect(url).not.toMatch(/[?#]/);
  });

  it('requestPasswordReset posts the email to the request endpoint', async () => {
    const fetchMock = vi.fn(async (_url?: string, _init?: RequestInit) => makeResponse(202, { detail: 'sent' }));
    vi.stubGlobal('fetch', fetchMock);
    await requestPasswordReset('user@example.com');
    expect(String(fetchMock.mock.calls[0][0])).toContain('/auth/password-reset/request');
    expect(String((fetchMock.mock.calls[0][1] as RequestInit).body)).toContain('user@example.com');
  });

  it('resendVerificationEmail hits the verify-email/send endpoint', async () => {
    const fetchMock = vi.fn(async (_url?: string, _init?: RequestInit) => makeResponse(202, { detail: 'sent' }));
    vi.stubGlobal('fetch', fetchMock);
    await resendVerificationEmail();
    expect(String(fetchMock.mock.calls[0][0])).toContain('/auth/verify-email/send');
  });
});
