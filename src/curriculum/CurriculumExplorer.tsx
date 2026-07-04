import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Loader2, Lock, CheckCircle2, ArrowRight, Layers, Compass, Brain, Bot } from 'lucide-react';
import { fetchTracks } from './api';
import type { SubjectSummary, Track } from './types';
import { SubjectDrawer, subjectKey } from './SubjectDrawer';

const TRACK_ICON: Record<string, React.ReactNode> = {
  foundation: <Compass className="w-4 h-4" />,
  core: <Layers className="w-4 h-4" />,
  ai_ml: <Brain className="w-4 h-4" />,
  robotics: <Bot className="w-4 h-4" />,
};

export const CurriculumExplorer: React.FC<{
  completed: Set<string>;
  onToggleItem: (key: string) => void;
  onOpenSubject?: (slug: string) => void;
}> = ({ completed, onToggleItem }) => {
  const [tracks, setTracks] = useState<Track[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [activeTrack, setActiveTrack] = useState<string>('all');
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetchTracks()
      .then((t) => active && setTracks(t))
      .catch(() => active && setError(true))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const titleBySlug = useMemo(() => {
    const m = new Map<string, string>();
    tracks.forEach((t) => t.subjects.forEach((s) => m.set(s.slug, s.title)));
    return m;
  }, [tracks]);

  const isComplete = (slug: string) => completed.has(subjectKey(slug));
  const lockedReason = (s: SubjectSummary) =>
    s.prerequisites.filter((p) => !isComplete(p)).map((p) => titleBySlug.get(p) ?? p);

  const visibleTracks =
    activeTrack === 'all' ? tracks : tracks.filter((t) => t.slug === activeTrack);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
      </div>
    );
  }
  if (error || tracks.length === 0) {
    return (
      <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center text-gray-500">
        Curriculum unavailable. Is the backend running and seeded?
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Track selector */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setActiveTrack('all')}
          className={`rounded-full px-4 py-2 text-sm font-bold transition-colors ${
            activeTrack === 'all'
              ? 'bg-[#1A1A1A] text-white'
              : 'bg-white text-gray-600 border border-gray-200 hover:border-blue-300'
          }`}
        >
          Full path
        </button>
        {tracks.map((t) => (
          <button
            key={t.slug}
            type="button"
            onClick={() => setActiveTrack(t.slug)}
            className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              activeTrack === t.slug
                ? 'bg-[#1A1A1A] text-white'
                : 'bg-white text-gray-600 border border-gray-200 hover:border-blue-300'
            }`}
          >
            {TRACK_ICON[t.kind]}
            {t.title}
          </button>
        ))}
      </div>

      {visibleTracks.map((track) => (
        <section key={track.slug}>
          <div className="mb-3">
            <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-blue-600">
              {TRACK_ICON[track.kind]} {track.title}
            </div>
            {track.description && (
              <p className="mt-1 max-w-2xl text-sm text-gray-500">{track.description}</p>
            )}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {track.subjects.map((s) => {
              const done = isComplete(s.slug);
              const missing = lockedReason(s);
              const locked = missing.length > 0 && !done;
              return (
                <button
                  key={s.slug}
                  type="button"
                  onClick={() => setOpenSlug(s.slug)}
                  className={`group relative flex flex-col rounded-2xl border p-4 text-left transition-all ${
                    done
                      ? 'border-emerald-200 bg-emerald-50/50'
                      : locked
                        ? 'border-gray-200 bg-gray-50'
                        : 'border-gray-200 bg-white hover:border-blue-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] font-bold uppercase tracking-widest text-gray-400">
                      {s.code}
                    </span>
                    {done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    ) : locked ? (
                      <Lock className="w-4 h-4 text-gray-400" />
                    ) : (
                      <ArrowRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500" />
                    )}
                  </div>
                  <p className={`mt-1 font-black tracking-tight ${locked ? 'text-gray-500' : ''}`}>
                    {s.title}
                  </p>
                  {s.description && (
                    <p className="mt-1 line-clamp-2 text-xs text-gray-500">{s.description}</p>
                  )}
                  <div className="mt-3 flex items-center gap-2 text-[11px] text-gray-400">
                    <span>Difficulty {s.difficulty}/5</span>
                    {s.estHours && <span>· ~{s.estHours}h</span>}
                  </div>
                  {locked && (
                    <p className="mt-2 text-[11px] font-semibold text-amber-700">
                      Needs: {missing.join(', ')}
                    </p>
                  )}
                </button>
              );
            })}
          </div>
        </section>
      ))}

      <AnimatePresence>
        {openSlug && (
          <SubjectDrawer
            slug={openSlug}
            completed={completed}
            locked={(() => {
              for (const t of tracks) {
                const s = t.subjects.find((x) => x.slug === openSlug);
                if (s) return lockedReason(s).length > 0 && !isComplete(s.slug);
              }
              return false;
            })()}
            lockedReason={(() => {
              for (const t of tracks) {
                const s = t.subjects.find((x) => x.slug === openSlug);
                if (s) return lockedReason(s);
              }
              return [];
            })()}
            onToggleItem={onToggleItem}
            onClose={() => setOpenSlug(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
};
