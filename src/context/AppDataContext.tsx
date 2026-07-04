import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  fetchProgress,
  saveProgress,
  resetProgress,
  type QuizScorePayload,
  type UserProgressPayload,
} from '../api';
import { useAuth } from './AuthContext';
import { fetchTracks } from '../curriculum/api';
import type { SubjectSummary, Track } from '../curriculum/types';
import { topicKey } from '../curriculum/progress';
import { usePersistentState } from '../hooks/usePersistentState';

type LearnerProfile = UserProgressPayload['profile'];
const DEFAULT_PROFILE: LearnerProfile = { goal: 'placements', weeklyHours: 12, level: 'steady' };

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type SyncState = 'connected' | 'saving' | 'offline';

type AppDataValue = {
  tracks: Track[];
  tracksLoading: boolean;
  tracksError: boolean;
  bySlug: Map<string, SubjectSummary>;
  completed: Set<string>;
  notes: Record<string, string>;
  lastSubjectId: string | null;
  sync: SyncState;
  syncLabel: string;
  installPrompt: BeforeInstallPromptEvent | null;
  toggleTopic: (id: number) => void;
  setTopicsDone: (ids: number[], done: boolean) => void;
  setNote: (slug: string, text: string) => void;
  openSubject: (slug: string) => void;
  saveNow: () => Promise<boolean>;
  handleInstall: () => Promise<void>;
  handleReset: () => Promise<void>;
};

const AppDataContext = createContext<AppDataValue | null>(null);

/**
 * Owns all learner progress, cloud-sync, curriculum load and PWA-install state.
 * Mounted once as the `/app` route's parent element (inside ProtectedRoute, outside
 * the Outlet) so it does not remount as the user moves between Dashboard and
 * Curriculum — preserving the hydrate gate and debounced-save timers.
 */
export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const scope = `u${user?.id ?? 'anon'}`;

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sync, setSync] = useState<SyncState>('offline');

  // curriculum (loaded once)
  const [tracks, setTracks] = useState<Track[]>([]);
  const [tracksLoading, setTracksLoading] = useState(true);
  const [tracksError, setTracksError] = useState(false);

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
      setLastSubjectId(slug);
      navigate(`/app/curriculum/${slug}`);
    },
    [setLastSubjectId, navigate],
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

  const handleInstall = useCallback(async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    setInstallPrompt(null);
  }, [installPrompt]);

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

  const syncLabel = sync === 'connected' ? 'Synced' : sync === 'saving' ? 'Saving…' : 'Not syncing';

  const value = useMemo<AppDataValue>(
    () => ({
      tracks,
      tracksLoading,
      tracksError,
      bySlug,
      completed,
      notes,
      lastSubjectId,
      sync,
      syncLabel,
      installPrompt,
      toggleTopic,
      setTopicsDone,
      setNote,
      openSubject,
      saveNow,
      handleInstall,
      handleReset,
    }),
    [
      tracks,
      tracksLoading,
      tracksError,
      bySlug,
      completed,
      notes,
      lastSubjectId,
      sync,
      syncLabel,
      installPrompt,
      toggleTopic,
      setTopicsDone,
      setNote,
      openSubject,
      saveNow,
      handleInstall,
      handleReset,
    ],
  );

  return <AppDataContext.Provider value={value}>{children}</AppDataContext.Provider>;
};

export const useAppData = (): AppDataValue => {
  const ctx = useContext(AppDataContext);
  if (!ctx) throw new Error('useAppData must be used within an AppDataProvider');
  return ctx;
};
