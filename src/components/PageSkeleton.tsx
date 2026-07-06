import React from 'react';
import { Loader2 } from 'lucide-react';

/**
 * Suspense fallback shown while a lazily-loaded route chunk downloads (H7).
 * Full-height, centered, theme-aware — matches the app's existing loading idiom
 * (ProtectedRoute / LandingOrRedirect). A richer per-view skeleton is Phase-1
 * work (M3).
 */
export const PageSkeleton: React.FC = () => (
  <div
    className="min-h-[60vh] flex items-center justify-center"
    role="status"
    aria-live="polite"
  >
    <Loader2 className="w-8 h-8 animate-spin text-accent" aria-hidden="true" />
    <span className="sr-only">Loading…</span>
  </div>
);
