/**
 * Application-wide timing constants (M19).
 * Centralising these prevents magic numbers from being scattered across the
 * codebase and makes tuning easier — change here, affects everywhere.
 */

// ---------------------------------------------------------------------------
// Cloud sync
// ---------------------------------------------------------------------------

/** Milliseconds to wait after the last state change before flushing to the
 *  cloud (debounce). Keeps the API quiet during rapid typing / topic toggling. */
export const SAVE_DEBOUNCE_MS = 1_000;

/** Base back-off multiplier for hydrate retries. The actual delay on attempt N
 *  is HYDRATE_RETRY_BASE_MS × (N + 1), capped by MAX_HYDRATE_ATTEMPTS. */
export const HYDRATE_RETRY_BASE_MS = 700;

/** Maximum number of automatic hydrate retries before marking sync 'offline'. */
export const MAX_HYDRATE_ATTEMPTS = 3;

// ---------------------------------------------------------------------------
// Activity / streak
// ---------------------------------------------------------------------------

/** How many days of activity history to keep in the local activity log.
 *  The heatmap renders ~16 weeks; 400 days gives comfortable headroom. */
export const ACTIVITY_RETENTION_DAYS = 400;

// ---------------------------------------------------------------------------
// AI Tutor
// ---------------------------------------------------------------------------

/** Maximum characters of an AI tutor response to render (hard-truncation guard). */
export const AI_MAX_RESPONSE_CHARS = 4_000;

/** Milliseconds before an AI request is considered timed out. */
export const AI_REQUEST_TIMEOUT_MS = 30_000;

// ---------------------------------------------------------------------------
// Quiz
// ---------------------------------------------------------------------------

/** Number of questions the QuizSession generates per subject by default. */
export const QUIZ_DEFAULT_QUESTION_COUNT = 5;

// ---------------------------------------------------------------------------
// UI / animations
// ---------------------------------------------------------------------------

/** Stagger interval (ms) for page-load card animations (normal motion). */
export const ANIMATION_STAGGER_MS = 90;

/** Reduced-motion fallback — no delay. */
export const ANIMATION_STAGGER_REDUCED_MS = 0;
