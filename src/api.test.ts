import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fetchMe, fetchProgress, setAuthLostHandler, tokenStore } from './api';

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
  vi.restoreAllMocks();
  setAuthLostHandler(null);
  tokenStore.set('old-access', 'refresh-1');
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
          refresh_token: 'refresh-2',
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
    expect(tokenStore.getRefresh()).toBe('refresh-2');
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
});
