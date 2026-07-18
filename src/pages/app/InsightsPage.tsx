import React, { useMemo } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Flame, Trophy, CalendarCheck, AlertTriangle, Brain, Rocket, BarChart3 } from 'lucide-react';
import { useCurriculum, useProgress } from '../../context/AppDataContext';
import { computeInsights } from '../../curriculum/insights';
import { ActivityHeatmap } from '../../curriculum/ActivityHeatmap';
import { usePageTitle } from '../../hooks/usePageTitle';
import { EmptyState } from '../../ui';
import { EMPTY_STATES } from '../../content/voice';

const StatTile: React.FC<{ icon: React.ReactNode; label: string; value: string; sub?: string; tone?: string }> = ({
  icon,
  label,
  value,
  sub,
  tone = 'text-accent bg-accent-soft ring-accent/20',
}) => (
  <div className="rounded-2xl border border-subtle bg-card p-4 shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:shadow-pop">
    <div className={`inline-grid h-9 w-9 place-items-center rounded-xl ring-1 ${tone}`}>{icon}</div>
    <p className="mt-3 font-display text-2xl font-semibold tracking-tight text-ink">{value}</p>
    <p className="font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-ink-subtle">{label}</p>
    {sub && <p className="mt-0.5 text-xs text-ink-muted">{sub}</p>}
  </div>
);

const STATUS_BAR: { key: 'mastered' | 'revised' | 'learning' | 'notStarted'; label: string; cls: string }[] = [
  { key: 'mastered', label: 'Mastered', cls: 'bg-emerald-500' },
  { key: 'revised', label: 'Revised', cls: 'bg-amber-500' },
  { key: 'learning', label: 'Learning', cls: 'bg-blue-500' },
  { key: 'notStarted', label: 'Not started', cls: 'bg-muted' },
];

export const InsightsPage: React.FC = () => {
  usePageTitle('Insights');
  const { tracks } = useCurriculum();
  const { completed, topicStatus, weakTopicIds, quizScores, projects, activityLog } = useProgress();
  // Stable "today" per mount (day-granularity is all the insights need).
  const today = useMemo(() => new Date(), []);
  const insights = useMemo(
    () => computeInsights({ tracks, completed, topicStatus, weakTopicIds, quizScores, projects, activityLog }, today),
    [tracks, completed, topicStatus, weakTopicIds, quizScores, projects, activityLog, today],
  );

  const { streak, statusCounts, totalTopics } = insights;
  const isFresh =
    insights.activeDays === 0 &&
    statusCounts.mastered + statusCounts.learning + statusCounts.revised === 0 &&
    insights.quiz.attempts === 0 &&
    insights.projects.total === 0;

  const reduce = useReducedMotion();
  const container = {
    hidden: {},
    show: { transition: { staggerChildren: reduce ? 0 : 0.07, delayChildren: reduce ? 0 : 0.03 } },
  };
  const rise = reduce
    ? {}
    : {
        hidden: { opacity: 0, y: 16 },
        show: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.22, 1, 0.36, 1] as const } },
      };

  return (
    <motion.div
      variants={container}
      initial="hidden"
      animate="show"
      className="mx-auto max-w-4xl px-4 py-8 md:px-12"
    >
      <motion.header variants={rise} className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 shadow-card">
          <BarChart3 className="h-5 w-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-ink">Insights</h1>
          <p className="text-sm text-ink-muted">Your momentum, mastery, and where to focus next.</p>
        </div>
      </motion.header>

      {isFresh ? (
        <motion.div variants={rise} className="mt-8">
          <EmptyState
            icon={<BarChart3 className="h-6 w-6" />}
            heading={EMPTY_STATES.insights.heading}
            body={EMPTY_STATES.insights.body}
            cta={{ label: EMPTY_STATES.insights.cta, to: '/app/curriculum' }}
          />
        </motion.div>
      ) : (
      <>
      {/* Headline stats */}
      <motion.div variants={rise} className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatTile
          icon={<Flame className="h-5 w-5" />}
          tone="text-orange-600 bg-orange-100 ring-orange-500/20 dark:text-orange-400 dark:bg-orange-500/15"
          label="Day streak"
          value={String(streak.current)}
          sub={streak.longest > streak.current ? `Best: ${streak.longest}` : 'Keep it going'}
        />
        <StatTile
          icon={<Trophy className="h-5 w-5" />}
          tone="text-emerald-600 bg-emerald-100 ring-emerald-500/20 dark:text-emerald-400 dark:bg-emerald-500/15"
          label="Mastered"
          value={`${insights.masteredPct}%`}
          sub={`${statusCounts.mastered} of ${totalTopics} topics`}
        />
        <StatTile
          icon={<CalendarCheck className="h-5 w-5" />}
          label="Active days"
          value={String(insights.activeDays)}
        />
        <StatTile
          icon={<AlertTriangle className="h-5 w-5" />}
          tone="text-red-600 bg-red-100 ring-red-500/20 dark:text-red-400 dark:bg-red-500/15"
          label="Weak areas"
          value={String(insights.weakCount)}
          sub={insights.weakCount ? 'Due for revision' : 'None flagged'}
        />
      </motion.div>

      {/* Activity heatmap */}
      <motion.section variants={rise} className="mt-6 rounded-2xl border border-subtle bg-card p-5 shadow-card">
        <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Study activity</h2>
        <div className="mt-3">
          <ActivityHeatmap activityLog={activityLog} today={today} />
        </div>
      </motion.section>

      {/* Topic status breakdown */}
      <motion.section variants={rise} className="mt-6 rounded-2xl border border-subtle bg-card p-5 shadow-card">
        <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Topic breakdown</h2>
        <div className="mt-3 flex h-3 overflow-hidden rounded-full bg-muted">
          {STATUS_BAR.map((s) => {
            const pct = totalTopics ? (statusCounts[s.key] / totalTopics) * 100 : 0;
            return pct > 0 ? <div key={s.key} className={s.cls} style={{ width: `${pct}%` }} title={`${s.label}: ${statusCounts[s.key]}`} /> : null;
          })}
        </div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1">
          {STATUS_BAR.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted">
              <span className={`h-2.5 w-2.5 rounded-full ${s.cls}`} /> {s.label} · {statusCounts[s.key]}
            </span>
          ))}
        </div>
      </motion.section>

      {/* Per-track mastery */}
      <motion.section variants={rise} className="mt-6 rounded-2xl border border-subtle bg-card p-5 shadow-card">
        <h2 className="font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">Progress by track</h2>
        <div className="mt-4 space-y-3.5">
          {insights.tracks.map((t) => (
            <div key={t.slug}>
              <div className="flex items-center justify-between text-sm">
                <span className="font-semibold text-ink">{t.title}</span>
                <span className="font-mono text-xs font-medium text-ink-subtle">
                  {t.done}/{t.total} · {t.pct}%
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-subtle/60">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-700 ease-out"
                  style={{ width: `${t.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </motion.section>

      {/* Quiz + projects */}
      <motion.div variants={rise} className="mt-6 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
            <Brain className="h-3.5 w-3.5" /> Quizzes
          </h2>
          {insights.quiz.attempts ? (
            <p className="mt-2 text-sm text-ink-muted">
              <span className="font-display text-lg font-semibold text-ink">{insights.quiz.avgPct}%</span> average across{' '}
              {insights.quiz.attempts} {insights.quiz.attempts === 1 ? 'quiz' : 'quizzes'}.
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink-subtle">No quizzes taken yet.</p>
          )}
        </div>
        <div className="rounded-2xl border border-subtle bg-card p-5 shadow-card">
          <h2 className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-subtle">
            <Rocket className="h-3.5 w-3.5" /> Projects
          </h2>
          {insights.projects.total ? (
            <p className="mt-2 text-sm text-ink-muted">
              <span className="font-display text-lg font-semibold text-ink">{insights.projects.shipped}</span> shipped ·{' '}
              {insights.projects.building} building · {insights.projects.total} tracked.
            </p>
          ) : (
            <p className="mt-2 text-sm text-ink-subtle">No projects tracked yet.</p>
          )}
        </div>
      </motion.div>
      </>
      )}
    </motion.div>
  );
};
