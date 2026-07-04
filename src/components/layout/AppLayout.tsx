import React from 'react';
import { Outlet } from 'react-router-dom';
import { Loader2, RefreshCw } from 'lucide-react';
import { Header } from './Header';
import { PrimaryNav } from './PrimaryNav';
import { Footer } from './Footer';
import { useAppData } from '../../context/AppDataContext';

/** Authenticated app shell. Gates the routed content on the one-time curriculum load. */
export const AppLayout: React.FC = () => {
  const { tracks, tracksLoading, tracksError } = useAppData();

  return (
    <div className="flex min-h-screen flex-col bg-surface font-sans text-ink selection:bg-accent-soft selection:text-accent-soft-fg">
      <Header />
      <PrimaryNav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-12 md:py-8">
        {tracksLoading ? (
          <div className="flex items-center justify-center py-24" role="status">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <span className="sr-only">Loading curriculum…</span>
          </div>
        ) : tracksError || tracks.length === 0 ? (
          <div className="rounded-2xl border border-subtle bg-card p-10 text-center">
            <p className="text-ink-muted">Couldn't load your roadmap.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-contrast px-4 py-2 text-sm font-bold text-contrast-fg hover:bg-accent hover:text-accent-fg"
            >
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
        ) : (
          <Outlet />
        )}
      </main>

      <Footer />
    </div>
  );
};
