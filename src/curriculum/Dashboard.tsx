import React, { useMemo } from 'react';
import { Compass, Layers, Brain, Bot, ArrowRight, Trophy, PlayCircle } from 'lucide-react';
import type { SubjectSummary, Track } from './types';
import { isSubjectComplete, prereqsMet, subjectProgress } from './progress';
import { RecommendationsCard } from './RecommendationsCard';
import type { Recommendation } from './recommend';

const TRACK_ICON: Record<string, React.ReactNode> = {
  foundation: <Compass className="w-4 h-4" />,
  core: <Layers className="w-4 h-4" />,
  ai_ml: <Brain className="w-4 h-4" />,
  robotics: <Bot className="w-4 h-4" />,
};

const TRACK_TONE: Record<string, string> = {
  foundation: 'bg-emerald-50 border-emerald-100 dark:bg-emerald-500/10 dark:border-emerald-500/20',
  core: 'bg-blue-50 border-blue-100 dark:bg-blue-500/10 dark:border-blue-500/20',
  ai_ml: 'bg-violet-50 border-violet-100 dark:bg-violet-500/10 dark:border-violet-500/20',
  robotics: 'bg-amber-50 border-amber-100 dark:bg-amber-500/10 dark:border-amber-500/20',
};

export const Dashboard: React.FC<{
  tracks: Track[];
  completed: Set<string>;
  lastSubjectId: string | null;
  recommendations: Recommendation[];
  onOpenSubject: (slug: string) => void;
  onGoToCurriculum: () => void;
}> = ({ tracks, completed, lastSubjectId, recommendations, onOpenSubject, onGoToCurriculum }) => {
  const bySlug = useMemo(() => {
    const m = new Map<string, SubjectSummary>();
    tracks.forEach((t) => t.subjects.forEach((s) => m.set(s.slug, s)));
    return m;
  }, [tracks]);

  const allSubjects = useMemo(() => tracks.flatMap((t) => t.subjects), [tracks]);
  const allTopicIds = useMemo(() => allSubjects.flatMap((s) => s.topicIds), [allSubjects]);
  const topicsDone = allTopicIds.filter((id) => completed.has(`topic:${id}`)).length;
  const overall = allTopicIds.length ? Math.round((topicsDone / allTopicIds.length) * 100) : 0;
  const subjectsMastered = allSubjects.filter((s) => isSubjectComplete(s.topicIds, completed)).length;

  const nextUp: SubjectSummary | undefined = useMemo(() => {
    for (const t of tracks) {
      for (const s of t.subjects) {
        if (isSubjectComplete(s.topicIds, completed)) continue;
        if (prereqsMet(s, bySlug, completed)) return s;
      }
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tracks, completed]);

  const lastSubject = lastSubjectId ? bySlug.get(lastSubjectId) : undefined;
  const lastProg = lastSubject ? subjectProgress(lastSubject.topicIds, completed) : undefined;
  const showContinue = lastSubject && lastProg && lastProg.started && !lastProg.complete;

  return (
    <div className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="relative overflow-hidden rounded-3xl bg-panel p-6 text-white lg:col-span-2">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-blue-600/25 blur-3xl" />
          <p className="relative text-[10px] font-black uppercase tracking-widest text-blue-300/80">Your learning path</p>
          <h2 className="relative mt-2 text-3xl font-black tracking-tight">{overall}% complete</h2>
          <p className="relative mt-1 text-sm text-white/60">
            {subjectsMastered} of {allSubjects.length} subjects mastered · {topicsDone}/{allTopicIds.length} topics done.
          </p>
          <div className="relative mt-4 h-2 w-full overflow-hidden rounded-full bg-white/10">
            <div className="h-full rounded-full bg-blue-500" style={{ width: `${overall}%` }} />
          </div>
        </div>

        <div className="rounded-3xl border border-subtle bg-card p-6">
          <p className="text-[10px] font-black uppercase tracking-widest text-ink-subtle">
            {showContinue ? 'Continue where you left off' : 'Recommended next'}
          </p>
          {showContinue ? (
            <>
              <p className="mt-2 text-lg font-black tracking-tight">{lastSubject!.title}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {lastProg!.done}/{lastProg!.total} topics · {lastProg!.pct}%
              </p>
              <button
                type="button"
                onClick={() => onOpenSubject(lastSubject!.slug)}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-contrast px-4 py-2 text-sm font-bold text-contrast-fg hover:bg-accent hover:text-accent-fg"
              >
                Resume <PlayCircle className="w-4 h-4" />
              </button>
            </>
          ) : nextUp ? (
            <>
              <p className="mt-2 text-lg font-black tracking-tight">{nextUp.title}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {nextUp.code} · Difficulty {nextUp.difficulty}/5{nextUp.estHours ? ` · ~${nextUp.estHours}h` : ''}
              </p>
              <button
                type="button"
                onClick={() => onOpenSubject(nextUp.slug)}
                className="mt-4 inline-flex items-center gap-2 rounded-full bg-contrast px-4 py-2 text-sm font-bold text-contrast-fg hover:bg-accent hover:text-accent-fg"
              >
                Start studying <ArrowRight className="w-4 h-4" />
              </button>
            </>
          ) : (
            <div className="mt-2 flex items-center gap-2 text-emerald-600 dark:text-emerald-300">
              <Trophy className="w-5 h-5" />
              <p className="text-sm font-bold">Everything unlocked so far is complete!</p>
            </div>
          )}
        </div>
      </div>

      <RecommendationsCard recommendations={recommendations} onOpenSubject={onOpenSubject} />

      <div>
        <h3 className="mb-3 text-[11px] font-black uppercase tracking-widest text-ink-subtle">Progress by track</h3>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {tracks.map((t) => {
            const total = t.subjects.length;
            const done = t.subjects.filter((s) => isSubjectComplete(s.topicIds, completed)).length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            return (
              <button
                key={t.slug}
                type="button"
                onClick={onGoToCurriculum}
                className={`rounded-2xl border p-4 text-left transition-shadow hover:shadow-sm ${TRACK_TONE[t.kind]}`}
              >
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-ink-muted">
                  {TRACK_ICON[t.kind]} {t.title}
                </div>
                <p className="mt-3 text-2xl font-black tracking-tight">{pct}%</p>
                <p className="text-xs text-ink-muted">{done}/{total} subjects</p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-elevated/70">
                  <div className="h-full rounded-full bg-contrast" style={{ width: `${pct}%` }} />
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
};
