import React, { useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { SW_UPDATE_EVENT } from '../pwa/registerSW';

/** Shows a dismissible "update available" banner when a new service worker is
 *  waiting, so users aren't stuck on a stale cached shell. */
export const UpdateToast: React.FC = () => {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onUpdate = () => setVisible(true);
    window.addEventListener(SW_UPDATE_EVENT, onUpdate);
    return () => window.removeEventListener(SW_UPDATE_EVENT, onUpdate);
  }, []);

  if (!visible) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-4 z-[100] mx-auto flex w-fit max-w-[92%] items-center gap-3 rounded-full border border-subtle bg-card px-4 py-2.5 text-sm shadow-lg"
    >
      <RefreshCw className="h-4 w-4 text-accent" />
      <span className="font-semibold text-ink">A new version of Lattice is available.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="rounded-full bg-contrast px-3 py-1 text-xs font-bold text-contrast-fg hover:bg-accent hover:text-accent-fg"
      >
        Reload
      </button>
      <button
        type="button"
        onClick={() => setVisible(false)}
        aria-label="Dismiss"
        className="text-ink-subtle hover:text-ink"
      >
        ✕
      </button>
    </div>
  );
};
