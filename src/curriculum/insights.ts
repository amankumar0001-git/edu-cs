import type { ProjectPayload, QuizScorePayload, TopicStatus } from '../api';
import type { Track } from './types';
import { topicKey } from './progress';

const DAY = 86400000;
const iso = (d: Date) => d.toISOString().slice(0, 10);
const pad = (n: number) => String(n).padStart(2, '0');
/**
 * The learner's LOCAL calendar day (YYYY-MM-DD). Activity is keyed in this frame
 * (see AppDataContext.markTouched) so streaks follow local days, not UTC — a
 * study session at 11pm and one at 6pm the next day stay two separate days even
 * for users far from UTC.
 */
export const localDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** Midnight-UTC Date for a YYYY-MM-DD key (stable, DST-free day arithmetic). */
const utcDay = (key: string) => new Date(`${key}T00:00:00.000Z`);

export type Streak = { current: number; longest: number };

/**
 * Current + longest daily study streak from the activity map. "Current" counts
 * consecutive days ending today, or ending yesterday if today has no activity yet
 * (so an unstudied morning doesn't zero a live streak). Pure given `today`.
 */
export const computeStreak = (
  activityLog: Record<string, number>,
  today: Date,
): Streak => {
  const days = new Set(
    Object.entries(activityLog)
      .filter(([, c]) => c > 0)
      .map(([d]) => d),
  );
  if (!days.size) return { current: 0, longest: 0 };

  // Longest run of consecutive days.
  const sorted = [...days].sort();
  let longest = 0;
  let run = 0;
  let prev: number | null = null;
  for (const d of sorted) {
    const t = utcDay(d).getTime();
    run = prev !== null && t - prev === DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
    prev = t;
  }

  // Current run, walking back from today (allow "today not studied yet").
  let cursor = utcDay(localDayKey(today));
  if (!days.has(iso(cursor))) cursor = new Date(cursor.getTime() - DAY);
  let current = 0;
  while (days.has(iso(cursor))) {
    current += 1;
    cursor = new Date(cursor.getTime() - DAY);
  }
  return { current, longest };
};

/**
 * Whole days since the learner last did anything (0 = active today), or null if
 * they have never been active. Used to decide when to greet a returning learner.
 * Pure given `today`.
 */
export const daysSinceActive = (
  activityLog: Record<string, number>,
  today: Date,
): number | null => {
  const days = Object.entries(activityLog)
    .filter(([, c]) => c > 0)
    .map(([d]) => d);
  if (days.length === 0) return null;
  const last = days.sort().at(-1)!;
  const diff = utcDay(localDayKey(today)).getTime() - utcDay(last).getTime();
  return Math.max(0, Math.round(diff / DAY));
};

export type HeatCell = { date: string; count: number };

/**
 * A GitHub-style heatmap grid: `weeks` columns (oldest → newest), each a Sun→Sat
 * array of 7 cells. The newest column contains `today`. Future cells are count 0.
 */
export const heatmapWeeks = (
  activityLog: Record<string, number>,
  today: Date,
  weeks = 16,
): HeatCell[][] => {
  const end = utcDay(localDayKey(today));
  const lastSaturday = new Date(end.getTime() + (6 - end.getUTCDay()) * DAY);
  const grid: HeatCell[][] = [];
  for (let c = 0; c < weeks; c += 1) {
    const colSat = new Date(lastSaturday.getTime() - (weeks - 1 - c) * 7 * DAY);
    const col: HeatCell[] = [];
    for (let d = 0; d < 7; d += 1) {
      const key = iso(new Date(colSat.getTime() - (6 - d) * DAY));
      col.push({ date: key, count: activityLog[key] ?? 0 });
    }
    grid.push(col);
  }
  return grid;
};

export type Insights = {
  streak: Streak;
  activeDays: number;
  totalTopics: number;
  statusCounts: { notStarted: number; learning: number; revised: number; mastered: number };
  masteredPct: number;
  tracks: { slug: string; title: string; kind: string; done: number; total: number; pct: number }[];
  weakCount: number;
  quiz: { attempts: number; avgPct: number };
  projects: { total: number; shipped: number; building: number };
};

export const computeInsights = (
  input: {
    tracks: Track[];
    completed: Set<string>;
    topicStatus: Record<string, TopicStatus>;
    weakTopicIds: string[];
    quizScores: Record<string, QuizScorePayload>;
    projects: Record<string, ProjectPayload>;
    activityLog: Record<string, number>;
  },
  today: Date,
): Insights => {
  const { tracks, completed, topicStatus, weakTopicIds, quizScores, projects, activityLog } = input;

  const statusCounts = { notStarted: 0, learning: 0, revised: 0, mastered: 0 };
  for (const s of Object.values(topicStatus)) {
    if (s === 'learning') statusCounts.learning += 1;
    else if (s === 'revised') statusCounts.revised += 1;
    else if (s === 'mastered') statusCounts.mastered += 1;
  }
  const totalTopics = tracks.reduce(
    (n, t) => n + t.subjects.reduce((m, s) => m + s.topicIds.length, 0),
    0,
  );
  statusCounts.notStarted = Math.max(
    0,
    totalTopics - statusCounts.learning - statusCounts.revised - statusCounts.mastered,
  );

  const trackStats = tracks.map((t) => {
    const ids = t.subjects.flatMap((s) => s.topicIds);
    const done = ids.filter((id) => completed.has(topicKey(id))).length;
    return {
      slug: t.slug,
      title: t.title,
      kind: t.kind,
      done,
      total: ids.length,
      pct: ids.length ? Math.round((done / ids.length) * 100) : 0,
    };
  });

  const scores = Object.values(quizScores);
  const avgPct = scores.length
    ? Math.round(
        (scores.reduce((s, q) => s + (q.total ? q.correct / q.total : 0), 0) / scores.length) * 100,
      )
    : 0;

  const projVals = Object.values(projects);

  return {
    streak: computeStreak(activityLog, today),
    activeDays: Object.values(activityLog).filter((c) => c > 0).length,
    totalTopics,
    statusCounts,
    masteredPct: totalTopics ? Math.round((statusCounts.mastered / totalTopics) * 100) : 0,
    tracks: trackStats,
    weakCount: weakTopicIds.length,
    quiz: { attempts: scores.length, avgPct },
    projects: {
      total: projVals.length,
      shipped: projVals.filter((p) => p.status === 'shipped').length,
      building: projVals.filter((p) => p.status === 'building').length,
    },
  };
};
