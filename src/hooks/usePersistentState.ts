import { useEffect, useRef, useState } from 'react';

export const STORAGE_PREFIX = 'cs-roadmap-v3';

function read<T>(storageKey: string, initial: T): T {
  if (typeof window === 'undefined') return initial;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : initial;
  } catch {
    return initial;
  }
}

/** localStorage-backed state, namespaced per user so accounts never leak into each
 *  other. Re-reads when the scope/key changes (e.g. the signed-in user switches) so
 *  a previous account's value is never written under the new account's key. */
export function usePersistentState<T>(scope: string, key: string, initial: T) {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  const [value, setValue] = useState<T>(() => read(storageKey, initial));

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
    setValue(read(storageKey, initial));
    // `initial` is intentionally excluded — a caller passing a fresh literal each
    // render must not retrigger a re-read.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);

  useEffect(() => {
    if (skipWriteRef.current) {
      skipWriteRef.current = false;
      return;
    }
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  }, [storageKey, value]);

  return [value, setValue] as const;
}
