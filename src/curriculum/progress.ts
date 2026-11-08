import type { TopicStatus } from '../api';
import type { SubjectSummary } from './types';

/** Completion is tracked at the topic level; a subject/track is derived from it. */
export const topicKey = (id: number) => `topic:${id}`;

// --- Topic status lifecycle -------------------------------------------------

export type TopicLifecycle = 'not-started' | 'learning' | 'revised' | 'mastered';

/** revised | mastered count as "done" for progress % and prerequisite gating. */
export const isDoneStatus = (status: TopicStatus | undefined): boolean =>
  status === 'revised' || status === 'mastered';

export const statusOf = (status: TopicStatus | undefined): TopicLifecycle => status ?? 'not-started';

export const STATUS_DISPLAY: Record<TopicLifecycle, { label: string; pill: string; dot: string }> = {
  'not-started': {
    label: 'Not started',
    pill: 'border-subtle bg-muted text-ink-subtle',
    dot: 'bg-ink-subtle/40',
  },
  learning: {
    label: 'Learning',
    pill: 'border-blue-200 dark:border-blue-500/30 bg-blue-50 dark:bg-blue-500/10 text-blue-700 dark:text-blue-300',
    dot: 'bg-blue-500',
  },
  revised: {
    label: 'Revised',
    pill: 'border-amber-200 dark:border-amber-500/30 bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300',
    dot: 'bg-amber-500',
  },
  mastered: {
    label: 'Mastered',
    pill: 'border-emerald-200 dark:border-emerald-500/30 bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    dot: 'bg-emerald-500',
  },
};

export type SubjectProgress = {
  done: number;
  total: number;
  pct: number;
  complete: boolean;
  started: boolean;
};

export const subjectProgress = (
  topicIds: number[],
  completed: Set<string>,
): SubjectProgress => {
  const total = topicIds.length;
  const done = topicIds.filter((id) => completed.has(topicKey(id))).length;
  return {
    done,
    total,
    pct: total ? Math.round((done / total) * 100) : 0,
    complete: total > 0 && done === total,
    started: done > 0,
  };
};

export const isSubjectComplete = (topicIds: number[], completed: Set<string>): boolean =>
  topicIds.length > 0 && topicIds.every((id) => completed.has(topicKey(id)));

/** A subject is unlocked when every prerequisite subject is complete. */
export const prereqsMet = (
  subject: SubjectSummary,
  bySlug: Map<string, SubjectSummary>,
  completed: Set<string>,
): boolean =>
  subject.prerequisites.every((slug) => {
    const pre = bySlug.get(slug);
    return pre ? isSubjectComplete(pre.topicIds, completed) : false;
  });

export const missingPrereqs = (
  subject: SubjectSummary,
  bySlug: Map<string, SubjectSummary>,
  completed: Set<string>,
): string[] =>
  subject.prerequisites
    .filter((slug) => {
      const pre = bySlug.get(slug);
      return !pre || !isSubjectComplete(pre.topicIds, completed);
    })
    .map((slug) => bySlug.get(slug)?.title ?? slug);
