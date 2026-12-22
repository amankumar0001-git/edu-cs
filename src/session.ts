/** Hints choose which account to request. The server authenticates each request. */
export const SESSION_HINT = 'lattice.session.v2';
const GOOGLE_INTENT = 'lattice.google.pending';
export type SessionHint = { id: number; shared: boolean };

export function readSessionHint(): SessionHint | null {
  try {
    for (const shared of [true, false]) {
      const value = (shared ? sessionStorage : localStorage).getItem(SESSION_HINT);
      if (value && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) {
        return { id: Number(value), shared };
      }
    }
  } catch { /* Storage disabled. Continue in memory. */ }
  return null;
}

export function setSessionHint(hint: SessionHint | null) {
  try {
    for (const shared of [true, false]) {
      const storage = shared ? sessionStorage : localStorage;
      if (hint && hint.shared === shared) storage.setItem(SESSION_HINT, String(hint.id));
      else storage.removeItem(SESSION_HINT);
    }
  } catch { /* Storage disabled. Continue in memory. */ }
}

export function beginGoogle(shared: boolean) {
  // A callback initiated in this tab may restore the newly issued cookie.
  sessionStorage.setItem(GOOGLE_INTENT, JSON.stringify({ shared, until: Date.now() + 600_000 }));
}

export function finishGoogle(): boolean {
  const raw = sessionStorage.getItem(GOOGLE_INTENT);
  sessionStorage.removeItem(GOOGLE_INTENT);
  const pending = raw ? JSON.parse(raw) : null;
  if (!pending || !Number.isFinite(pending.until) || pending.until <= Date.now()
      || typeof pending.shared !== 'boolean') {
    throw new Error('Please start Google sign-in again.');
  }
  return pending.shared;
}

export function clearLegacyTokens() {
  for (const storage of ['localStorage', 'sessionStorage'] as const) {
    try {
      window[storage].removeItem('roadmap_access_token');
      window[storage].removeItem('roadmap_refresh_token');
    } catch { /* Storage disabled. No stored credentials are used. */ }
  }
}
