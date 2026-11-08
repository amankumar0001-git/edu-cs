import { describe, it, expect } from 'vitest';
import { computeStreak, heatmapWeeks, computeInsights, daysSinceActive, localDayKey } from './insights';
import type { Track } from './types';

const TODAY = new Date('2026-07-07T09:00:00.000Z');
// Key days in the SAME local frame the implementation uses (localDayKey), so the
// tests are timezone-independent.
const key = (offsetDays: number) => localDayKey(new Date(TODAY.getTime() - offsetDays * 86400000));

describe('daysSinceActive', () => {
  it('returns null when the learner has never been active', () => {
    expect(daysSinceActive({}, TODAY)).toBeNull();
    expect(daysSinceActive({ [key(2)]: 0 }, TODAY)).toBeNull();
  });

  it('returns 0 when active today', () => {
    expect(daysSinceActive({ [key(0)]: 1 }, TODAY)).toBe(0);
  });

  it('measures whole days since the most recent active day', () => {
    expect(daysSinceActive({ [key(9)]: 1, [key(4)]: 2 }, TODAY)).toBe(4);
  });
});

describe('computeStreak', () => {
  it('returns zero for no activity', () => {
    expect(computeStreak({}, TODAY)).toEqual({ current: 0, longest: 0 });
  });

  it('counts consecutive days ending today', () => {
    const log = { [key(0)]: 2, [key(1)]: 1, [key(2)]: 3 };
    expect(computeStreak(log, TODAY)).toEqual({ current: 3, longest: 3 });
  });

  it('keeps a live streak when today has no activity yet (ends yesterday)', () => {
    const log = { [key(1)]: 1, [key(2)]: 1 }; // yesterday + day before, nothing today
    expect(computeStreak(log, TODAY).current).toBe(2);
  });

  it('breaks the current streak on a gap but reports the longest run', () => {
    const log = { [key(0)]: 1, [key(2)]: 1, [key(3)]: 1, [key(4)]: 1 }; // today, then gap
    const s = computeStreak(log, TODAY);
    expect(s.current).toBe(1); // only today
    expect(s.longest).toBe(3); // the 2-3-4 run
  });

  it('ignores days with a zero count', () => {
    const log = { [key(0)]: 0, [key(1)]: 1 };
    expect(computeStreak(log, TODAY).current).toBe(1);
  });
});

describe('heatmapWeeks', () => {
  it('produces weeks columns of 7 days, with today in the last column', () => {
    const grid = heatmapWeeks({ [key(0)]: 4 }, TODAY, 12);
    expect(grid).toHaveLength(12);
    expect(grid.every((col) => col.length === 7)).toBe(true);
    const lastCol = grid[grid.length - 1];
    const todayCell = lastCol.find((c) => c.date === key(0));
    expect(todayCell?.count).toBe(4);
  });
});

describe('computeInsights', () => {
  const tracks: Track[] = [
    {
      id: 1,
      slug: 'foundations',
      title: 'Foundations',
      kind: 'foundation',
      position: 0,
      subjects: [
        { id: 1, slug: 'a', title: 'A', trackId: 1, difficulty: 1, position: 0, contentVersion: 1, textbooks: [], concepts: [], outcomes: [], prerequisites: [], topicCount: 2, topicIds: [1, 2] },
      ],
    },
  ];

  it('aggregates status, mastery, quiz and project stats', () => {
    const insights = computeInsights(
      {
        tracks,
        completed: new Set(['topic:1']),
        topicStatus: { 'topic:1': 'mastered', 'topic:2': 'learning' },
        weakTopicIds: ['topic:2'],
        quizScores: { 'subject:a': { correct: 4, total: 5, updatedAt: '2026-07-07' } },
        projects: { 'a#1': { status: 'shipped' }, 'a#2': { status: 'building' } },
        activityLog: { [key(0)]: 3 },
      },
      TODAY,
    );
    expect(insights.totalTopics).toBe(2);
    expect(insights.statusCounts).toEqual({ notStarted: 0, learning: 1, revised: 0, mastered: 1 });
    expect(insights.masteredPct).toBe(50);
    expect(insights.tracks[0]).toMatchObject({ slug: 'foundations', done: 1, total: 2, pct: 50 });
    expect(insights.weakCount).toBe(1);
    expect(insights.quiz).toEqual({ attempts: 1, avgPct: 80 });
    expect(insights.projects).toEqual({ total: 2, shipped: 1, building: 1 });
    expect(insights.streak.current).toBe(1);
  });
});
