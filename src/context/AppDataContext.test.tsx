import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, cleanup, render, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Mock the network + auth so we can mount the real provider in isolation.
const emptyProgress = {
  profile: { goal: 'placements', weeklyHours: 12, level: 'steady', mode: 'steady', examDate: null },
  completedItemIds: [],
  weakTopicIds: [],
  notes: {},
  quizScores: {},
  topicStatus: {},
  srMeta: {},
  projects: {},
  lastSubjectId: null,
  version: 0,
};

vi.mock('../api', () => ({
  ApiError: class ApiError extends Error {
    constructor(public status: number, public body: string) {
      super(`API error ${status}`);
    }
  },
  fetchProgress: vi.fn(async () => ({ ...emptyProgress })),
  saveProgress: vi.fn(async () => ({ ...emptyProgress, version: 1 })),
  resetProgress: vi.fn(async () => ({ ...emptyProgress })),
}));
vi.mock('../curriculum/api', () => ({
  fetchTracks: vi.fn(async () => []),
  fetchGraph: vi.fn(async () => null),
}));
const session = vi.hoisted(() => ({ user: { id: 42 }, isLocalGuest: false, sharedDevice: false }));
vi.mock('./AuthContext', () => ({ useAuth: () => session }));

import { AppDataProvider, shallowEqual, useAppData, useProgressActions, useProgressSelector } from './AppDataContext';
import { ApiError, fetchProgress, resetProgress, saveProgress } from '../api';
import { clearProgressCache, readProgressValue } from '../hooks/usePersistentState';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
  clearProgressCache(0);
  clearProgressCache(0, true);
  Object.assign(session, { user: { id: 42 }, isLocalGuest: false, sharedDevice: false });
  localStorage.clear();
  sessionStorage.clear();
});

function mountData() {
  return renderHook(() => useAppData(), {
    wrapper: ({ children }) => <MemoryRouter><AppDataProvider>{children}</AppDataProvider></MemoryRouter>,
  });
}

describe('learner progress recovery', () => {
  it('keeps guest completion, review and notes across reloads without private requests', async () => {
    Object.assign(session, { user: { id: 0 }, isLocalGuest: true });
    const first = mountData();
    await act(async () => {
      first.result.current.setTopicStatus(7, 'revised');
      first.result.current.toggleWeak(8);
      first.result.current.setNote('math', 'A synthetic note');
      first.result.current.recordQuiz('subject:math', 2, 3);
      first.result.current.rememberSubject('math');
    });
    expect(first.result.current.sync).toBe('local');
    first.unmount();
    const second = mountData();
    expect(second.result.current.completed.has('topic:7')).toBe(true);
    expect(second.result.current.weak.has('topic:8')).toBe(true);
    expect(second.result.current.notes.math).toBe('A synthetic note');
    expect(second.result.current.lastSubjectId).toBe('math');
    expect(second.result.current.quizScores['subject:math']?.correct).toBe(2);
    await act(async () => { await second.result.current.handleReset(); });
    second.unmount();
    const third = mountData();
    await act(async () => { await third.result.current.saveNow(); });
    expect(third.result.current.completed.size).toBe(0);
    expect(third.result.current.notes).toEqual({});
    expect(third.result.current.lastSubjectId).toBeNull();
    expect(fetchProgress).not.toHaveBeenCalled();
    expect(saveProgress).not.toHaveBeenCalled();
    expect(resetProgress).not.toHaveBeenCalled();
  });

  it('isolates a shared guest tab and its reset from a persistent guest', async () => {
    localStorage.setItem('cs-roadmap-v3:u0:notes', '{"math":"first"}');
    Object.assign(session, { user: { id: 0 }, isLocalGuest: true, sharedDevice: true });
    const { result } = mountData();
    expect(result.current.syncLabel).toBe('This tab');
    expect(result.current.notes).toEqual({});
    await act(async () => { result.current.setNote('math', 'second'); });
    expect(sessionStorage.getItem('cs-roadmap-v3:tab-u0:notes')).toBe('{"math":"second"}');
    await act(async () => { await result.current.handleReset(); });
    expect(readProgressValue('u0', 'notes')).toBe('{"math":"first"}');
    expect(result.current.notes).toEqual({});
  });

  it('keeps the guest session usable and warns if the browser refuses storage', async () => {
    Object.assign(session, { user: { id: 0 }, isLocalGuest: true });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('disabled'); });
    const { result } = mountData();
    await act(async () => { result.current.setNote('math', 'ephemeral'); });
    expect(result.current.notes.math).toBe('ephemeral');
    expect(result.current.syncLabel).toBe('Unsaved');
    expect(await result.current.saveNow()).toBe(false);
  });

  it('recovers pending edits after reload and retries with the updated server version', async () => {
    localStorage.setItem('cs-roadmap-v3:u42:pending', 'true');
    localStorage.setItem('cs-roadmap-v3:u42:notes', '{"math":"local"}');
    vi.mocked(fetchProgress)
      .mockResolvedValueOnce({ ...emptyProgress, version: 4 } as Awaited<ReturnType<typeof fetchProgress>>)
      .mockResolvedValueOnce({ ...emptyProgress, version: 5, notes: { logic: 'remote' } } as Awaited<ReturnType<typeof fetchProgress>>);
    vi.mocked(saveProgress).mockRejectedValueOnce(new ApiError(409, 'conflict'));
    const { result } = mountData();
    await waitFor(() => expect(result.current.sync).toBe('saving'));
    await act(async () => { await result.current.saveNow(); });
    expect(result.current.notes).toEqual({ math: 'local', logic: 'remote' });
    await act(async () => { await result.current.saveNow(); });
    expect(saveProgress).toHaveBeenLastCalledWith(expect.objectContaining({ notes: result.current.notes }), 5);
    expect(readProgressValue('u42', 'pending')).toBe('false');
  });

  it('uses the version returned by reset and retains work after a failed reset', async () => {
    const { result } = mountData();
    await waitFor(() => expect(result.current.sync).toBe('connected'));
    await act(async () => { result.current.setNote('math', 'keep me'); });
    vi.mocked(resetProgress).mockRejectedValueOnce(new Error('offline'));
    await act(async () => { await expect(result.current.handleReset()).rejects.toThrow(/reconnect/i); });
    expect(result.current.notes.math).toBe('keep me');
    vi.mocked(resetProgress).mockResolvedValueOnce({ ...emptyProgress, version: 9 } as Awaited<ReturnType<typeof resetProgress>>);
    await act(async () => { await result.current.handleReset(); });
    await act(async () => { result.current.setTopicStatus(8, 'revised'); });
    await act(async () => { await result.current.saveNow(); });
    expect(saveProgress).toHaveBeenLastCalledWith(expect.objectContaining({ notes: {}, completedItemIds: ['topic:8'] }), 9);
  });
});

describe('shallowEqual', () => {
  it('compares objects one level deep', () => {
    expect(shallowEqual({ a: 1, b: 2 }, { a: 1, b: 2 })).toBe(true);
    expect(shallowEqual({ a: 1 }, { a: 2 })).toBe(false);
    expect(shallowEqual({ a: 1 }, { a: 1, b: 2 })).toBe(false);
    const set = new Set([1]);
    expect(shallowEqual({ s: set }, { s: set })).toBe(true); // same ref
    expect(shallowEqual({ s: new Set([1]) }, { s: new Set([1]) })).toBe(false); // diff ref
  });
});

describe('useProgressSelector selective subscription (H1)', () => {
  it('re-renders on completion changes but NOT on unrelated note edits', async () => {
    const completedRenders = vi.fn();
    let actions: ReturnType<typeof useProgressActions>;

    const CompletedProbe: React.FC = () => {
      const completed = useProgressSelector((s) => s.completed);
      completedRenders();
      return <span data-testid="n">{completed.size}</span>;
    };
    const ActionsGrabber: React.FC = () => {
      actions = useProgressActions();
      return null;
    };

    render(
      <MemoryRouter>
        <AppDataProvider>
          <CompletedProbe />
          <ActionsGrabber />
        </AppDataProvider>
      </MemoryRouter>,
    );

    // Fully settle the async hydrate (fetchProgress) before measuring.
    await waitFor(() => expect(completedRenders).toHaveBeenCalled());
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    const rendersAfterMount = completedRenders.mock.calls.length;

    // A note edit must NOT re-render a consumer that only reads `completed`.
    await act(async () => {
      actions.setNote('dsa', 'a note');
    });
    expect(completedRenders.mock.calls.length).toBe(rendersAfterMount);

    // Completing a topic MUST re-render it.
    await act(async () => {
      actions.toggleTopic(1);
    });
    await waitFor(() =>
      expect(completedRenders.mock.calls.length).toBeGreaterThan(rendersAfterMount),
    );
  });
});
