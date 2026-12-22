import React from 'react';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api';
import { QuizSession } from './QuizSession';
import type { CurriculumTopic } from './types';

const auth = { user: { id: 19 }, isGuest: false };
const progress = { recordQuiz: vi.fn(), addWeakTopics: vi.fn() };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));
vi.mock('../context/AppDataContext', () => ({ useProgressActions: () => progress }));

const topics: CurriculumTopic[] = [
  { id: 1, title: 'Waiting in line', notes: 'A **queue** takes the oldest item first.', importance: 'high', resources: [], subtopics: [] },
  { id: 2, title: 'A pile of plates', notes: 'A **stack** takes the newest item first.', importance: 'high', resources: [], subtopics: [] },
];
const fetchMock = vi.fn<typeof fetch>();
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const quiz = (lessons = topics) => render(
  <MemoryRouter>
    <QuizSession subjectSlug="dsa" subjectTitle="Data structures"
      topicIds={[1, 2]} topics={lessons} onClose={vi.fn()} />
  </MemoryRouter>,
);

beforeEach(() => {
  auth.isGuest = false;
  tokenStore.set('test-session');
  vi.stubGlobal('fetch', fetchMock.mockReset());
});
afterEach(() => {
  cleanup();
  tokenStore.clear();
  vi.clearAllMocks();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('QuizSession', () => {
  it('teaches offline, records a guest score and offers only missed lessons for review', () => {
    auth.isGuest = true;
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    quiz();
    expect(screen.queryByRole('button', { name: 'Generate AI quiz' })).toBeNull();
    click('Start practice quiz');
    expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Next question' }).disabled).toBe(true);
    const missed = screen.getByRole('heading').textContent?.includes('oldest') ? topics[0] : topics[1];
    const choice = missed.id === 1 ? 'stack' : 'queue';
    fireEvent.click(screen.getByText(choice));
    expect(screen.getByRole('status').textContent).toContain('The answer is');
    expect(screen.getByRole('status').textContent).toContain(missed.notes!.replaceAll('**', ''));
    click('Next question');
    fireEvent.click(screen.getByText(choice));
    expect(screen.getByRole('status').textContent).toContain('Correct!');
    click('See results');
    expect(screen.getByText('1 of 2 correct')).toBeTruthy();
    expect(progress.recordQuiz).toHaveBeenCalledWith('subject:dsa', 1, 2);
    expect(screen.getByText(missed.title)).toBeTruthy();
    click('Review missed topics');
    expect(progress.addWeakTopics).toHaveBeenCalledWith([missed.id]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('waits for a deliberate AI request and keeps local practice available on failure', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ detail: 'internal message' }, { status: 503 }));
    quiz();
    expect(screen.getByText(/public subject title to Groq/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
    click('Generate AI quiz');
    expect((await screen.findByRole('alert')).textContent).toContain('Quiz unavailable');
    expect(screen.queryByText(/internal message/)).toBeNull();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/ai\/quiz$/);
    expect(JSON.parse(String(init?.body))).toEqual({ subjectSlug: 'dsa', subject: 'Data structures', count: 5 });
    click('Start practice quiz');
    expect(screen.getByText('Lesson practice')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('cancels an in-flight quiz on close', () => {
    fetchMock.mockImplementationOnce(() => new Promise(() => {}));
    const view = quiz();
    click('Generate AI quiz');
    expect(screen.getByRole('status').textContent).toContain('Generating');
    const signal = fetchMock.mock.calls[0][1]?.signal;
    view.unmount();
    expect(signal?.aborted).toBe(true);
    expect(progress.recordQuiz).not.toHaveBeenCalled();
  });

  it('explains empty guest practice without offering an unusable action', () => {
    auth.isGuest = true;
    quiz([]);
    expect(screen.getByText(/enough lesson text/)).toBeTruthy();
    expect(screen.queryByText('Start practice quiz')).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
