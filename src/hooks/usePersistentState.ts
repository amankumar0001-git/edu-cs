import { useEffect, useRef, useState } from 'react';

export const STORAGE_PREFIX = 'cs-roadmap-v3';
export const STORAGE_FAILED = 'lattice:storage-failed';
export const progressScope = (id: number | undefined, shared = false) =>
  `${shared ? 'tab-' : ''}u${id ?? 'anon'}`;

// Keep a failed write available across route changes in this document only.
const temporary = new Map<string, string>();

export function readProgressValue(scope: string, key: string): string | null {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  if (temporary.has(storageKey)) return temporary.get(storageKey)!;
  try {
    const store = scope.startsWith('tab-') ? window.sessionStorage : window.localStorage;
    return store.getItem(storageKey);
  } catch {
    return null;
  }
}

export function writeProgressValue(scope: string, key: string, value: unknown) {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  const raw = JSON.stringify(value);
  try {
    const store = scope.startsWith('tab-') ? window.sessionStorage : window.localStorage;
    store.setItem(storageKey, raw);
    temporary.delete(storageKey);
    return true;
  } catch {
    temporary.set(storageKey, raw);
    window.dispatchEvent(new CustomEvent(STORAGE_FAILED, { detail: scope }));
    return false;
  }
}

export function usesTemporaryStorage(scope: string) {
  return [...temporary.keys()].some((key) => key.startsWith(`${STORAGE_PREFIX}:${scope}:`));
}

export function clearProgressCache(userId: number, sharedDevice = false) {
  // A shared guest must never touch a different guest's persistent progress.
  for (const tab of userId === 0 ? [sharedDevice] : [false, true]) {
    const prefix = `${STORAGE_PREFIX}:${progressScope(userId, tab)}:`;
    for (const key of temporary.keys()) if (key.startsWith(prefix)) temporary.delete(key);
    try {
      const store = tab ? window.sessionStorage : window.localStorage;
      for (let i = store.length - 1; i >= 0; --i) {
        const key = store.key(i);
        if (key?.startsWith(prefix)) store.removeItem(key);
      }
    } catch {
      // Disabled storage is only mirrored in memory.
    }
  }
}

function read<T>(scope: string, key: string, initial: T): T {
  if (typeof window === 'undefined') return initial;
  try {
    const raw = readProgressValue(scope, key);
    if (!raw) return initial;
    const value = JSON.parse(raw);
    if (initial === null) return typeof value === 'string' ? value as T : initial;
    if (value === null || typeof value !== typeof initial || Array.isArray(value) !== Array.isArray(initial)) return initial;
    return value as T;
  } catch {
    return initial;
  }
}

/** localStorage-backed state, namespaced per user so accounts never leak into each
 *  other. Re-reads when the scope/key changes (e.g. the signed-in user switches) so
 *  a previous account's value is never written under the new account's key. */
export function usePersistentState<T>(scope: string, key: string, initial: T) {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  const [value, setValue] = useState<T>(() => read(scope, key, initial));

  // When the storageKey changes, re-read the new key and skip the immediate write
  // (so the previous scope's value isn't persisted under the new key).
  const skipWriteRef = useRef(false);
  const firstRef = useRef(true);
  useEffect(() => {
    if (firstRef.current) {
      firstRef.current = false;
      return;
    }
    skipWriteRef.current = true;
    setValue(read(scope, key, initial));
    // `initial` is intentionally excluded — a caller passing a fresh literal each
    // render must not retrigger a re-read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (skipWriteRef.current) {
      skipWriteRef.current = false;
      return;
    }
    writeProgressValue(scope, key, value);
  }, [storageKey, scope, key, value]);

  return [value, setValue] as const;
}
