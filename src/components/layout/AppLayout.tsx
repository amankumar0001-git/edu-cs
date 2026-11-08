import React, { useCallback, useEffect, useState } from 'react';
import { Outlet, useNavigate } from 'react-router-dom';
import { RefreshCw } from 'lucide-react';
import { Header } from './Header';
import { PrimaryNav } from './PrimaryNav';
import { Footer } from './Footer';
import { VerifyEmailBanner } from '../VerifyEmailBanner';
import { CurriculumUpdateBanner } from '../CurriculumUpdateBanner';
import { PageSkeleton } from '../PageSkeleton';
import { Button, Card } from '../../ui';
import { useCurriculum } from '../../context/AppDataContext';
import { CommandPalette } from '../CommandPalette';
import { KeyboardShortcutsModal } from '../KeyboardShortcutsModal';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

/** Authenticated app shell. Gates the routed content on the one-time curriculum load. */
export const AppLayout: React.FC = () => {
  const { tracks, tracksLoading, tracksError } = useCurriculum();
  const navigate = useNavigate();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);

  // ⌘K / Ctrl+K → open command palette from anywhere in the app.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        setPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Vim-style shortcuts: ?, /, g+d, g+c, g+p, g+r, g+i
  useKeyboardShortcuts({
    onHelp: useCallback(() => setHelpOpen(true), []),
    onSearch: useCallback(() => setPaletteOpen(true), []),
    onNavigate: useCallback((to: string) => navigate(to), [navigate]),
  });

  return (
    <div className="app-backdrop flex min-h-screen flex-col font-sans text-ink selection:bg-accent-soft selection:text-accent-soft-fg">
      <VerifyEmailBanner />
      <CurriculumUpdateBanner />
      <Header onOpenPalette={() => setPaletteOpen(true)} />
      <PrimaryNav />

      <main className="min-w-0 w-full flex-1 app-gutter py-6 md:py-8">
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
      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
      <KeyboardShortcutsModal open={helpOpen} onClose={() => setHelpOpen(false)} />
    </div>
  );
};
