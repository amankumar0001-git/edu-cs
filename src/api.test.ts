import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMe, fetchProgress, login, logout, setAuthLostHandler, tokenStore } from './api';

type MockInit = { headers?: Record<string, string> };

function makeResponse(status: number, body: unknown) {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
  setAuthLostHandler(null);
  tokenStore.set('old-access');
  tokenStore.bind(17, false);
});

afterEach(() => {
  tokenStore.clear();
  setAuthLostHandler(null);
  vi.unstubAllGlobals();
});

describe('authFetch token refresh', () => {
  it('single-flights one /auth/refresh across concurrent 401s, then retries with the new token', async () => {
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (url: string, init?: MockInit) => {
      const u = String(url);
      if (u.includes('/auth/refresh')) {
        refreshCalls += 1;
        return makeResponse(200, {
          access_token: 'new-access',
          token_type: 'bearer',
        });
      }
      const auth = init?.headers?.Authorization;
      if (auth === 'Bearer new-access') return makeResponse(200, { ok: true });
      return makeResponse(401, { detail: 'unauthorized' });
    });
    vi.stubGlobal('fetch', fetchMock);

    await Promise.all([fetchMe(), fetchProgress()]);

    expect(refreshCalls).toBe(1); // single-flight, not once per request
    expect(tokenStore.getAccess()).toBe('new-access');
    expect(localStorage.length).toBe(0);
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/auth/refresh', expect.objectContaining({
      credentials: 'include', body: JSON.stringify({ expected_user_id: 17 }),
      headers: expect.objectContaining({ 'X-Lattice-Session': 'browser' }),
    }));
  });

  it('clears the session and fires the auth-lost handler when refresh fails', async () => {
    const onLost = vi.fn();
    setAuthLostHandler(onLost);
    const fetchMock = vi.fn(async (url: string) => {
      if (String(url).includes('/auth/refresh')) return makeResponse(401, { detail: 'nope' });
      return makeResponse(401, { detail: 'unauthorized' });
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchMe()).rejects.toThrow();
    expect(onLost).toHaveBeenCalledTimes(1);
    expect(tokenStore.hasSession()).toBe(false);
  });

  it('preserves the session after a temporary refresh failure', async () => {
    const onLost = vi.fn();
    setAuthLostHandler(onLost);
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce(makeResponse(401, {}))
      .mockResolvedValueOnce(makeResponse(503, {})));
    await expect(fetchProgress()).rejects.toMatchObject({ status: 503 });
    expect(onLost).not.toHaveBeenCalled();
    expect(tokenStore.hasSession()).toBe(true);
  });

  it('discards in-flight profile responses after logout, even during body decoding', async () => {
    let resolveBody!: (value: unknown) => void;
    let decoding!: () => void;
    const ready = new Promise<void>((resolve) => { decoding = resolve; });
    vi.stubGlobal('fetch', vi.fn()
      .mockResolvedValueOnce({
        ...makeResponse(200, {}),
        json: () => new Promise((resolve) => { resolveBody = resolve; decoding(); }),
      })
      .mockResolvedValueOnce(makeResponse(204, undefined)));
    const beforeLogout = fetchMe();
    await ready;
    await logout();
    resolveBody({ id: 17 });
    await expect(beforeLogout).rejects.toMatchObject({ status: 401 });
    expect(tokenStore.hasSession()).toBe(false);
  });

  it('pins shared-device logout to the current user and never persists credentials', async () => {
    const requests = vi.fn()
      .mockResolvedValueOnce(makeResponse(200, { access_token: 'fixture' }))
      .mockResolvedValueOnce(makeResponse(204, undefined));
    vi.stubGlobal('fetch', requests);
    await login('synthetic@example.test', 'synthetic-password', true);
    tokenStore.bind(19, true);
    expect(tokenStore.hasSession()).toBe(true);
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    await logout();
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/logout', expect.objectContaining({
      method: 'POST', credentials: 'include', cache: 'no-store',
      body: JSON.stringify({ expected_user_id: 19 }),
      headers: expect.objectContaining({ 'X-Lattice-Session': 'shared' }),
    }));
    expect(tokenStore.hasSession()).toBe(false);
    await expect(fetchProgress()).rejects.toMatchObject({ status: 401 });
    expect(requests).toHaveBeenCalledTimes(2);
  });
});
