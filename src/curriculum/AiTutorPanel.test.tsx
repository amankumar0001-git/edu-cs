import React from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { tokenStore } from '../api';
import { AiTutorPanel } from './AiTutorPanel';

const auth = { isGuest: false, user: { id: 17 } };
vi.mock('../context/AuthContext', () => ({ useAuth: () => auth }));

const lesson = {
  context: 'Data structures',
  subjectSlug: 'dsa',
  topicId: 88,
  topicTitle: 'Queues',
  notes: 'A **queue** serves the oldest entry first.',
};
const fetchMock = vi.fn<typeof fetch>();
const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }));
const textarea = () => screen.getByRole<HTMLTextAreaElement>('textbox', { name: 'Ask the AI tutor' });

beforeEach(() => {
  auth.isGuest = false;
  auth.user = { id: 17 };
  tokenStore.set('test-session');
  vi.stubGlobal('fetch', fetchMock.mockReset());
});
afterEach(() => {
  cleanup();
  tokenStore.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('AiTutorPanel', () => {
  it('teaches a guest with a hint and a worked solution without a provider call', () => {
    auth.isGuest = true;
    const view = render(<AiTutorPanel context="Programming" subjectSlug="intro-programming"
      topicId={1} topicTitle="The Unix Shell and Command Composition" />);
    expect(screen.queryByRole('textbox')).toBeNull();
    expect(screen.getByText(/what does sort/)).toBeTruthy();
    expect(screen.queryByText(/It prints apple/)).toBeNull();
    click('Show a hint');
    expect(screen.getByText(/Which two are now neighbours/)).toBeTruthy();
    click('Check with the lesson');
    expect(screen.getByText(/It prints apple/)).toBeTruthy();
    view.rerender(<AiTutorPanel {...lesson} />);
    expect(screen.getByText(/_____ serves/)).toBeTruthy();
    expect(screen.queryByText(lesson.notes.replaceAll('**', ''))).toBeNull();
    click('Check with the lesson');
    expect(screen.getByText('queue')).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('waits for consent, sends only the question and lesson identifiers, and safely clears the exchange', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ response: '**FIFO** <img src=x> [unsafe](javascript:test)' }));
    const view = render(<AiTutorPanel {...lesson} />);
    expect(screen.getByText(/short part of the public lesson with Groq/)).toBeTruthy();
    expect(screen.getByText(/Please avoid sharing passwords, phone numbers or private personal information with the AI tutor/)).toBeTruthy();
    click('Worked example');
    expect(document.activeElement).toBe(textarea());
    expect(fetchMock).not.toHaveBeenCalled();
    click('Send to AI');
    expect(await screen.findByText('FIFO')).toBeTruthy();
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toMatch(/\/ai\/generate$/);
    expect(JSON.parse(String(init?.body))).toEqual({ prompt: textarea().value, subjectSlug: 'dsa', topicId: 88 });
    expect(view.container.querySelector('img, a')).toBeNull();
    click('Clear chat');
    expect(textarea().value).toBe('');
    expect(screen.queryByText('FIFO')).toBeNull();
  });

  it('keeps private details and offline questions on the device', () => {
    render(<AiTutorPanel {...lesson} />);
    for (const value of ['test@example.invalid', '1234567890', 'password = placeholder']) {
      fireEvent.change(textarea(), { target: { value } });
      click('Send to AI');
      expect(screen.getByRole('alert').textContent).toMatch(/remove contact details/);
    }
    vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    click('Explain simply');
    click('Send to AI');
    expect(screen.getByRole('alert').textContent).toMatch(/offline/);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('preserves a question after throttling and retries only on request', async () => {
    fetchMock.mockResolvedValueOnce(Response.json({ detail: 'upstream diagnostic' }, { status: 429 }))
      .mockResolvedValueOnce(Response.json({ response: 'Think of a waiting line.' }));
    render(<AiTutorPanel {...lesson} />);
    click('Give me a hint');
    const draft = textarea().value;
    click('Send to AI');
    expect((await screen.findByRole('alert')).textContent).toMatch(/usage limit/);
    expect(screen.queryByText(/upstream diagnostic/)).toBeNull();
    expect(textarea().value).toBe(draft);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    click('Try again');
    expect(await screen.findByText('Think of a waiting line.')).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it.each(['clear', 'cancel', 'switch account', 'switch topic'])('aborts and ignores late results after %s', async reason => {
    let resolve!: (response: Response) => void;
    fetchMock.mockImplementationOnce(() => new Promise(accept => { resolve = accept; }));
    const view = render(<AiTutorPanel {...lesson} />);
    click('Explain simply');
    click('Send to AI');
    const signal = fetchMock.mock.calls[0][1]?.signal;
    expect(signal?.aborted).toBe(false);
    if (reason === 'clear') click('Clear chat');
    if (reason === 'cancel') click('Cancel');
    if (reason === 'switch account') {
      auth.user = { id: 18 };
      view.rerender(<AiTutorPanel {...lesson} />);
    }
    if (reason === 'switch topic') view.rerender(<AiTutorPanel {...lesson} topicId={89} />);
    expect(signal?.aborted).toBe(true);
    await act(async () => resolve(Response.json({ response: 'Old answer' })));
    expect(screen.queryByText('Old answer')).toBeNull();
    if (reason === 'cancel') expect(textarea().value.length).toBeGreaterThan(0);
    else expect(textarea().value).toBe('');
  });
});
