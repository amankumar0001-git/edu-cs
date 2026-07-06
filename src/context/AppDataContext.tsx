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
  type ProjectPayload,
  type QuizScorePayload,
  type SRMetaPayload,
  type TopicStatus,
  type UserProgressPayload,
} from '../api';
import { useAuth } from './AuthContext';
import { fetchGraph, fetchTracks } from '../curriculum/api';
import type { CurriculumGraph, SubjectSummary, Track } from '../curriculum/types';
import { topicKey } from '../curriculum/progress';
import { STORAGE_PREFIX, usePersistentState } from '../hooks/usePersistentState';
import { promptInstall, subscribeToInstallPrompt, type BeforeInstallPromptEvent } from '../pwa/installPrompt';

type LearnerProfile = UserProgressPayload['profile'];
const DEFAULT_PROFILE: LearnerProfile = {
  goal: 'placements',
  weeklyHours: 12,
  level: 'steady',
  mode: 'steady',
  examDate: null,
};

type SyncState = 'connected' | 'saving' | 'offline';
type ProjectStatus = ProjectPayload['status'];

// A topic counts as "done" (for progress %, gating) once revised or mastered.
const DONE_STATUSES = new Set<TopicStatus>(['revised', 'mastered']);
// Lifecycle order for the cycle control (undefined = not-started).
const STATUS_CYCLE: (TopicStatus | undefined)[] = [undefined, 'learning', 'revised', 'mastered'];

/** Merge two quiz-score maps, keeping the entry with the newer updatedAt per key. */
const mergeQuizScores = (
  cloud: Record<string, QuizScorePayload>,
  local: Record<string, QuizScorePayload>,
): Record<string, QuizScorePayload> => {
  const out: Record<string, QuizScorePayload> = { ...cloud };
  for (const [k, v] of Object.entries(local)) {
    const c = out[k];
    if (!c || (v.updatedAt ?? '') >= (c.updatedAt ?? '')) out[k] = v;
  }
  return out;
};

type AppDataValue = {
  tracks: Track[];
  tracksLoading: boolean;
  tracksError: boolean;
  graph: CurriculumGraph | null;
  bySlug: Map<string, SubjectSummary>;
  completed: Set<string>;
  weak: Set<string>;
  topicStatus: Record<string, TopicStatus>;
  weakTopicIds: string[];
  srMeta: Record<string, SRMetaPayload>;
  projects: Record<string, ProjectPayload>;
  notes: Record<string, string>;
  lastSubjectId: string | null;
  profile: LearnerProfile;
  sync: SyncState;
  syncLabel: string;
  installPrompt: BeforeInstallPromptEvent | null;
  toggleTopic: (id: number) => void;
  setTopicsDone: (ids: number[], done: boolean) => void;
  setTopicStatus: (id: number, status: TopicStatus | 'not-started') => void;
  cycleTopicStatus: (id: number) => void;
  toggleWeak: (id: number) => void;
  setNote: (slug: string, text: string) => void;
  updateProfile: (patch: Partial<LearnerProfile>) => void;
  setProjectStatus: (key: string, status: ProjectStatus) => void;
  setSrMeta: React.Dispatch<React.SetStateAction<Record<string, SRMetaPayload>>>;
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
  const [graph, setGraph] = useState<CurriculumGraph | null>(null);

  // progress (per-user localStorage mirror + cloud). topicStatus is the source of
  // truth for completion; the `completed` set / completedItemIds are derived.
  const [profile, setProfile] = usePersistentState<LearnerProfile>(scope, 'profile', DEFAULT_PROFILE);
  const [topicStatus, setTopicStatusMap] = usePersistentState<Record<string, TopicStatus>>(scope, 'topic-status', {});
  const [weakTopicIds, setWeakTopicIds] = usePersistentState<string[]>(scope, 'weak', []);
  const [notes, setNotes] = usePersistentState<Record<string, string>>(scope, 'notes', {});
  const [quizScores, setQuizScores] = usePersistentState<Record<string, QuizScorePayload>>(scope, 'quiz', {});
  const [srMeta, setSrMeta] = usePersistentState<Record<string, SRMetaPayload>>(scope, 'sr-meta', {});
  const [projects, setProjects] = usePersistentState<Record<string, ProjectPayload>>(scope, 'projects', {});
  const [lastSubjectId, setLastSubjectId] = usePersistentState<string | null>(scope, 'last-subject', null);

  // Cloud saving is enabled ONLY after a definitive read of the server's state
  // (a successful hydrate, including an empty-cloud result). A failed hydrate
  // leaves this false so we never overwrite good cloud data with empty local
  // state. touchedRef records whether the user edited anything before hydrate
  // resolved, so we can merge instead of clobbering their in-window edits.
  const [savingEnabled, setSavingEnabled] = useState(false);
  const savingEnabledRef = useRef(false);
  const touchedRef = useRef(false);
  const profileTouchedRef = useRef(false);
  const markTouched = useCallback(() => {
    touchedRef.current = true;
  }, []);

  const completedItemIds = useMemo(
    () => Object.entries(topicStatus).filter(([, s]) => DONE_STATUSES.has(s)).map(([k]) => k),
    [topicStatus],
  );
  const completed = useMemo(() => new Set(completedItemIds), [completedItemIds]);
  const weak = useMemo(() => new Set(weakTopicIds), [weakTopicIds]);
  const bySlug = useMemo(() => {
    const m = new Map<string, SubjectSummary>();
    tracks.forEach((t) => t.subjects.forEach((s) => m.set(s.slug, s)));
    return m;
  }, [tracks]);

  const toggleTopic = useCallback(
    (id: number) => {
      markTouched();
      const key = topicKey(id);
      setTopicStatusMap((prev) => {
        const next = { ...prev };
        if (DONE_STATUSES.has(prev[key])) delete next[key];
        else next[key] = 'mastered';
        return next;
      });
    },
    [setTopicStatusMap, markTouched],
  );

  const setTopicsDone = useCallback(
    (ids: number[], done: boolean) => {
      markTouched();
      const keys = ids.map(topicKey);
      setTopicStatusMap((prev) => {
        const next = { ...prev };
        keys.forEach((k) => (done ? (next[k] = 'mastered') : delete next[k]));
        return next;
      });
    },
    [setTopicStatusMap, markTouched],
  );

  const setTopicStatus = useCallback(
    (id: number, status: TopicStatus | 'not-started') => {
      markTouched();
      const key = topicKey(id);
      setTopicStatusMap((prev) => {
        const next = { ...prev };
        if (status === 'not-started') delete next[key];
        else next[key] = status;
        return next;
      });
    },
    [setTopicStatusMap, markTouched],
  );

  const cycleTopicStatus = useCallback(
    (id: number) => {
      markTouched();
      const key = topicKey(id);
      setTopicStatusMap((prev) => {
        const idx = STATUS_CYCLE.indexOf(prev[key]);
        const nextStatus = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
        const next = { ...prev };
        if (!nextStatus) delete next[key];
        else next[key] = nextStatus;
        return next;
      });
    },
    [setTopicStatusMap, markTouched],
  );

  const toggleWeak = useCallback(
    (id: number) => {
      markTouched();
      const key = topicKey(id);
      setWeakTopicIds((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
    },
    [setWeakTopicIds, markTouched],
  );

  const setProjectStatus = useCallback(
    (key: string, status: ProjectStatus) => {
      markTouched();
      setProjects((prev) => ({
        ...prev,
        [key]: { ...(prev[key] ?? {}), status, updatedAt: new Date().toISOString() },
      }));
    },
    [setProjects, markTouched],
  );

  const openSubject = useCallback(
    (slug: string) => {
      markTouched();
      setLastSubjectId(slug);
      navigate(`/app/curriculum/${slug}`);
    },
    [setLastSubjectId, navigate, markTouched],
  );

  const setNote = useCallback(
    (slug: string, text: string) => {
      markTouched();
      setNotes((prev) => {
        const next = { ...prev };
        if (text.trim()) next[slug] = text;
        else delete next[slug];
        return next;
      });
    },
    [setNotes, markTouched],
  );

  const updateProfile = useCallback(
    (patch: Partial<LearnerProfile>) => {
      profileTouchedRef.current = true;
      markTouched();
      setProfile((prev) => ({ ...prev, ...patch }));
    },
    [setProfile, markTouched],
  );

  // One-time local migration: a legacy `completed` array (pre-lifecycle) becomes
  // topicStatus 'mastered', so returning users keep their progress offline.
  const migratedRef = useRef(false);
  useEffect(() => {
    if (migratedRef.current) return;
    migratedRef.current = true;
    if (Object.keys(topicStatus).length > 0) return;
    try {
      const raw = window.localStorage.getItem(`${STORAGE_PREFIX}:${scope}:completed`);
      const legacy = raw ? (JSON.parse(raw) as string[]) : [];
      if (legacy.length) {
        setTopicStatusMap(Object.fromEntries(legacy.map((k) => [k, 'mastered' as TopicStatus])));
        // Mark touched so a later hydrate MERGES (rather than overwrites) — an
        // empty/absent cloud row must not wipe just-migrated local progress.
        markTouched();
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  // Load curriculum + prerequisite graph once.
  useEffect(() => {
    let active = true;
    fetchTracks()
      .then((t) => active && setTracks(t))
      .catch(() => active && setTracksError(true))
      .finally(() => active && setTracksLoading(false));
    fetchGraph()
      .then((g) => active && setGraph(g))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  // A single hydrate attempt: reads server state and, on success, applies it and
  // enables saving. Merges (rather than overwrites) when the user edited something
  // before this resolved, so no in-window edit is lost.
  const hydrateOnce = useCallback(async (): Promise<boolean> => {
    try {
      const p = await fetchProgress();
      // Migrate a legacy cloud snapshot (completedItemIds, no topicStatus).
      const cloudStatus =
        p.topicStatus && Object.keys(p.topicStatus).length
          ? p.topicStatus
          : Object.fromEntries((p.completedItemIds ?? []).map((k) => [k, 'mastered' as TopicStatus]));
      if (touchedRef.current) {
        setTopicStatusMap((local) => ({ ...cloudStatus, ...local }));
        setWeakTopicIds((local) => Array.from(new Set([...(p.weakTopicIds ?? []), ...local])));
        setNotes((local) => ({ ...(p.notes ?? {}), ...local }));
        setQuizScores((local) => mergeQuizScores(p.quizScores ?? {}, local));
        setSrMeta((local) => ({ ...(p.srMeta ?? {}), ...local }));
        setProjects((local) => ({ ...(p.projects ?? {}), ...local }));
        setLastSubjectId((local) => local ?? p.lastSubjectId ?? null);
      } else {
        // Untouched: apply cloud verbatim so deletions on other devices propagate.
        setTopicStatusMap(cloudStatus);
        setWeakTopicIds(p.weakTopicIds ?? []);
        setNotes(p.notes ?? {});
        setQuizScores(p.quizScores ?? {});
        setSrMeta(p.srMeta ?? {});
        setProjects(p.projects ?? {});
        setLastSubjectId(p.lastSubjectId ?? null);
      }
      // Profile has its own touch flag (edited only via updateProfile).
      if (!profileTouchedRef.current) setProfile({ ...DEFAULT_PROFILE, ...(p.profile ?? {}) });
      setSavingEnabled(true);
      savingEnabledRef.current = true;
      setSync('connected');
      return true;
    } catch {
      return false;
    }
  }, [setTopicStatusMap, setWeakTopicIds, setNotes, setQuizScores, setSrMeta, setProjects, setLastSubjectId, setProfile]);

  // Hydrate on mount with retries. Only enables saving after a DEFINITIVE read
  // (success — including empty-cloud); a failed hydrate leaves saving disabled so
  // we never clobber the server with empty local state.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < 3 && !cancelled; attempt += 1) {
        if (await hydrateOnce()) break;
        if (attempt === 2) setSync('offline');
        await new Promise((r) => window.setTimeout(r, 700 * (attempt + 1)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateOnce]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    // Never save before a definitive hydrate — an empty payload would wipe cloud data.
    if (!savingEnabledRef.current) return false;
    try {
      await saveProgress({
        profile,
        completedItemIds,
        weakTopicIds,
        notes,
        quizScores,
        topicStatus,
        srMeta,
        projects,
        lastSubjectId,
      });
      setSync('connected');
      return true;
    } catch {
      setSync('offline');
      return false;
    }
  }, [profile, completedItemIds, weakTopicIds, notes, quizScores, topicStatus, srMeta, projects, lastSubjectId]);

  // Debounced save on change (only once saving is enabled by a successful hydrate).
  useEffect(() => {
    if (!savingEnabled) return undefined;
    setSync((s) => (s === 'connected' ? 'saving' : s));
    const timer = window.setTimeout(() => {
      saveNow();
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [saveNow, savingEnabled]);

  // Recover when the network returns: if we never hydrated, retry hydrate;
  // otherwise flush any pending local changes.
  useEffect(() => {
    const onOnline = () => {
      if (savingEnabledRef.current) saveNow();
      else hydrateOnce();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [saveNow, hydrateOnce]);

  // PWA install prompt.
  useEffect(() => {
    return subscribeToInstallPrompt((nextPrompt) => {
      setInstallPrompt(nextPrompt);
    });
  }, []);

  const handleInstall = useCallback(async () => {
    await promptInstall();
  }, []);

  const handleReset = useCallback(async () => {
    setTopicStatusMap({});
    setWeakTopicIds([]);
    setNotes({});
    setQuizScores({});
    setSrMeta({});
    setProjects({});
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
      graph,
      bySlug,
      completed,
      weak,
      topicStatus,
      weakTopicIds,
      srMeta,
      projects,
      notes,
      lastSubjectId,
      profile,
      sync,
      syncLabel,
      installPrompt,
      toggleTopic,
      setTopicsDone,
      setTopicStatus,
      cycleTopicStatus,
      toggleWeak,
      setNote,
      updateProfile,
      setProjectStatus,
      setSrMeta,
      openSubject,
      saveNow,
      handleInstall,
      handleReset,
    }),
    [
      tracks,
      tracksLoading,
      tracksError,
      graph,
      bySlug,
      completed,
      weak,
      topicStatus,
      weakTopicIds,
      srMeta,
      projects,
      notes,
      lastSubjectId,
      profile,
      sync,
      syncLabel,
      installPrompt,
      toggleTopic,
      setTopicsDone,
      setTopicStatus,
      cycleTopicStatus,
      toggleWeak,
      setNote,
      updateProfile,
      setProjectStatus,
      setSrMeta,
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
