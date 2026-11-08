import type { LearnerProfilePayload, TopicStatus } from '../api';
import { prereqsMet, topicKey } from './progress';
import type { SubjectSummary, Track } from './types';

export type PlanBlock = {
  subjectSlug: string;
  subjectTitle: string;
  trackTitle: string;
  hours: number;
  topicsThisWeek: number;
  remainingTopics: number;
  totalTopics: number;
  reason: string;
};

export type WeeklyPlan = {
  mode: 'steady' | 'exam';
  weeklyHours: number;
  totalPlannedHours: number;
  daysToExam: number | null;
  blocks: PlanBlock[];
};

// How strongly each career goal weights each track (kind → weight).
const GOAL_AFFINITY: Record<string, Partial<Record<string, number>>> = {
  placements: { core: 3, foundation: 1 },
  'ai-ml': { ai_ml: 3, foundation: 1, core: 1 },
  systems: { core: 3, foundation: 1 },
  research: { ai_ml: 2, foundation: 2, core: 1 },
  startup: { core: 1, ai_ml: 1, robotics: 1 },
};

type Candidate = {
  subject: SubjectSummary;
  trackKind: string;
  trackTitle: string;
  total: number;
  remaining: number;
  weakCount: number;
  perTopicHours: number;
  remainingHours: number;
  started: boolean;
  score: number;
};

function reasonFor(c: Candidate, mode: 'steady' | 'exam'): string {
  if (c.weakCount > 0) {
    return `${c.weakCount} weak ${c.weakCount === 1 ? 'topic' : 'topics'} to shore up`;
  }
  if (c.started) return `In progress — ${c.remaining} of ${c.total} topics left`;
  if (mode === 'exam') return `Unlocked & high-yield — ${c.remaining} topics`;
  return `Next in ${c.trackTitle} — ${c.remaining} topics`;
}

/**
 * Build a concrete weekly study plan from the learner's profile, current progress,
 * and the prerequisite structure. Pure and deterministic (pass `now` for tests).
 * Picks unlocked + incomplete subjects, orders them by momentum, weak areas, goal
 * affinity, and prerequisite depth, then allocates the weekly-hours budget across them.
 */
export function buildWeeklyPlan(input: {
  tracks: Track[];
  completed: Set<string>;
  topicStatus: Record<string, TopicStatus>;
  weak: Set<string>;
  profile: LearnerProfilePayload;
  now?: number;
}): WeeklyPlan {
  const { tracks, completed, topicStatus, weak, profile } = input;
  const mode: 'steady' | 'exam' = profile.mode === 'exam' ? 'exam' : 'steady';
  const weeklyHours = Math.max(1, profile.weeklyHours || 12);
  const affinity = GOAL_AFFINITY[profile.goal] ?? {};

  const bySlug = new Map<string, SubjectSummary>();
  tracks.forEach((t) => t.subjects.forEach((s) => bySlug.set(s.slug, s)));

  const candidates: Candidate[] = [];
  for (const t of tracks) {
    for (const s of t.subjects) {
      const total = s.topicIds.length;
      if (total === 0) continue;
      const done = s.topicIds.filter((id) => completed.has(topicKey(id))).length;
      if (done === total) continue; // already complete
      if (!prereqsMet(s, bySlug, completed)) continue; // still locked

      const remaining = total - done;
      const weakCount = s.topicIds.filter((id) => weak.has(topicKey(id))).length;
      const perTopicHours = (s.estHours && s.estHours > 0 ? s.estHours : total * 1.5) / total;
      const started =
        done > 0 || s.topicIds.some((id) => topicStatus[topicKey(id)] === 'learning');

      let score = 0;
      if (started) score += mode === 'exam' ? 6 : 5;
      score += weakCount * (mode === 'exam' ? 3 : 1.5);
      score += (affinity[t.kind] ?? 0) * 3;
      score -= t.position * (mode === 'exam' ? 0.3 : 1.2); // foundational first in steady
      score -= s.position * 0.15;

      candidates.push({
        subject: s,
        trackKind: t.kind,
        trackTitle: t.title,
        total,
        remaining,
        weakCount,
        perTopicHours,
        remainingHours: remaining * perTopicHours,
        started,
        score,
      });
    }
  }

  candidates.sort((a, b) => b.score - a.score);

  let daysToExam: number | null = null;
  if (mode === 'exam' && profile.examDate) {
    const now = input.now ?? Date.now();
    const exam = Date.parse(profile.examDate);
    if (!Number.isNaN(exam)) daysToExam = Math.max(0, Math.ceil((exam - now) / 86_400_000));
  }

  // Cap per subject so a full week isn't dumped on one subject — the plan spreads.
  const perSubjectCap = Math.max(2, Math.round(weeklyHours * 0.45));
  let budget = weeklyHours;
  const blocks: PlanBlock[] = [];
  for (const c of candidates) {
    if (budget < 1) break;
    const hours = Math.min(c.remainingHours, budget, perSubjectCap);
    if (hours < 0.5) continue;
    const topicsThisWeek = Math.min(c.remaining, Math.max(1, Math.round(hours / c.perTopicHours)));
    blocks.push({
      subjectSlug: c.subject.slug,
      subjectTitle: c.subject.title,
      trackTitle: c.trackTitle,
      hours: Math.round(hours * 10) / 10,
      topicsThisWeek,
      remainingTopics: c.remaining,
      totalTopics: c.total,
      reason: reasonFor(c, mode),
    });
    budget -= hours;
  }

  const totalPlannedHours = Math.round(blocks.reduce((s, b) => s + b.hours, 0) * 10) / 10;
  return { mode, weeklyHours, totalPlannedHours, daysToExam, blocks };
}
