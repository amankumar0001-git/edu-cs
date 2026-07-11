import type { SRMetaPayload } from '../api';

/** Self-graded recall quality for a revision card (Anki-style). */
export type ReviewGrade = 'again' | 'hard' | 'good' | 'easy';

const MIN_EASE = 1.3;
const DEFAULT_EASE = 2.5;
const DAY_MS = 24 * 60 * 60 * 1000;

const EASE_DELTA: Record<ReviewGrade, number> = {
  again: -0.2,
  hard: -0.15,
  good: 0,
  easy: 0.15,
};

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * SM-2-lite scheduler. Given the prior card (or `undefined` for a brand-new one)
 * and a self-graded recall quality, returns the next schedule. `again` resets the
 * card and makes it due immediately; successful grades grow the interval by the
 * card's ease factor. Pure and deterministic given `now`.
 */
export const schedule = (
  prev: SRMetaPayload | undefined,
  grade: ReviewGrade,
  now: Date,
): SRMetaPayload => {
  const prevEase = prev?.ease ?? DEFAULT_EASE;
  const prevReps = prev?.reps ?? 0;
  const prevInterval = prev?.intervalDays ?? 0;
  const ease = Math.max(MIN_EASE, prevEase + EASE_DELTA[grade]);

  let reps: number;
  let intervalDays: number;
  if (grade === 'again') {
    reps = 0;
    intervalDays = 0; // due again this session
  } else {
    reps = prevReps + 1;
    if (prevReps <= 0) intervalDays = grade === 'easy' ? 2 : 1;
    else if (prevReps === 1) intervalDays = grade === 'hard' ? 2 : grade === 'easy' ? 5 : 3;
    else intervalDays = Math.max(1, Math.round(prevInterval * (grade === 'hard' ? 1.2 : ease)));
  }

  return {
    dueAt: new Date(now.getTime() + intervalDays * DAY_MS).toISOString(),
    intervalDays,
    ease: round2(ease),
    reps,
  };
};

/** A card with no schedule, an unparseable schedule, or whose dueAt has passed is
 *  due for review (a corrupted persisted dueAt must never hide a card forever). */
export const isDue = (meta: SRMetaPayload | undefined, now: Date): boolean => {
  if (!meta?.dueAt) return true;
  const due = new Date(meta.dueAt).getTime();
  return Number.isNaN(due) || due <= now.getTime();
};

/** topicKeys whose card is due at or before `now`. */
export const dueTopicKeys = (srMeta: Record<string, SRMetaPayload>, now: Date): string[] =>
  Object.entries(srMeta)
    .filter(([, m]) => isDue(m, now))
    .map(([k]) => k);
