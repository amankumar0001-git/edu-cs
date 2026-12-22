import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ProgressSnapshot } from './AppDataContext';
import { prepareGuestTransfer } from './guestTransfer';
import { readProgressValue, writeProgressValue } from '../hooks/usePersistentState';

const records = vi.hoisted(() => ({
  local: { slug: 'math', chapters: [{ title: 'Sums', topics: [{ id: 5, title: 'Counting' }] }] },
  remote: { slug: 'math', chapters: [{ title: 'Sums', topics: [{ id: 9, title: 'Counting' }] }] },
}));
vi.mock('../curriculum/api', () => ({
  fetchTracks: vi.fn(async () => [{ subjects: [{ slug: 'math', topicIds: [5] }] }]),
  fetchSubjectDetail: vi.fn(async (_slug, local) => local ? records.local : records.remote),
}));

function snapshot(): ProgressSnapshot {
  return {
    profile: { goal: 'placements', level: 'beginner', weeklyHours: 2 },
    notes: { math: 'synthetic' }, lastSubjectId: 'math', completedItemIds: ['topic:5'],
    completed: new Set(['topic:5']), topicStatus: { 'topic:5': 'revised' },
    weak: new Set(['topic:5']), weakTopicIds: ['topic:5'],
    quizScores: { 'topic:5': { correct: 2, total: 3, updatedAt: '2026-01-01' } },
    srMeta: { 'topic:5': { dueAt: '2026-01-02', intervalDays: 1, ease: 2.5, reps: 1 } },
    projects: {}, activityLog: { '2026-01-01': 3 },
  };
}

afterEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.restoreAllMocks();
});

describe('guest upgrade', () => {
  it('translates numeric topic IDs and transfers only after successful registration', async () => {
    const progress = snapshot();
    writeProgressValue('u0', 'notes', progress.notes);
    const commit = await prepareGuestTransfer(progress, false);
    expect(readProgressValue('u0', 'notes')).toBeTruthy();
    expect(readProgressValue('u20', 'notes')).toBeNull();
    expect(() => commit(0)).toThrow();
    commit(20);
    expect(readProgressValue('u20', 'pending')).toBe('true');
    expect(readProgressValue('u20', 'topic-status')).toBe('{"topic:9":"revised"}');
    expect(readProgressValue('u20', 'weak')).toBe('["topic:9"]');
    expect(readProgressValue('u20', 'quiz')).toContain('topic:9');
    expect(readProgressValue('u20', 'sr-meta')).toContain('topic:9');
    expect(readProgressValue('u20', 'notes')).toBe(JSON.stringify(progress.notes));
    expect(readProgressValue('u0', 'notes')).toBeNull();
  });

  it('preserves the original records if any saved lesson cannot be mapped', async () => {
    const progress = snapshot();
    progress.weakTopicIds.push('topic:99');
    writeProgressValue('u0', 'notes', progress.notes);
    await expect(prepareGuestTransfer(progress, false)).rejects.toThrow(/match/);
    expect(readProgressValue('u0', 'notes')).toBe(JSON.stringify(progress.notes));
  });

  it('keeps guest and account data in the shared tab only', async () => {
    const progress = snapshot();
    writeProgressValue('u0', 'notes', { separate: true });
    writeProgressValue('tab-u0', 'notes', progress.notes);
    const commit = await prepareGuestTransfer(progress, true);
    commit(20);
    expect(readProgressValue('u0', 'notes')).toBe('{"separate":true}');
    expect(readProgressValue('tab-u0', 'notes')).toBeNull();
    expect(readProgressValue('tab-u20', 'notes')).toBe(JSON.stringify(progress.notes));
    expect(readProgressValue('u20', 'notes')).toBeNull();
  });
});
