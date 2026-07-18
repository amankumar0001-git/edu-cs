import React, { useMemo } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import { Compass, Layers, Brain, Bot, ArrowRight, Trophy, PlayCircle, Flame, Sparkles } from 'lucide-react';
import type { SubjectSummary, Track } from './types';
import { isSubjectComplete, prereqsMet, subjectProgress } from './progress';
import { RecommendationsCard } from './RecommendationsCard';
import type { Recommendation } from './recommend';
import { Button } from '../ui';
import { pickEncouragement } from '../content/voice';
import { WelcomeCard } from '../components/WelcomeCard';
import { useUiPref } from '../hooks/useUiPref';

const TRACK_ICON: Record<string, React.ReactNode> = {
  foundation: <Compass className="h-4 w-4" />,
  core: <Layers className="h-4 w-4" />,
  ai_ml: <Brain className="h-4 w-4" />,
  robotics: <Bot className="h-4 w-4" />,
};

/** Per-track accent — a colored icon chip + matching progress fill for wayfinding. */
const TRACK_ACCENT: Record<string, { chip: string; bar: string }> = {
  foundation: { chip: 'bg-emerald-500/12 text-emerald-500 ring-emerald-500/25', bar: 'bg-emerald-500' },
  core: { chip: 'bg-blue-500/12 text-blue-500 ring-blue-500/25', bar: 'bg-blue-500' },
  ai_ml: { chip: 'bg-violet-500/12 text-violet-500 ring-violet-500/25', bar: 'bg-violet-500' },
  robotics: { chip: 'bg-amber-500/12 text-amber-500 ring-amber-500/25', bar: 'bg-amber-500' },
};
const TRACK_FALLBACK = { chip: 'bg-accent-soft text-accent ring-accent/25', bar: 'bg-accent' };

export const Dashboard: React.FC<{
  tracks: Track[];
  completed: Set<string>;
  lastSubjectId: string | null;
  recommendations: Recommendation[];
  streak: number;
  /** Whole days since the learner last did anything; null = never active. */
  daysSinceLastActive: number | null;
  onOpenSubject: (slug: string) => void;
  onGoToCurriculum: () => void;
}> = ({
  tracks,
  completed,
  lastSubjectId,
  recommendations,
  streak,
  daysSinceLastActive,
  onOpenSubject,
  onGoToCurriculum,
}) => {
  const reduce = useReducedMotion();
  const [welcomeDismissed, setWelcomeDismissed] = useUiPref('welcome-dismissed', false);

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

  const enc = pickEncouragement({
    topicsDone,
    subjectsMastered,
    totalSubjects: allSubjects.length,
    streakDays: streak,
    daysSinceLastActive,
  });
  const showWelcome = topicsDone === 0 && !welcomeDismissed;

  // Motion — one orchestrated page-load with a staggered reveal (honors reduced-motion).
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.09, delayChildren: reduce ? 0 : 0.04 } },
  };
  const rise = reduce
    ? {}
    : {
        hidden: { opacity: 0, y: 18 },
        show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: [0.22, 1, 0.36, 1] as const } },
      };
  const gridStagger = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.06, delayChildren: reduce ? 0 : 0.12 } },
  };

  return (
    <div className="space-y-6">
      <AnimatePresence initial={!reduce}>
        {showWelcome && (
          <WelcomeCard
            key="welcome"
            firstSubjectTitle={nextUp?.title}
            onStart={nextUp ? () => onOpenSubject(nextUp.slug) : undefined}
            onDismiss={() => setWelcomeDismissed(true)}
          />
        )}
      </AnimatePresence>

      <motion.div variants={container} initial="hidden" animate="show" className="space-y-6">
      <div className="grid gap-4 lg:grid-cols-3">
        {/* Hero — a graphite showcase panel with an indigo→violet glow mesh. */}
        <motion.div
          variants={rise}
          className="relative overflow-hidden rounded-3xl bg-panel p-7 text-white shadow-pop ring-1 ring-white/10 md:p-9 lg:col-span-2"
        >
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -right-16 -top-24 h-72 w-72 rounded-full bg-indigo-500/30 blur-3xl" />
            <div className="absolute -bottom-28 left-1/4 h-64 w-64 rounded-full bg-violet-500/20 blur-3xl" />
            <div
              className="absolute inset-0 opacity-[0.14]"
              style={{
                backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.5) 1px, transparent 0)',
                backgroundSize: '22px 22px',
              }}
            />
          </div>

          {streak > 0 && (
            <span className="absolute right-5 top-5 z-10 inline-flex items-center gap-1.5 rounded-full border border-amber-400/30 bg-amber-500/15 px-3 py-1 font-mono text-[11px] font-medium text-amber-300 backdrop-blur">
              <Flame className="h-3.5 w-3.5" /> {streak} day{streak === 1 ? '' : 's'}
            </span>
          )}

          <p className="relative font-mono text-[10px] font-medium uppercase tracking-[0.22em] text-indigo-300/80">
            Your learning path
          </p>
          <div className="relative mt-3 flex items-end gap-3">
            <span className="bg-gradient-to-br from-white via-indigo-100 to-violet-200 bg-clip-text font-display text-5xl font-semibold leading-none tracking-tight text-transparent md:text-6xl">
              {overall}%
            </span>
            <span className="mb-1.5 text-sm text-white/50">complete</span>
          </div>
          <p className="relative mt-2 max-w-md text-sm leading-relaxed text-white/60">
            {enc.body}
          </p>
          {enc.milestone && (
            <p className="relative mt-3 inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/5 px-3 py-1 text-[11px] font-medium text-indigo-100/85">
              <Sparkles className="h-3 w-3" /> {enc.milestone}
            </p>
          )}

          <div className="relative mt-6 h-2.5 w-full overflow-hidden rounded-full bg-white/10 ring-1 ring-inset ring-white/10">
            <motion.div
              initial={reduce ? false : { width: 0 }}
              animate={{ width: `${overall}%` }}
              transition={{ duration: 1, ease: 'easeOut', delay: reduce ? 0 : 0.2 }}
              className="h-full rounded-full bg-gradient-to-r from-indigo-400 to-violet-400 shadow-[0_0_16px_-1px_rgba(129,140,248,0.8)]"
            />
          </div>
        </motion.div>

        {/* Continue / recommended next */}
        <motion.div variants={rise} className="relative overflow-hidden rounded-3xl border border-subtle bg-card p-6 shadow-card">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-ink-subtle">
            {showContinue ? 'Continue where you left off' : 'Recommended next'}
          </p>
          {showContinue ? (
            <>
              <p className="mt-2 font-display text-xl font-semibold tracking-tight">{lastSubject!.title}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {lastProg!.done}/{lastProg!.total} topics · {lastProg!.pct}%
              </p>
              <Button size="sm" onClick={() => onOpenSubject(lastSubject!.slug)} className="mt-4">
                Resume <PlayCircle className="h-4 w-4" />
              </Button>
            </>
          ) : nextUp ? (
            <>
              <p className="mt-2 font-display text-xl font-semibold tracking-tight">{nextUp.title}</p>
              <p className="mt-1 text-xs text-ink-muted">
                {nextUp.code} · Difficulty {nextUp.difficulty}/5{nextUp.estHours ? ` · ~${nextUp.estHours}h` : ''}
              </p>
              <Button size="sm" onClick={() => onOpenSubject(nextUp.slug)} className="mt-4">
                Start studying <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          ) : (
            <div className="mt-3 flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
              <Trophy className="h-5 w-5" />
              <p className="text-sm font-semibold">Everything unlocked so far is complete!</p>
            </div>
          )}
        </motion.div>
      </div>

      {recommendations.length > 0 && (
        <motion.div variants={rise}>
          <RecommendationsCard recommendations={recommendations} onOpenSubject={onOpenSubject} />
        </motion.div>
      )}

      <motion.div variants={rise}>
        <div className="mb-3 flex items-center gap-3">
          <h3 className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink-subtle">
            Progress by track
          </h3>
          <div className="rule-fade flex-1" />
        </div>
        <motion.div
          variants={gridStagger}
          initial="hidden"
          animate="show"
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        >
          {tracks.map((t) => {
            const total = t.subjects.length;
            const done = t.subjects.filter((s) => isSubjectComplete(s.topicIds, completed)).length;
            const pct = total ? Math.round((done / total) * 100) : 0;
            const acc = TRACK_ACCENT[t.kind] ?? TRACK_FALLBACK;
            return (
              <motion.button
                key={t.slug}
                variants={rise}
                type="button"
                onClick={onGoToCurriculum}
                className="group rounded-2xl border border-subtle bg-card p-4 text-left shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:border-strong hover:shadow-pop"
              >
                <div className="flex items-center gap-2.5">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg ring-1 ${acc.chip}`}>
                    {TRACK_ICON[t.kind]}
                  </span>
                  <span className="font-mono text-[9px] uppercase tracking-[0.14em] text-ink-muted">{t.title}</span>
                </div>
                <p className="mt-3 font-display text-3xl font-semibold tracking-tight">{pct}%</p>
                <p className="text-xs text-ink-muted">
                  {done}/{total} subjects
                </p>
                <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full ${acc.bar} transition-[width] duration-700 ease-out`}
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </motion.button>
            );
          })}
        </motion.div>
      </motion.div>
      </motion.div>
    </div>
  );
};
