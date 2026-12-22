import React, { StrictMode } from 'react';
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api';
import { beginGoogle, readSessionHint, SESSION_HINT, setSessionHint } from '../session';
import { progressScope, readProgressValue, writeProgressValue } from '../hooks/usePersistentState';
import { AuthProvider, useAuth } from './AuthContext';

const wrapper = ({ children }: { children: React.ReactNode }) => (
  <StrictMode><AuthProvider>{children}</AuthProvider></StrictMode>
);
const student = { id: 32, is_active: true, is_guest: false };
const browserSession = { access_token: 'fixture-access', token_type: 'bearer' };

afterEach(() => {
  cleanup();
  tokenStore.clear();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

describe('browser session restoration', () => {
  it('restores the account once under StrictMode and removes legacy browser credentials', async () => {
    localStorage.setItem('roadmap_access_token', 'fixture');
    localStorage.setItem('roadmap_refresh_token', 'fixture');
    setSessionHint({ id: student.id, shared: false });
    const requests = vi.fn()
      .mockResolvedValueOnce(Response.json(browserSession))
      .mockResolvedValueOnce(Response.json(student));
    vi.stubGlobal('fetch', requests);
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.user?.id).toBe(student.id));
    expect(requests).toHaveBeenCalledTimes(2);
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/refresh', expect.objectContaining({
      body: JSON.stringify({ expected_user_id: student.id }), credentials: 'include',
    }));
    expect(localStorage.length).toBe(1);
    expect(localStorage.getItem(SESSION_HINT)).toBe(String(student.id));
    expect(sessionStorage.length).toBe(0);
  });

  it.each([401, 503])('keeps unsynced edits if refresh returns %i', async (status) => {
    const hint = { id: student.id, shared: false };
    setSessionHint(hint);
    writeProgressValue(progressScope(student.id), 'pending', true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(new Response(null, { status })));
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.status).toBe('anonymous'));
    expect(result.current.sessionNotice).toBeTruthy();
    expect(readSessionHint()).toEqual(status === 401 ? null : hint);
    expect(readProgressValue(progressScope(student.id), 'pending')).toBe('true');
    expect(tokenStore.hasSession()).toBe(false);
  });

  it('consumes a Google intent once and uses the shared cookie without an older account hint', async () => {
    window.history.replaceState(null, '', '/auth/callback');
    setSessionHint({ id: 47, shared: false });
    beginGoogle(true);
    const requests = vi.fn()
      .mockResolvedValueOnce(Response.json(browserSession))
      .mockResolvedValueOnce(Response.json(student));
    vi.stubGlobal('fetch', requests);
    const { result } = renderHook(useAuth, { wrapper });
    await act(() => result.current.completeGoogle());
    expect(result.current.sharedDevice).toBe(true);
    expect(readSessionHint()).toEqual({ id: student.id, shared: true });
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(1);
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/refresh', expect.objectContaining({
      body: '{}', credentials: 'include', headers: expect.objectContaining({ 'X-Lattice-Session': 'shared' }),
    }));
    expect(requests).toHaveBeenCalledTimes(2);
  });

  it('does not refresh without an explicit Google intent on the callback route', async () => {
    window.history.replaceState(null, '', '/auth/callback');
    const requests = vi.fn();
    vi.stubGlobal('fetch', requests);
    const { result } = renderHook(useAuth, { wrapper });
    await act(async () => { await expect(result.current.completeGoogle()).rejects.toThrow(); });
    expect(result.current.status).toBe('anonymous');
    expect(requests).not.toHaveBeenCalled();
  });

  it('restores and clears a shared guest without touching persistent guest notes or the server', async () => {
    const requests = vi.fn();
    vi.stubGlobal('fetch', requests);
    const old = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(old.result.current.status).toBe('anonymous'));
    await act(() => old.result.current.continueAsGuest(true));
    expect(old.result.current.user?.id).toBe(0);
    expect(tokenStore.hasSession()).toBe(false);
    writeProgressValue(progressScope(0), 'notes', {});
    writeProgressValue(progressScope(0, true), 'notes', {});
    old.unmount();
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.isLocalGuest).toBe(true));
    await act(() => result.current.logout());
    expect(result.current.status).toBe('anonymous');
    expect(readProgressValue(progressScope(0), 'notes')).toBe('{}');
    expect(readProgressValue(progressScope(0, true), 'notes')).toBeNull();
    expect(requests).not.toHaveBeenCalled();
  });

  it('preserves a shared guest after a failed account lookup without borrowing another session', async () => {
    setSessionHint({ id: 0, shared: true });
    writeProgressValue(progressScope(0, true), 'notes', {});
    const requests = vi.fn()
      .mockResolvedValueOnce(Response.json(browserSession))
      .mockResolvedValueOnce(new Response(null, { status: 401 }));
    vi.stubGlobal('fetch', requests);
    const { result } = renderHook(useAuth, { wrapper });
    await waitFor(() => expect(result.current.isLocalGuest).toBe(true));
    const transfer = vi.fn();
    await act(async () => {
      const upgrade = result.current.upgradeGuest('student@example.test', 'fixture-password', undefined, transfer);
      await expect(upgrade).rejects.toMatchObject({ status: 401 });
    });
    expect(requests).toHaveBeenCalledTimes(2);
    expect(transfer).not.toHaveBeenCalled();
    expect(readSessionHint()).toEqual({ id: 0, shared: true });
    expect(readProgressValue(progressScope(0, true), 'notes')).toBe('{}');
    expect(tokenStore.hasSession()).toBe(false);
  });
});
