import React, { useMemo, useState } from 'react';
import { Lock, CheckCircle2, ArrowRight, Layers, Compass, Brain, Bot, Search, PlayCircle } from 'lucide-react';
import type { SubjectSummary, Track } from './types';
import { missingPrereqs, subjectProgress } from './progress';

const TRACK_ICON: Record<string, React.ReactNode> = {
  foundation: <Compass className="w-4 h-4" />,
  core: <Layers className="w-4 h-4" />,
  ai_ml: <Brain className="w-4 h-4" />,
  robotics: <Bot className="w-4 h-4" />,
};

export const CurriculumExplorer: React.FC<{
  tracks: Track[];
  bySlug: Map<string, SubjectSummary>;
  completed: Set<string>;
  onOpenSubject: (slug: string) => void;
}> = ({ tracks, bySlug, completed, onOpenSubject }) => {
  const [activeTrack, setActiveTrack] = useState<string>('all');
  const [query, setQuery] = useState('');

  const q = query.trim().toLowerCase();
  const matches = (s: SubjectSummary) =>
    !q ||
    s.title.toLowerCase().includes(q) ||
    (s.description ?? '').toLowerCase().includes(q) ||
    s.concepts.some((c) => c.toLowerCase().includes(q)) ||
    (s.code ?? '').toLowerCase().includes(q);

  const visibleTracks = useMemo(
    () =>
      tracks
        .filter((t) => activeTrack === 'all' || t.slug === activeTrack)
        .map((t) => ({ ...t, subjects: t.subjects.filter(matches) }))
        .filter((t) => t.subjects.length > 0),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [tracks, activeTrack, q],
  );

  return (
    <div className="space-y-6">
      {/* Toolbar: track selector + search */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="no-scrollbar flex gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setActiveTrack('all')}
            className={`shrink-0 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              activeTrack === 'all' ? 'bg-contrast text-contrast-fg' : 'border border-subtle bg-card text-ink-muted hover:border-accent/40'
            }`}
          >
            Full path
          </button>
          {tracks.map((t) => (
            <button
              key={t.slug}
              type="button"
              onClick={() => setActiveTrack(t.slug)}
              className={`inline-flex shrink-0 items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                activeTrack === t.slug ? 'bg-contrast text-contrast-fg' : 'border border-subtle bg-card text-ink-muted hover:border-accent/40'
              }`}
            >
              {TRACK_ICON[t.kind]}
              <span className="whitespace-nowrap">{t.title}</span>
            </button>
          ))}
        </div>

        <div className="relative lg:w-80">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-subtle" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search subjects & concepts…"
            className="w-full rounded-full border border-subtle bg-card py-2 pl-10 pr-4 text-sm outline-none focus:ring-2 focus:ring-accent/25"
          />
        </div>
      </div>

      {visibleTracks.length === 0 && (
        <div className="rounded-2xl border border-subtle bg-card p-10 text-center text-ink-muted">
          No subjects match “{query}”.
        </div>
      )}

      {visibleTracks.map((track) => (
        <section key={track.slug}>
          <div className="mb-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-accent">
              {TRACK_ICON[track.kind]} {track.title}
            </div>
            {track.description && !q && (
              <p className="mt-1 max-w-2xl text-sm text-ink-muted">{track.description}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {track.subjects.map((s) => {
              const prog = subjectProgress(s.topicIds, completed);
              const missing = missingPrereqs(s, bySlug, completed);
              const locked = missing.length > 0 && !prog.complete;
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => onOpenSubject(s.slug)}
                  title={locked ? 'Recommended prerequisites first — tap to preview' : undefined}
                  className={`group relative flex flex-col rounded-2xl border p-4 text-left transition-all ${
                    prog.complete
                      ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-500/20 dark:bg-emerald-500/10'
                      : locked
                        ? 'border-subtle bg-muted'
                        : prog.started
                          ? 'border-blue-200 bg-card hover:border-accent/40 hover:shadow-sm dark:border-blue-500/20'
                          : 'border-subtle bg-card hover:border-accent/40 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-ink-subtle">{s.code}</span>
                    {prog.complete ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-300" />
                    ) : locked ? (
                      <Lock className="w-4 h-4 text-ink-subtle" />
                    ) : prog.started ? (
                      <PlayCircle className="w-4 h-4 text-accent" />
                    ) : (
                      <ArrowRight className="w-4 h-4 text-ink-subtle group-hover:text-accent" />
                    )}
                  </div>
                  <p className={`mt-1 font-black tracking-tight ${locked ? 'text-ink-muted' : ''}`}>{s.title}</p>
                  {s.description && <p className="mt-1 line-clamp-2 text-xs text-ink-muted">{s.description}</p>}

                  <div className="mt-3 flex items-center gap-2 text-[11px] text-ink-subtle">
                    <span>Difficulty {s.difficulty}/5</span>
                    {s.estHours && <span>· ~{s.estHours}h</span>}
                    {s.topicCount > 0 && <span>· {s.topicCount} topics</span>}
                  </div>

                  {locked ? (
                    <p className="mt-2 text-[11px] font-semibold text-amber-700 dark:text-amber-400">Needs: {missing.join(', ')}</p>
                  ) : (
                    prog.total > 0 && (
                      <div className="mt-3">
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                          <div
                            className={`h-full rounded-full ${prog.complete ? 'bg-emerald-500' : 'bg-accent'}`}
                            style={{ width: `${prog.pct}%` }}
                          />
                        </div>
                        <p className="mt-1 text-[10px] font-bold text-ink-subtle">
                          {prog.done}/{prog.total} topics · {prog.pct}%
                        </p>
                      </div>
                    )
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
};
