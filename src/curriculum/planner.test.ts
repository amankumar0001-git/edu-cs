import { describe, expect, it } from 'vitest';
import type { LearnerProfilePayload } from '../api';
import { buildWeeklyPlan } from './planner';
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

const profile = (over: Partial<LearnerProfilePayload> = {}): LearnerProfilePayload => ({
  goal: 'placements',
  weeklyHours: 10,
  level: 'steady',
  ...over,
});

describe('buildWeeklyPlan', () => {
  it('plans an unlocked, incomplete subject and respects the weekly-hours budget', () => {
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3, 4], { estHours: 8 })])];
    const plan = buildWeeklyPlan({ tracks, completed: new Set(), topicStatus: {}, weak: new Set(), profile: profile() });
    expect(plan.blocks.map((b) => b.subjectSlug)).toEqual(['intro']);
    expect(plan.totalPlannedHours).toBeLessThanOrEqual(10);
    expect(plan.blocks[0].topicsThisWeek).toBeGreaterThan(0);
  });

  it('excludes locked (unmet-prereq) and completed subjects', () => {
    const tracks = [
      track('foundations', 'foundation', 0, [subject('intro', [1, 2], {})]),
      track('core', 'core', 1, [subject('adv', [3, 4], { prerequisites: ['intro'] })]),
    ];
    const plan = buildWeeklyPlan({ tracks, completed: new Set(), topicStatus: {}, weak: new Set(), profile: profile() });
    const slugs = plan.blocks.map((b) => b.subjectSlug);
    expect(slugs).toContain('intro');
    expect(slugs).not.toContain('adv'); // locked: intro incomplete
  });

  it('unlocks a subject once its prerequisite is complete', () => {
    const tracks = [
      track('foundations', 'foundation', 0, [subject('intro', [1, 2], {})]),
      track('core', 'core', 1, [subject('adv', [3, 4], { prerequisites: ['intro'] })]),
    ];
    const completed = new Set(['topic:1', 'topic:2']); // intro done
    const plan = buildWeeklyPlan({ tracks, completed, topicStatus: {}, weak: new Set(), profile: profile() });
    expect(plan.blocks.map((b) => b.subjectSlug)).toContain('adv');
    expect(plan.blocks.map((b) => b.subjectSlug)).not.toContain('intro'); // complete
  });

  it('computes daysToExam in exam mode', () => {
    const now = Date.parse('2026-01-01T00:00:00Z');
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3])])];
    const plan = buildWeeklyPlan({
      tracks,
      completed: new Set(),
      topicStatus: {},
      weak: new Set(),
      profile: profile({ mode: 'exam', examDate: '2026-01-11' }),
      now,
    });
    expect(plan.mode).toBe('exam');
    expect(plan.daysToExam).toBe(10);
  });

  it('surfaces weak topics in the block reason', () => {
    const tracks = [track('foundations', 'foundation', 0, [subject('intro', [1, 2, 3, 4])])];
    const plan = buildWeeklyPlan({
      tracks,
      completed: new Set(),
      topicStatus: {},
      weak: new Set(['topic:2', 'topic:3']),
      profile: profile(),
    });
    expect(plan.blocks[0].reason).toMatch(/weak/i);
  });
});
