import { useEffect } from 'react';

const BRAND = 'Lattice';
const DEFAULT_TITLE = `${BRAND} — Structure your mastery`;

/**
 * Sets the document (browser tab) title for the current route, restoring the
 * default on unmount. Pass nothing on the home page to use the brand default.
 */
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${BRAND}` : DEFAULT_TITLE;
    return () => {
      document.title = DEFAULT_TITLE;
    };
  }, [title]);
}
