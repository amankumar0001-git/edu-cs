import { useEffect, useState } from 'react';

export const STORAGE_PREFIX = 'cs-roadmap-v3';

/** localStorage-backed state, namespaced per user so accounts never leak into each other. */
export function usePersistentState<T>(scope: string, key: string, initial: T) {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initial;
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  }, [storageKey, value]);
  return [value, setValue] as const;
}
