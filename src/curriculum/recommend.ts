import type { LearnerProfilePayload, SRMetaPayload, TopicStatus } from '../api';
import { isSubjectComplete, prereqsMet, subjectProgress, topicKey } from './progress';
import type { SubjectSummary, Track } from './types';

export type RecAction =
  | { label: string; type: 'open-subject'; slug: string }
  | { label: string; type: 'navigate'; to: string };

export type Recommendation = {
  id: string;
  kind: 'revise' | 'weak' | 'unlock' | 'continue' | 'start' | 'done';
  title: string;
  detail: string;
  action: RecAction;
};

/**
 * Produce a short, concrete, data-driven "what to do next" list — never vague
 * motivational text. Pure and deterministic (pass `now` for tests).
 */
export function nextActions(input: {
  tracks: Track[];
  completed: Set<string>;
  topicStatus: Record<string, TopicStatus>;
  srMeta: Record<string, SRMetaPayload>;
  weak: Set<string>;
  profile: LearnerProfilePayload;
  lastSubjectId?: string | null;
  now?: number;
  limit?: number;
}): Recommendation[] {
  const { tracks, completed, srMeta, weak, lastSubjectId } = input;
  const now = input.now ?? Date.now();
  const limit = input.limit ?? 3;

  const subjects = tracks.flatMap((t) => t.subjects);
  const bySlug = new Map<string, SubjectSummary>();
  subjects.forEach((s) => bySlug.set(s.slug, s));

  // Reverse prerequisite map: which subjects depend on each slug.
  const dependents = new Map<string, SubjectSummary[]>();
  for (const s of subjects) {
    for (const pre of s.prerequisites) {
      const list = dependents.get(pre) ?? [];
      list.push(s);
      dependents.set(pre, list);
    }
  }

  const recs: Recommendation[] = [];

  // 1. Spaced-repetition: topics due now.
  const dueCount = Object.values(srMeta).filter((m) => {
    const t = Date.parse(m.dueAt);
    return !Number.isNaN(t) && t <= now;
  }).length;
  if (dueCount > 0) {
    recs.push({
      id: 'revise-due',
      kind: 'revise',
      title: `${dueCount} ${dueCount === 1 ? 'topic is' : 'topics are'} due for revision`,
      detail: 'Review them now so they don’t fade — spaced repetition schedules the next round.',
      action: { label: 'Start revision', type: 'navigate', to: '/app/revise' },
    });
  }

  // 2. Weak areas: the subject holding the most flagged-weak topics.
  if (weak.size > 0) {
    let best: { subject: SubjectSummary; count: number } | null = null;
    for (const s of subjects) {
      const count = s.topicIds.filter((id) => weak.has(topicKey(id))).length;
      if (count > 0 && (!best || count > best.count)) best = { subject: s, count };
    }
    if (best) {
      recs.push({
        id: `weak-${best.subject.slug}`,
        kind: 'weak',
        title: `Shore up ${best.count} weak ${best.count === 1 ? 'topic' : 'topics'} in ${best.subject.title}`,
        detail: 'Weak areas compound — revisit these before building on top of them.',
        action: { label: 'Review subject', type: 'open-subject', slug: best.subject.slug },
      });
    }
  }

  // 3. "Finish X to unlock Y" — a near-complete unlocked subject that gates others.
  let unlockRec: Recommendation | null = null;
  for (const s of subjects) {
    if (isSubjectComplete(s.topicIds, completed)) continue;
    if (!prereqsMet(s, bySlug, completed)) continue;
    const prog = subjectProgress(s.topicIds, completed);
    if (!prog.started || prog.total - prog.done > 3) continue;
    // Which still-incomplete subjects would this unlock (all their other prereqs
    // done)? Skip dependents the learner already finished out of order.
    const wouldUnlock = (dependents.get(s.slug) ?? []).filter(
      (dep) =>
        !isSubjectComplete(dep.topicIds, completed) &&
        dep.prerequisites.every(
          (p) => p === s.slug || isSubjectComplete(bySlug.get(p)?.topicIds ?? [], completed),
        ),
    );
    if (wouldUnlock.length > 0) {
      const left = prog.total - prog.done;
      unlockRec = {
        id: `unlock-${s.slug}`,
        kind: 'unlock',
        title: `Finish ${s.title} (${left} ${left === 1 ? 'topic' : 'topics'} left) to unlock ${wouldUnlock[0].title}`,
        detail:
          wouldUnlock.length > 1
            ? `Unlocks ${wouldUnlock.length} more subjects.`
            : 'One step from opening the next subject.',
        action: { label: 'Finish it', type: 'open-subject', slug: s.slug },
      };
      break;
    }
  }
  if (unlockRec) recs.push(unlockRec);

  // 4. Continue last-opened, else start the next unlocked subject.
  const last = lastSubjectId ? bySlug.get(lastSubjectId) : undefined;
  const lastProg = last ? subjectProgress(last.topicIds, completed) : undefined;
  if (last && lastProg && lastProg.started && !lastProg.complete) {
    recs.push({
      id: `continue-${last.slug}`,
      kind: 'continue',
      title: `Continue ${last.title}`,
      detail: `${lastProg.done}/${lastProg.total} topics done — pick up where you left off.`,
      action: { label: 'Resume', type: 'open-subject', slug: last.slug },
    });
  } else {
    const next = subjects.find(
      (s) => !isSubjectComplete(s.topicIds, completed) && prereqsMet(s, bySlug, completed),
    );
    if (next) {
      recs.push({
        id: `start-${next.slug}`,
        kind: 'start',
        title: `Start ${next.title}`,
        detail: `Difficulty ${next.difficulty}/5${next.estHours ? ` · ~${next.estHours}h` : ''} — it's open and a natural next step.`,
        action: { label: 'Start studying', type: 'open-subject', slug: next.slug },
      });
    }
  }

  // De-dupe by id AND by target subject (so "finish X" and "continue X" don't both
  // point at the same subject), keeping the first (higher-priority) occurrence.
  const seen = new Set<string>();
  const deduped = recs.filter((r) => {
    const key = r.action.type === 'open-subject' ? `subj:${r.action.slug}` : r.id;
    if (seen.has(key) || seen.has(r.id)) return false;
    seen.add(key);
    seen.add(r.id);
    return true;
  });

  if (deduped.length === 0) {
    deduped.push({
      id: 'all-clear',
      kind: 'done',
      title: 'Everything unlocked so far is complete',
      detail: 'Great pace. Explore the curriculum to line up your next track.',
      action: { label: 'Browse curriculum', type: 'navigate', to: '/app/curriculum' },
    });
  }

  return deduped.slice(0, limit);
}
