import React, { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { List, Network } from 'lucide-react';
import { CurriculumExplorer } from '../../curriculum/CurriculumExplorer';
import { DependencyGraph } from '../../curriculum/DependencyGraph';
import { useCurriculum, useProgressActions, useProgressSelector } from '../../context/AppDataContext';
import { usePageTitle } from '../../hooks/usePageTitle';

type ViewMode = 'list' | 'graph';

export const CurriculumPage: React.FC = () => {
  usePageTitle('Curriculum');
  const { tracks, bySlug, graph } = useCurriculum();
  const { openSubject } = useProgressActions();
  // Selective subscription (H1): re-renders on completion changes only, not on
  // note edits or profile changes.
  const completed = useProgressSelector((s) => s.completed);
  const [mode, setMode] = useState<ViewMode>('list');

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-6 md:px-12">
        <div className="inline-flex rounded-xl border border-subtle bg-card p-1 shadow-card">
          {([
            { id: 'list', label: 'List', icon: <List className="h-4 w-4" /> },
            { id: 'graph', label: 'Graph', icon: <Network className="h-4 w-4" /> },
          ] as const).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setMode(t.id)}
              aria-pressed={mode === t.id ? 'true' : 'false'}
              className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold transition-all duration-200 ${
                mode === t.id ? 'bg-contrast text-contrast-fg shadow-sm' : 'text-ink-muted hover:text-ink'
              }`}
            >
              {t.icon}
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {mode === 'graph' ? (
        <div className="mx-auto max-w-7xl px-4 py-6 md:px-12">
          {graph ? (
            <DependencyGraph graph={graph} bySlug={bySlug} completed={completed} onOpenSubject={openSubject} />
          ) : (
            <p className="rounded-2xl border border-subtle bg-card px-4 py-10 text-center text-sm text-ink-muted">
              The dependency graph couldn't be loaded.
            </p>
          )}
        </div>
      ) : (
        <CurriculumExplorer tracks={tracks} bySlug={bySlug} completed={completed} onOpenSubject={openSubject} />
      )}

      {/* The subject drawer (/app/curriculum/:slug) renders here without unmounting the explorer,
          so track filter + search state survive opening and closing a subject. */}
      <Outlet />
    </>
  );
};
