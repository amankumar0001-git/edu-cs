import { describe, expect, it } from 'vitest';
import type { LearnerProfilePayload } from '../api';
import { nextActions } from './recommend';
import type { SubjectSummary, Track } from './types';

function subject(slug: string, topicIds: number[], opts: Partial<SubjectSummary> = {}): SubjectSummary {
  return {
    id: opts.id ?? topicIds[0] ?? 1,
    slug,
    title: opts.title ?? slug,
    code: null,
    description: null,
    trackId: 1,
    trackSlug: null,
    difficulty: opts.difficulty ?? 2,
    estHours: opts.estHours ?? topicIds.length * 2,
    position: opts.position ?? 0,
    contentVersion: opts.contentVersion ?? 1,
    textbooks: [],
    concepts: [],
    outcomes: [],
    prerequisites: opts.prerequisites ?? [],
    topicCount: topicIds.length,
    topicIds,
  };
}

function track(slug: string, kind: Track['kind'], position: number, subjects: SubjectSummary[]): Track {
  return { id: position + 1, slug, title: slug, description: null, kind, position, subjects };
}

const profile: LearnerProfilePayload = { goal: 'placements', weeklyHours: 10, level: 'steady' };

const base = {
  topicStatus: {},
  srMeta: {},
  weak: new Set<string>(),
  profile,
  lastSubjectId: null as string | null,
};

describe('nextActions', () => {
  it('recommends starting the first unlocked subject for a fresh learner', () => {
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3])])];
    const recs = nextActions({ ...base, tracks, completed: new Set() });
    expect(
      recs.some((r) => r.kind === 'start' && r.action.type === 'open-subject' && r.action.slug === 'intro'),
    ).toBe(true);
  });

  it('recommends finishing a near-complete subject that unlocks another', () => {
    const tracks = [
      track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3])]),
      track('core', 'core', 1, [subject('adv', [4, 5], { prerequisites: ['intro'] })]),
    ];
    const completed = new Set(['topic:1', 'topic:2']); // intro 2/3, one left, gates adv
    const recs = nextActions({ ...base, tracks, completed });
    const unlock = recs.find((r) => r.kind === 'unlock');
    expect(unlock).toBeTruthy();
    expect(unlock!.title).toMatch(/unlock/i);
  });

  it('does not recommend finishing X to unlock a subject already completed out of order', () => {
    const tracks = [
      track('foundations', 'foundation', 0, [subject('intro', [1, 2])]),
      track('core', 'core', 1, [subject('adv', [3], { prerequisites: ['intro'] })]),
    ];
    // adv is complete (studied out of order); intro is 1/2 done, so it *could* be
    // an unlock candidate — but adv needs no unlocking.
    const completed = new Set(['topic:1', 'topic:3']);
    const recs = nextActions({ ...base, tracks, completed });
    expect(recs.every((r) => r.kind !== 'unlock')).toBe(true);
  });

  it('surfaces weak areas', () => {
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3])])];
    const recs = nextActions({ ...base, tracks, completed: new Set(), weak: new Set(['topic:2']) });
    expect(recs.some((r) => r.kind === 'weak')).toBe(true);
  });

  it('surfaces due spaced-repetition topics', () => {
    const now = Date.parse('2026-01-10T00:00:00Z');
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3])])];
    const recs = nextActions({
      ...base,
      tracks,
      completed: new Set(),
      srMeta: { 'topic:1': { dueAt: '2026-01-09T00:00:00Z', intervalDays: 1, ease: 2.5, reps: 1 } },
      now,
    });
    expect(recs.some((r) => r.kind === 'revise')).toBe(true);
  });

  it('returns an all-clear when everything unlocked is complete', () => {
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2])])];
    const recs = nextActions({ ...base, tracks, completed: new Set(['topic:1', 'topic:2']) });
    expect(recs).toHaveLength(1);
    expect(recs[0].kind).toBe('done');
  });
});
