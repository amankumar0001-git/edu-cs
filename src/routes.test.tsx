import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { tokenStore, type AuthUser, type UserProgressPayload } from './api';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import type { SubjectDetail, Track } from './curriculum/types';
import { AppRoutes } from './routes';

const intro: SubjectDetail = {
  id: 1, slug: 'structures', code: 'CS101', title: 'Data Structures',
  difficulty: 2, estHours: 10, position: 1, contentVersion: 3, description: 'An introduction to collections.',
  trackId: 1, trackSlug: 'cs', concepts: ['Sequences'], outcomes: ['Pick a collection'],
  textbooks: ['Algorithms'], prerequisites: [], prerequisitesNote: [], topicIds: [10, 11], topicCount: 2,
  practiceFocus: ['Trace each operation'], pitfalls: ['Off-by-one errors'],
  projectIdeas: ['Build a queue simulator'], aiWorldConnection: ['Search frontiers'],
  resources: [{ id: 1, name: 'Reference book', type: 'book', url: 'https://example.org/book' }],
  chapters: [{
    id: 1, title: 'Linear collections', summary: 'Ordering elements',
    topics: [
      { id: 10, title: 'Queues', importance: 'high', notes: 'First in, first out.',
        subtopics: [{ id: 101, title: 'Enqueue', notes: 'Insert at the back.' }],
        resources: [{ id: 2, name: 'Queue exercise', type: 'practice' }] },
      { id: 11, title: 'Stacks', importance: 'medium', subtopics: [], resources: [] },
    ],
  }],
};
const advanced: SubjectDetail = {
  ...intro, id: 2, slug: 'graphs', title: 'Graph Theory', code: 'CS201', position: 2,
  prerequisites: [intro.slug], topicIds: [20], topicCount: 1, projectIdeas: [],
  chapters: [{ id: 2, title: 'Traversal', topics: [
    { id: 20, title: 'Graph search', importance: 'low', subtopics: [], resources: [] },
  ] }],
};
const track: Track = {
  id: 1, kind: 'core', title: 'Core computing', slug: 'cs', position: 1,
  description: 'Essential computer science', subjects: [intro, advanced],
};
const graph = {
  nodes: track.subjects.map(({ slug, title }) => ({ slug, title, trackSlug: track.slug, kind: track.kind })),
  edges: [{ fromSlug: intro.slug, toSlug: advanced.slug }],
};
const student: AuthUser = {
  id: 42, full_name: 'Ada Student', email: 'ada@example.test', is_active: true,
  is_guest: false, is_verified: true, is_superuser: false, avatar_url: null,
};
const emptyProgress: UserProgressPayload = {
  profile: { goal: 'placements', level: 'steady', weeklyHours: 8, mode: 'steady' },
  completedItemIds: [], weakTopicIds: [], notes: {}, quizScores: {}, projects: {},
  lastSubjectId: null, activityLog: {}, version: 7,
};

type Scenario = {
  signedOut?: boolean;
  user?: Partial<AuthUser>;
  progress?: Partial<UserProgressPayload>;
  respond?: (path: string, init: RequestInit) => Response | undefined;
};

// Exercise the real router, contexts and HTTP client. Stub only the network.
function visit(path: string, scenario: Scenario = {}) {
  const progress = { ...emptyProgress, ...scenario.progress };
  const user = { ...student, ...scenario.user };
  const requests = vi.fn(async (url: string, init: RequestInit = {}) => {
    const route = url.replace('/api/v1', '').split('?')[0];
    const response = scenario.respond?.(route, init);
    if (response) return response;
    switch (route) {
      case '/auth/register':
      case '/auth/guest':
      case '/auth/login':
        return Response.json({ access_token: 'fixture-access', refresh_token: 'fixture-refresh' });
      case '/auth/me': return Response.json(user);
      case '/auth/logout': return new Response(null, { status: 204 });
      case '/auth/password-reset/request':
      case '/auth/verify-email/send': return Response.json({ detail: 'Accepted' }, { status: 202 });
      case '/progress/reset': return Response.json(emptyProgress);
      case '/progress/me':
        if (init.method === 'POST') Object.assign(progress, JSON.parse(String(init.body)), { version: 8 });
        return Response.json(progress);
      case '/curriculum/tracks': return Response.json([track]);
      case '/curriculum/graph': return Response.json(graph);
      case '/curriculum/subjects/structures': return Response.json(intro);
      case '/curriculum/subjects/graphs': return Response.json(advanced);
      case '/search': return Response.json({ results: [] });
      default: throw new Error(`Unexpected request to ${route}`);
    }
  });
  vi.stubGlobal('fetch', requests);
  vi.stubGlobal('matchMedia', (media: string) => ({
    matches: media.includes('reduced-motion'), media,
    addEventListener: vi.fn(), removeEventListener: vi.fn(), addListener: vi.fn(), removeListener: vi.fn(),
  }));
  if (!scenario.signedOut) tokenStore.set('fixture-access');
  render(
    <MemoryRouter initialEntries={[path]}>
      <ThemeProvider>
        <AuthProvider>
          <AppRoutes />
        </AuthProvider>
      </ThemeProvider>
    </MemoryRouter>,
  );
  return requests;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  tokenStore.clear();
  sessionStorage.clear();
  localStorage.clear();
  window.history.replaceState(null, '', '/');
});

const change = (field: HTMLElement, value: string) => fireEvent.change(field, { target: { value } });
// These flows cross lazy-loaded routes, including cold transforms on CI.
const routeWait = { timeout: 30000 };
const heading = (name: string) => screen.findByRole('heading', { name }, routeWait);
const click = (text: string | RegExp) => fireEvent.click(screen.getByText(text));

describe('student access', { timeout: 60000 }, () => {
  it('requires sign-in before loading private data and returns to sign-in on logout', async () => {
    const requests = visit('/app/plan', { signedOut: true });
    await heading('Sign in to your roadmap');
    expect(requests).not.toHaveBeenCalled();
    change(screen.getByLabelText('Email'), student.email!);
    change(screen.getByPlaceholderText('••••••••'), 'example-password');
    click('Sign in');
    await heading('Welcome to Lattice.');
    const menu = screen.getByLabelText('Account menu: Ada Student');
    fireEvent.click(menu);
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.activeElement).toBe(menu);
    fireEvent.click(menu);
    click('Log out');
    await heading('Sign in to your roadmap');
    expect(tokenStore.hasSession()).toBe(false);
  });

  it('rejects short passwords locally, creates a student and offers email verification', async () => {
    const requests = visit('/signup', { signedOut: true, user: { is_verified: false } });
    await heading('Create your account');
    change(screen.getByPlaceholderText('Ada Lovelace'), 'Ada Student');
    change(screen.getByLabelText('Email'), student.email!);
    const password = screen.getByPlaceholderText('At least 8 characters');
    change(password, 'short');
    click('Create account');
    expect(screen.getByText(/password must be at least/i)).toBeTruthy();
    expect(requests).not.toHaveBeenCalled();
    change(password, 'example-password');
    click('Create account');
    fireEvent.click(await screen.findByText('Resend', {}, routeWait));
    await screen.findByText('Sent', {}, routeWait);
    await waitFor(() => expect(requests).toHaveBeenCalledWith('/api/v1/auth/verify-email/send', expect.anything()));
    fireEvent.click(screen.getByLabelText('Dismiss'));
    expect(screen.queryByText(/Verify your email to secure/)).toBeNull();
  });

  it('supports a guest entering the app and opening account creation', async () => {
    visit('/login', { signedOut: true, user: { is_guest: true, email: null, full_name: null } });
    await heading('Sign in to your roadmap');
    click('Continue as guest');
    await heading('Welcome to Lattice.');
    fireEvent.click(screen.getByLabelText('Account menu: Guest'));
    click('Create an account');
    expect(screen.getByLabelText('Name (optional)')).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Close'));
  });

  it('keeps recovery confirmation generic and allows a retry after rate limiting', async () => {
    let attempts = 0;
    visit('/forgot-password', {
      signedOut: true,
      respond: (route) => {
        if (route === '/auth/password-reset/request' && ++attempts === 1) return new Response(null, { status: 429 });
      },
    });
    await heading('Reset your password');
    change(screen.getByLabelText('Email'), 'missing@example.test');
    click('Send reset code');
    await screen.findByText(/Too many attempts/, {}, routeWait);
    click('Send reset code');
    await screen.findByText(/If an account exists/, {}, routeWait);
    expect(attempts).toBe(2);
  });

  it('protects admin content from ordinary students', async () => {
    const requests = visit('/app/admin');
    await heading('Welcome to Lattice.');
    expect(requests.mock.calls.some(([url]) => url.includes('/admin/'))).toBe(false);
  });
});

describe('curriculum and study state', { timeout: 60000 }, () => {
  it('filters by concept and keeps the filter after closing a subject', async () => {
    visit('/app/curriculum');
    const filter = await screen.findByPlaceholderText(/Search subjects & concepts/, {}, routeWait);
    fireEvent.click(screen.getByRole('button', { name: 'Core computing' }));
    change(filter, 'no match');
    expect(screen.getByText(/No subjects match/)).toBeTruthy();
    change(filter, 'sequences');
    click('Graph Theory');
    await screen.findByText('Smoother with a little groundwork', {}, routeWait);
    fireEvent.click(screen.getByLabelText('Close'));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByDisplayValue('sequences')).toBe(filter);
  });

  it('opens a subject from the graph, records topic changes and saves the current version', async () => {
    const requests = visit('/app/curriculum');
    fireEvent.click(await screen.findByText('Graph', {}, routeWait));
    expect(screen.getByRole('img', { name: /prerequisite dependency graph/ })).toBeTruthy();
    fireEvent.click(screen.getByLabelText('Zoom in'));
    fireEvent.click(screen.getByLabelText('Zoom out'));
    fireEvent.click(screen.getByLabelText('Fit to view'));
    fireEvent.click(screen.getByTitle('Data Structures'));
    await heading('Chapters and topics');
    click('Mark all topics complete');
    click(/Completed .*mark unfinished/);
    fireEvent.click(screen.getAllByLabelText(/Topic status:/)[0]);
    fireEvent.click(screen.getAllByLabelText('Flag as weak area')[0]);
    const note = screen.getByPlaceholderText(/Jot down what to remember/);
    change(note, 'Try a ring buffer');
    fireEvent.blur(note);
    click('Building');
    await waitFor(() => {
      const saves = requests.mock.calls.filter(([url, init]) => url.startsWith('/api/v1/progress/me?') && init?.method === 'POST');
      expect(saves.length).toBeGreaterThan(0);
      expect(saves[0][0]).toContain('expected_version=7');
      const [, init] = saves.at(-1)!;
      expect(JSON.parse(String(init?.body))).toMatchObject({
        notes: { structures: 'Try a ring buffer' },
        weakTopicIds: ['topic:10'],
      });
    }, routeWait);
  });

  it('retries a failed quiz, scores answers and adds a missed subject to revision', async () => {
    let attempts = 0;
    visit('/app/curriculum/structures', {
      respond: route => {
        if (route !== '/ai/quiz') return;
        if (++attempts === 1) return Response.json({ detail: 'Quiz unavailable' }, { status: 503 });
        const options = ['Queue', 'Stack', 'Set', 'Map'];
        return Response.json({ questions: [
          { question: 'Which is FIFO?', options, correctIndex: 0, explanation: 'Oldest goes first.' },
          { question: 'Which is LIFO?', options, correctIndex: 1, explanation: 'Newest goes first.' },
        ] });
      },
    });
    fireEvent.click(await screen.findByText('Quiz me', {}, routeWait));
    fireEvent.click(await screen.findByRole('button', { name: 'Generate AI quiz' }, routeWait));
    await screen.findByText('Quiz unavailable', {}, routeWait);
    click('Try again');
    await heading('Which is FIFO?');
    expect(attempts).toBe(2);
    click('Queue');
    expect(screen.getByText(/Oldest goes first/)).toBeTruthy();
    click('Next question');
    await heading('Which is LIFO?');
    click('Set');
    expect(screen.getByText(/Newest goes first/)).toBeTruthy();
    click('See results');
    expect(screen.getByText('1 of 2 correct')).toBeTruthy();
    click('Add this subject to revision');
    await screen.findByText('Reveal notes', {}, routeWait);
  });

  it('explains a missing subject without losing the rest of the curriculum', async () => {
    visit('/app/curriculum/missing', {
      respond: route => route.endsWith('/missing') ? new Response(null, { status: 404 }) : undefined,
    });
    await screen.findByText(/Couldn't load this subject/, {}, routeWait);
    click('Close');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(screen.getByText('Graph Theory')).toBeTruthy();
  });

  it('navigates by keyboard and searches the command palette', async () => {
    visit('/app/dashboard', { progress: { lastSubjectId: intro.slug, completedItemIds: ['topic:10'] } });
    await screen.findByText(/Continue where you left off/, {}, routeWait);
    fireEvent.keyDown(window, { key: 'k', ctrlKey: true });
    const search = await screen.findByLabelText('Command palette search', {}, routeWait);
    change(search, 'zzz absent');
    expect(screen.queryByText('Go to Insights')).toBeNull();
    change(search, 'Go to');
    fireEvent.keyDown(search, { key: 'ArrowDown' });
    fireEvent.keyDown(search, { key: 'ArrowUp' });
    change(search, 'Go to Study Planner');
    expect(screen.getByText('Go to Study Planner')).toBeTruthy();
    fireEvent.keyDown(search, { key: 'Enter' });
    await heading('Study planner');
    fireEvent.keyDown(document, { key: 'g' });
    fireEvent.keyDown(document, { key: 'i' });
    await heading('Insights');
    expect(screen.getByText('Progress by track')).toBeTruthy();
  });

  it('hydrates a due topic, reveals its notes, and completes a review', async () => {
    visit('/app/revise', { progress: { weakTopicIds: ['topic:10'] } });
    await heading('Queues');
    click('Reveal notes');
    await screen.findByText('First in, first out.');
    click('Good');
    await screen.findByText('Session complete');
    expect(screen.getByText(/You reviewed 1 topic\./)).toBeTruthy();
    click('Back to dashboard');
    await screen.findByText(/Recommended next|Continue where you left off/, {}, routeWait);
  });

  it('moves a tracked project from idea to shipped', async () => {
    visit('/app/projects', { progress: { projects: {
      'structures:0': { status: 'idea', title: 'Build a queue simulator' },
    } } });
    await heading('Projects');
    expect(screen.getByText(/Ideas · 1/)).toBeTruthy();
    click('Shipped');
    expect(screen.getByText(/Shipped · 1/)).toBeTruthy();
    expect(screen.queryByText(/Ideas · 1/)).toBeNull();
  });
});
