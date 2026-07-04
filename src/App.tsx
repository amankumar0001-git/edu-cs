import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence } from 'motion/react';
import { Layers, BarChart3, Compass, Download, Loader2, WifiOff, RefreshCw, Check } from 'lucide-react';
import {
  fetchProgress,
  saveProgress,
  resetProgress,
  type QuizScorePayload,
  type UserProgressPayload,
} from './api';
import { useAuth } from './context/AuthContext';
import { AccountMenu } from './components/AccountMenu';
import { CurriculumExplorer } from './curriculum/CurriculumExplorer';
import { Dashboard } from './curriculum/Dashboard';
import { SubjectDrawer } from './curriculum/SubjectDrawer';
import { fetchTracks } from './curriculum/api';
import type { SubjectSummary, Track } from './curriculum/types';
import { missingPrereqs, prereqsMet, topicKey } from './curriculum/progress';

const STORAGE_PREFIX = 'cs-roadmap-v3';

/** localStorage-backed state, namespaced per user so accounts never leak into each other. */
function usePersistentState<T>(scope: string, key: string, initial: T) {
  const storageKey = `${STORAGE_PREFIX}:${scope}:${key}`;
  const [value, setValue] = useState<T>(() => {
    if (typeof window === 'undefined') return initial;
    try {
      const raw = window.localStorage.getItem(storageKey);
      return raw ? (JSON.parse(raw) as T) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  }, [storageKey, value]);
  return [value, setValue] as const;
}

type LearnerProfile = UserProgressPayload['profile'];
const DEFAULT_PROFILE: LearnerProfile = { goal: 'placements', weeklyHours: 12, level: 'steady' };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type View = 'dashboard' | 'curriculum';
type SyncState = 'connected' | 'saving' | 'offline';

const NAV: { id: View; label: string; detail: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" />, detail: 'Progress & next steps' },
  { id: 'curriculum', label: 'Curriculum', icon: <Compass className="w-4 h-4" />, detail: 'Tracks, subjects & topics' },
];

export default function App() {
  const { user } = useAuth();
  const scope = `u${user?.id ?? 'anon'}`;

  const [view, setView] = useState<View>('dashboard');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sync, setSync] = useState<SyncState>('offline');

  // curriculum (loaded once)
  const [tracks, setTracks] = useState<Track[]>([]);
  const [tracksLoading, setTracksLoading] = useState(true);
  const [tracksError, setTracksError] = useState(false);
  const [openSlug, setOpenSlug] = useState<string | null>(null);

  // progress (per-user localStorage mirror + cloud)
  const [profile] = usePersistentState<LearnerProfile>(scope, 'profile', DEFAULT_PROFILE);
  const [completedItemIds, setCompletedItemIds] = usePersistentState<string[]>(scope, 'completed', []);
  const [weakTopicIds, setWeakTopicIds] = usePersistentState<string[]>(scope, 'weak', []);
  const [notes, setNotes] = usePersistentState<Record<string, string>>(scope, 'notes', {});
  const [quizScores, setQuizScores] = usePersistentState<Record<string, QuizScorePayload>>(scope, 'quiz', {});
  const [lastSubjectId, setLastSubjectId] = usePersistentState<string | null>(scope, 'last-subject', null);

  const hydratedRef = useRef(false);

  const completed = useMemo(() => new Set(completedItemIds), [completedItemIds]);
  const bySlug = useMemo(() => {
    const m = new Map<string, SubjectSummary>();
    tracks.forEach((t) => t.subjects.forEach((s) => m.set(s.slug, s)));
    return m;
  }, [tracks]);

  const toggleTopic = useCallback(
    (id: number) => {
      const key = topicKey(id);
      setCompletedItemIds((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    },
    [setCompletedItemIds],
  );

  const setTopicsDone = useCallback(
    (ids: number[], done: boolean) => {
      const keys = ids.map(topicKey);
      setCompletedItemIds((prev) => {
        const set = new Set(prev);
        keys.forEach((k) => (done ? set.add(k) : set.delete(k)));
        return [...set];
      });
    },
    [setCompletedItemIds],
  );

  const openSubject = useCallback(
    (slug: string) => {
      setOpenSlug(slug);
      setLastSubjectId(slug);
    },
    [setLastSubjectId],
  );

  const setNote = useCallback(
    (slug: string, text: string) => {
      setNotes((prev) => {
        const next = { ...prev };
        if (text.trim()) next[slug] = text;
        else delete next[slug];
        return next;
      });
    },
    [setNotes],
  );

  // Load curriculum once.
  useEffect(() => {
    let active = true;
    fetchTracks()
      .then((t) => active && setTracks(t))
      .catch(() => active && setTracksError(true))
      .finally(() => active && setTracksLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // Hydrate cloud progress on mount, with retries. Never permanently disables saving.
  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      try {
        const p = await fetchProgress();
        if (cancelled) return true;
        setCompletedItemIds(p.completedItemIds ?? []);
        setWeakTopicIds(p.weakTopicIds ?? []);
        setNotes(p.notes ?? {});
        setQuizScores(p.quizScores ?? {});
        setLastSubjectId(p.lastSubjectId ?? null);
        setSync('connected');
        return true;
      } catch {
        return false;
      }
    };
    (async () => {
      for (let attempt = 0; attempt < 3 && !cancelled; attempt += 1) {
        if (await hydrate()) break;
        if (attempt === 2) setSync('offline');
        await new Promise((r) => window.setTimeout(r, 700 * (attempt + 1)));
      }
      if (!cancelled) hydratedRef.current = true;
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveNow = useCallback(async (): Promise<boolean> => {
    try {
      await saveProgress({ profile, completedItemIds, weakTopicIds, notes, quizScores, lastSubjectId });
      setSync('connected');
      return true;
    } catch {
      setSync('offline');
      return false;
    }
  }, [profile, completedItemIds, weakTopicIds, notes, quizScores, lastSubjectId]);

  // Debounced save on change (only after the first hydrate attempt).
  useEffect(() => {
    if (!hydratedRef.current) return undefined;
    setSync((s) => (s === 'connected' ? 'saving' : s));
    const timer = window.setTimeout(() => {
      saveNow();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [saveNow]);

  // Recover sync when the network returns.
  useEffect(() => {
    const onOnline = () => {
      if (hydratedRef.current) saveNow();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [saveNow]);

  // PWA install prompt.
  useEffect(() => {
    const handler = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handler);
    return () => window.removeEventListener('beforeinstallprompt', handler);
  }, []);

  const handleInstall = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  };

  const handleReset = useCallback(async () => {
    setCompletedItemIds([]);
    setWeakTopicIds([]);
    setNotes({});
    setQuizScores({});
    setLastSubjectId(null);
    try {
      await resetProgress();
      setSync('connected');
    } catch {
      setSync('offline');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openSubjectSummary = openSlug ? bySlug.get(openSlug) : undefined;
  const drawerLocked = openSubjectSummary ? !prereqsMet(openSubjectSummary, bySlug, completed) : false;
  const drawerMissing = openSubjectSummary ? missingPrereqs(openSubjectSummary, bySlug, completed) : [];

  const syncLabel =
    sync === 'connected' ? 'Synced' : sync === 'saving' ? 'Saving…' : 'Not syncing';

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="sticky top-0 z-40 flex items-center justify-between gap-3 border-b border-gray-200 bg-white/90 px-4 py-3 backdrop-blur-md md:px-12 md:py-4">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white md:h-10 md:w-10">
            <Layers className="h-5 w-5 md:h-6 md:w-6" />
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-base font-bold tracking-tight md:text-xl">CS Mastery Roadmap</h1>
            <p className="hidden font-mono text-xs text-gray-500 sm:block">
              FOUNDATIONS → CORE CS → AI/ML → ROBOTICS
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {sync === 'offline' ? (
            <button
              type="button"
              onClick={() => saveNow()}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-bold text-amber-800"
              title="Progress isn't syncing to the cloud. Tap to retry."
            >
              <RefreshCw className="h-3 w-3" /> <span className="hidden sm:inline">Retry sync</span>
            </button>
          ) : (
            <span
              className="inline-flex items-center gap-1.5 rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800"
              aria-live="polite"
            >
              {sync === 'saving' ? <RefreshCw className="h-3 w-3 animate-spin" /> : <Check className="h-3 w-3" />}
              <span className="hidden sm:inline">{syncLabel}</span>
            </span>
          )}
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              aria-label="Install app"
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#1A1A1A] px-3 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-blue-600"
            >
              <Download className="h-4 w-4" />
              <span className="hidden sm:inline">Install</span>
            </button>
          )}
          <AccountMenu onResetProgress={handleReset} />
        </div>
      </header>

      <nav className="border-b border-gray-200 bg-[#F8F9FA]/95 backdrop-blur">
        <div className="mx-auto max-w-7xl px-4 py-3 md:px-12">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                aria-current={view === item.id ? 'page' : undefined}
                className={`min-w-fit rounded-2xl border px-4 py-2.5 text-left transition-all ${
                  view === item.id
                    ? 'border-[#1A1A1A] bg-[#1A1A1A] text-white shadow-lg'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-blue-300 hover:text-blue-700'
                }`}
              >
                <div className="flex items-center gap-2">
                  {item.icon}
                  <span className="text-sm font-black">{item.label}</span>
                </div>
                <p
                  className={`mt-0.5 text-[10px] font-bold uppercase ${
                    view === item.id ? 'text-white/60' : 'text-gray-500'
                  }`}
                >
                  {item.detail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-4 py-6 md:px-12 md:py-8">
        {tracksLoading ? (
          <div className="flex items-center justify-center py-24" role="status">
            <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            <span className="sr-only">Loading curriculum…</span>
          </div>
        ) : tracksError || tracks.length === 0 ? (
          <div className="rounded-2xl border border-gray-200 bg-white p-10 text-center">
            <p className="text-gray-600">Couldn't load your roadmap.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-2 text-sm font-bold text-white hover:bg-blue-600"
            >
              <RefreshCw className="h-4 w-4" /> Retry
            </button>
          </div>
        ) : view === 'dashboard' ? (
          <Dashboard
            tracks={tracks}
            completed={completed}
            lastSubjectId={lastSubjectId}
            onOpenSubject={openSubject}
            onGoToCurriculum={() => setView('curriculum')}
          />
        ) : (
          <CurriculumExplorer tracks={tracks} bySlug={bySlug} completed={completed} onOpenSubject={openSubject} />
        )}
      </main>

      <AnimatePresence>
        {openSlug && (
          <SubjectDrawer
            slug={openSlug}
            completed={completed}
            locked={drawerLocked}
            missing={drawerMissing}
            note={notes[openSlug] ?? ''}
            onSetNote={(text) => setNote(openSlug, text)}
            onToggleTopic={toggleTopic}
            onSetAllTopics={setTopicsDone}
            onClose={() => setOpenSlug(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
