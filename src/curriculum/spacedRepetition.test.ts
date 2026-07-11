import { describe, it, expect } from 'vitest';
import { schedule, isDue, dueTopicKeys } from './spacedRepetition';
import type { SRMetaPayload } from '../api';

const NOW = new Date('2026-07-07T00:00:00.000Z');
const daysFrom = (d: Date, n: number) => new Date(d.getTime() + n * 86400000).toISOString();

describe('schedule', () => {
  it('schedules a brand-new card one day out on "good"', () => {
    const c = schedule(undefined, 'good', NOW);
    expect(c.reps).toBe(1);
    expect(c.intervalDays).toBe(1);
    expect(c.ease).toBe(2.5);
    expect(c.dueAt).toBe(daysFrom(NOW, 1));
  });

  it('"again" resets reps and makes the card due immediately', () => {
    const prev: SRMetaPayload = { dueAt: daysFrom(NOW, 10), intervalDays: 10, ease: 2.5, reps: 3 };
    const c = schedule(prev, 'again', NOW);
    expect(c.reps).toBe(0);
    expect(c.intervalDays).toBe(0);
    expect(new Date(c.dueAt).getTime()).toBe(NOW.getTime());
  });

  it('grows the interval by ease on mature cards', () => {
    const prev: SRMetaPayload = { dueAt: daysFrom(NOW, 6), intervalDays: 6, ease: 2.5, reps: 3 };
    const c = schedule(prev, 'good', NOW);
    expect(c.intervalDays).toBe(15); // round(6 * 2.5)
    expect(c.reps).toBe(4);
  });

  it('never lets ease fall below the floor', () => {
    let card = schedule(undefined, 'again', NOW);
    for (let i = 0; i < 20; i += 1) card = schedule(card, 'again', NOW);
    expect(card.ease).toBeGreaterThanOrEqual(1.3);
  });
});

describe('isDue / dueTopicKeys', () => {
  it('treats a missing schedule as due', () => {
    expect(isDue(undefined, NOW)).toBe(true);
  });

  it('treats a corrupted (unparseable) dueAt as due, never hiding the card', () => {
    expect(isDue({ dueAt: 'not-a-date', intervalDays: 1, ease: 2.5, reps: 1 }, NOW)).toBe(true);
  });

  it('is due only once dueAt has passed', () => {
    expect(isDue({ dueAt: daysFrom(NOW, -1), intervalDays: 1, ease: 2.5, reps: 1 }, NOW)).toBe(true);
    expect(isDue({ dueAt: daysFrom(NOW, 1), intervalDays: 1, ease: 2.5, reps: 1 }, NOW)).toBe(false);
  });

  it('returns only the due keys', () => {
    const srMeta: Record<string, SRMetaPayload> = {
      'topic:1': { dueAt: daysFrom(NOW, -2), intervalDays: 1, ease: 2.5, reps: 1 },
      'topic:2': { dueAt: daysFrom(NOW, 3), intervalDays: 3, ease: 2.5, reps: 2 },
    };
    expect(dueTopicKeys(srMeta, NOW)).toEqual(['topic:1']);
  });
});
