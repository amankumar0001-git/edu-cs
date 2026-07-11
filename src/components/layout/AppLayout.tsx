import React from 'react';
import { Outlet } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Header } from './Header';
import { PrimaryNav } from './PrimaryNav';
import { Footer } from './Footer';
import { VerifyEmailBanner } from '../VerifyEmailBanner';
import { CurriculumUpdateBanner } from '../CurriculumUpdateBanner';
import { PageSkeleton } from '../PageSkeleton';
import { Button, Card } from '../../ui';
import { useCurriculum } from '../../context/AppDataContext';

/** Authenticated app shell. Gates the routed content on the one-time curriculum load. */
export const AppLayout: React.FC = () => {
  const { tracks, tracksLoading, tracksError } = useCurriculum();

  return (
    <div className="app-backdrop flex min-h-screen flex-col font-sans text-ink selection:bg-accent-soft selection:text-accent-soft-fg">
      <VerifyEmailBanner />
      <CurriculumUpdateBanner />
      <Header />
      <PrimaryNav />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-12 md:py-8">
        {tracksLoading ? (
          <PageSkeleton />
        ) : tracksError || tracks.length === 0 ? (
          <Card padding="p-10" className="text-center">
            <p className="text-ink-muted">Couldn't load your roadmap.</p>
            <Button size="sm" onClick={() => window.location.reload()} className="mt-3">
              <RefreshCw className="h-4 w-4" /> Retry
            </Button>
          </Card>
        ) : (
          <Outlet />
        )}
      </main>

      <Footer />
    </div>
  );
};
