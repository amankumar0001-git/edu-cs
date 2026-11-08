import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { act, render, waitFor } from '@testing-library/react';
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
vi.mock('./AuthContext', () => ({ useAuth: () => ({ user: { id: 42 } }) }));

import { AppDataProvider, shallowEqual, useProgressActions, useProgressSelector } from './AppDataContext';

afterEach(() => {
  localStorage.clear();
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
