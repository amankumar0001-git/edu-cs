/**
 * Lattice's human voice — one source of truth for the warm, mentor-style
 * microcopy that makes the app feel like a patient tutor rather than a syllabus.
 *
 * Voice principles (see docs/superpowers/specs/2026-07-18-human-friendly-lattice-design.md):
 *   1. Reassure, never pressure — progress is a journey started, not a deficit.
 *   2. Confidence without hype — quiet encouragement, no cheerleading.
 *   3. Respect the learner — plain words over jargon, but keep the rigor.
 *   4. Speak to one person — "you", present tense, warm.
 *   5. Celebrate real milestones, softly.
 *
 * Everything here is pure and framework-free so the personality stays testable
 * and easy to extend during the later full-app sweep.
 */

/** Join names the way a person would: "A", "A and B", "A, B, and C". */
export function humanList(items: string[]): string {
  const parts = items.filter(Boolean);
  if (parts.length === 0) return '';
  if (parts.length === 1) return parts[0];
  if (parts.length === 2) return `${parts[0]} and ${parts[1]}`;
  return `${parts.slice(0, -1).join(', ')}, and ${parts[parts.length - 1]}`;
}

/**
 * Reframe a locked subject from a gate ("Needs: X, Y") into a path the learner
 * is walking toward ("Opens up after X and Y — you'll get there.").
 */
export function lockedSubjectHint(missingTitles: string[]): string {
  const list = humanList(missingTitles);
  if (!list) return 'Opens up as you complete its earlier subjects — you’ll get there.';
  return `Opens up after ${list} — you’ll get there.`;
}

export type LearnerState = {
  topicsDone: number;
  subjectsMastered: number;
  totalSubjects: number;
  /** Current daily streak (from computeStreak). */
  streakDays: number;
  /** Whole days since the learner last did anything; null = never active. */
  daysSinceLastActive: number | null;
};

export type EncouragementTone = 'fresh' | 'welcome-back' | 'progress' | 'caught-up';

export type Encouragement = {
  tone: EncouragementTone;
  /** A greeting — used by the first-run welcome. */
  headline: string;
  /** One warm line for the dashboard hero subtitle. */
  body: string;
  /** A soft, optional celebration of a real milestone. */
  milestone?: string;
};

/** How many idle days before we greet a returning learner with "welcome back". */
const GAP_DAYS = 3;

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Pick the right encouragement for where the learner actually is. Pure and
 * deterministic — the "coaching brain" behind the human-friendly surfaces.
 */
export function pickEncouragement(s: LearnerState): Encouragement {
  const neverStarted = s.topicsDone === 0 && (s.daysSinceLastActive === null || s.daysSinceLastActive === 0);

  if (neverStarted) {
    return {
      tone: 'fresh',
      headline: 'Welcome to Lattice.',
      body: "Nothing done yet — and that's exactly the right place to begin. Take the first step whenever you're ready.",
    };
  }

  if (s.totalSubjects > 0 && s.subjectsMastered >= s.totalSubjects) {
    return {
      tone: 'caught-up',
      headline: "You've reached the end of the path.",
      body: 'Every subject is complete — a genuinely rare thing. Revisit anything that interests you, or just take a moment to notice how far you came.',
    };
  }

  if (s.daysSinceLastActive !== null && s.daysSinceLastActive >= GAP_DAYS && s.topicsDone > 0) {
    return {
      tone: 'welcome-back',
      headline: 'Welcome back.',
      body: "It's been a little while — no worries at all. Your place is exactly where you left it, ready whenever you are.",
    };
  }

  // Default: quietly acknowledge the ground already covered, framed additively.
  const body = `${plural(s.subjectsMastered, 'subject', 'subjects')} done · ${plural(
    s.topicsDone,
    'topic',
    'topics',
  )} under your belt.`;

  let milestone: string | undefined;
  if (s.subjectsMastered === 1) {
    milestone = 'Your first subject is complete — the hardest part is starting, and you’re already past it.';
  } else if (s.topicsDone === 1) {
    milestone = 'First topic done. This is exactly how it’s built — one at a time.';
  } else if (s.streakDays >= 7) {
    milestone = `${s.streakDays} days in a row. That consistency is the whole game.`;
  }

  return { tone: 'progress', headline: 'Good to see you.', body, milestone };
}

/** Warm, non-scary content for the app's empty states. */
export const EMPTY_STATES = {
  revise: {
    heading: 'Nothing to review yet — and that’s fine',
    body: "As you flag tricky topics as weak or take quizzes, they'll gather here for spaced review, so the things you learn actually stick.",
    cta: 'Explore subjects',
  },
  projects: {
    heading: 'Your portfolio starts here',
    body: 'Open any subject and pick a project idea to track it from first spark to shipped. Building real things is how the learning sticks.',
    cta: 'Find a project',
  },
  insights: {
    heading: 'Your insights grow with you',
    body: "Once you start studying, this is where your momentum shows up — streaks, mastery, and a heatmap of the days you showed up. Nothing to see yet, and that's a perfectly good place to begin.",
    cta: 'Take the first step',
  },
} as const;
