import type { SubjectSummary } from './types';

/** Completion is tracked at the topic level; a subject/track is derived from it. */
export const topicKey = (id: number) => `topic:${id}`;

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
