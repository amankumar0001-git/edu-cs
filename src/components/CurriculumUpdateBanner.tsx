import React, { useEffect, useMemo, useState } from 'react';
import { Sparkles, X } from 'lucide-react';
import { useCurriculum } from '../context/AppDataContext';

const VERSION_KEY = 'cs-roadmap-v3:curriculum-version';

/**
 * H11: notifies learners when curriculum content changed (an admin edited a
 * subject → its content_version bumped). Compares the highest content_version
 * across all subjects with the last value the user saw; shows a dismissible
 * banner on an increase. Silent on first visit so it never nags a new user.
 */
export const CurriculumUpdateBanner: React.FC = () => {
  const { tracks } = useCurriculum();
  const maxVersion = useMemo(() => {
    let max = 0;
    for (const t of tracks) {
      for (const s of t.subjects) max = Math.max(max, s.contentVersion ?? 1);
    }
    return max;
  }, [tracks]);
  const [show, setShow] = useState(false);

  useEffect(() => {
    if (maxVersion <= 0) return; // curriculum not loaded yet
    let lastSeen = 0;
    try {
      lastSeen = Number(window.localStorage.getItem(VERSION_KEY)) || 0;
    } catch {
      /* ignore */
    }
    if (lastSeen === 0) {
      // First visit: record silently.
      try {
        window.localStorage.setItem(VERSION_KEY, String(maxVersion));
      } catch {
        /* ignore */
      }
      return;
    }
    if (maxVersion > lastSeen) setShow(true);
  }, [maxVersion]);

  const dismiss = () => {
    try {
      window.localStorage.setItem(VERSION_KEY, String(maxVersion));
    } catch {
      /* ignore */
    }
    setShow(false);
  };

  if (!show) return null;

  return (
    <div className="flex items-center gap-3 border-b border-accent/20 bg-accent-soft px-4 py-2 text-sm text-accent-soft-fg md:px-12">
      <Sparkles className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1">
        The curriculum was updated — reopen a subject to see the latest content.
      </span>
      <button
        type="button"
        onClick={dismiss}
        aria-label="Dismiss"
        className="shrink-0 rounded-full p-1 hover:bg-accent/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
