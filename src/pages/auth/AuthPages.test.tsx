import React, { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { tokenStore } from '../../api';
import { beginGoogle } from '../../session';
import { AuthProvider } from '../../context/AuthContext';
import { ThemeProvider } from '../../context/ThemeContext';
import { AuthCallback } from './AuthCallback';
import { Login } from './Login';
import { Signup } from './Signup';
import { ResetPassword } from './ResetPassword';
import { VerifyEmail } from './VerifyEmail';

function visit(path: string, ...responses: Response[]) {
  const requests = vi.fn(async (_url: string, _init: RequestInit) => {
    const response = responses.shift();
    if (!response) throw new Error('Unexpected request');
    return response;
  });
  vi.stubGlobal('fetch', requests);
  vi.stubGlobal('matchMedia', () => ({
    matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn(),
    addListener: vi.fn(), removeListener: vi.fn(),
  }));
  window.history.replaceState(null, '', path);
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <ThemeProvider>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<Login />} />
              <Route path="/signup" element={<Signup />} />
              <Route path="/auth/callback" element={<AuthCallback />} />
              <Route path="/app/dashboard" element={<h1>Dashboard</h1>} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/verify-email" element={<VerifyEmail />} />
            </Routes>
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    </StrictMode>,
  );
  return requests;
}

afterEach(() => {
  cleanup();
  tokenStore.clear();
  vi.unstubAllGlobals();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

const fill = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe('auth routes', () => {
  it.each(['/login', '/signup'])('keeps %s usable when Google is unavailable', async (path) => {
    const calls = visit(path, Response.json({ enabled: false }));
    fireEvent.click(screen.getByRole('button', { name: /with Google/ }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/isn’t set up/);
    expect(screen.getByLabelText('Email')).toBeTruthy();
    expect(calls).toHaveBeenCalledTimes(1);
  });

  it('completes the callback through a cookie and handles the StrictMode remount', async () => {
    beginGoogle(false);
    const calls = visit('/auth/callback',
      Response.json({ access_token: 'fixture' }),
      Response.json({ id: 9, is_active: true, is_guest: false }));
    await screen.findByRole('heading', { name: 'Dashboard' });
    expect(calls.mock.calls.map(([url]) => url)).toEqual(['/api/v1/auth/refresh', '/api/v1/auth/me']);
  });

  it('accepts a pasted verification code after an expired code', async () => {
    const calls = visit('/verify-email', new Response(null, { status: 400 }), Response.json({}));
    fill('Verification code', 'expired');
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
    expect((await screen.findByRole('alert')).textContent).toMatch(/expired/);
    fill('Verification code', ' fresh ');
    fireEvent.click(screen.getByRole('button', { name: 'Verify email' }));
    await screen.findByRole('heading', { name: 'Email verified' });
    expect(calls.mock.calls[1][1].body).toBe(JSON.stringify({ code: 'fresh' }));
  });

  it.each(['/reset-password', '/reset-password#token=previous'])('resets with a code at %s', async (path) => {
    const requests = visit(path, Response.json({}));
    expect(window.location.hash).toBe('');
    if (!path.includes('#')) fill('Reset code', 'previous');
    fill('New password', 'fixture-password');
    fill('Confirm password', 'fixture-password');
    fireEvent.click(screen.getByRole('button', { name: 'Update password' }));
    await screen.findByText('Password updated.');
    expect(requests).toHaveBeenCalledWith('/api/v1/auth/password-reset/confirm', expect.objectContaining({
      body: JSON.stringify({ token: 'previous', new_password: 'fixture-password' }),
    }));
  });
});
