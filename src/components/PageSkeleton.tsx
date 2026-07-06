import React from 'react';
import { Skeleton } from '../ui';

/**
 * Suspense fallback shown while a lazily-loaded route chunk downloads (H7) and a
 * generic content skeleton (M3) — calmer than a bare spinner. Decorative, so it's
 * hidden from assistive tech (role=status + sr-only label for screen readers).
 */
export const PageSkeleton: React.FC = () => (
  <div className="mx-auto w-full max-w-5xl px-4 py-8 md:px-0" role="status" aria-live="polite">
    <span className="sr-only">Loading…</span>
    <Skeleton className="h-8 w-52" />
    <Skeleton className="mt-3 h-4 w-72" />
    <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: 6 }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-subtle bg-card p-5">
          <Skeleton className="h-5 w-2/3" />
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-2 h-3 w-5/6" />
          <Skeleton className="mt-5 h-2 w-full rounded-full" />
        </div>
      ))}
    </div>
  </div>
);
