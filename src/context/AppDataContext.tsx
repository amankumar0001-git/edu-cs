import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ACTIVITY_RETENTION_DAYS,
  HYDRATE_RETRY_BASE_MS,
  MAX_HYDRATE_ATTEMPTS,
  SAVE_DEBOUNCE_MS,
} from '../constants';
import {
  ApiError,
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
import { schedule, type ReviewGrade } from '../curriculum/spacedRepetition';
import { localDayKey } from '../curriculum/insights';
import {
  STORAGE_FAILED,
  clearProgressCache,
  progressScope,
  readProgressValue,
  usePersistentState,
  usesTemporaryStorage,
  writeProgressValue,
} from '../hooks/usePersistentState';
import { promptInstall, subscribeToInstallPrompt, type BeforeInstallPromptEvent } from '../pwa/installPrompt';

type LearnerProfile = UserProgressPayload['profile'];
const DEFAULT_PROFILE: LearnerProfile = {
  goal: 'placements',
  weeklyHours: 12,
  level: 'steady',
  mode: 'steady',
  examDate: null,
};

type SyncState = 'connected' | 'saving' | 'offline' | 'local';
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

/** Merge two day-count activity maps, keeping the higher count per day. */
const mergeActivity = (
  a: Record<string, number>,
  b: Record<string, number>,
): Record<string, number> => {
  const out: Record<string, number> = { ...a };
  for (const [k, v] of Object.entries(b)) out[k] = Math.max(out[k] ?? 0, v);
  return out;
};

/** Shallow object equality for useProgressSelector selections that return objects. */
export const shallowEqual = (a: unknown, b: unknown): boolean => {
  if (Object.is(a, b)) return true;
  if (typeof a !== 'object' || a === null || typeof b !== 'object' || b === null) return false;
  const ka = Object.keys(a as object);
  const kb = Object.keys(b as object);
  if (ka.length !== kb.length) return false;
  return ka.every((k) => Object.is((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k]));
};

// --- Context value shapes (H1: split so consumers subscribe narrowly) --------

/** Read-only snapshot of all progress state (source for useProgress / useProgressSelector). */
export type ProgressSnapshot = {
  profile: LearnerProfile;
  topicStatus: Record<string, TopicStatus>;
  weakTopicIds: string[];
  notes: Record<string, string>;
  quizScores: Record<string, QuizScorePayload>;
  srMeta: Record<string, SRMetaPayload>;
  projects: Record<string, ProjectPayload>;
  activityLog: Record<string, number>;
  lastSubjectId: string | null;
  completed: Set<string>;
  weak: Set<string>;
  completedItemIds: string[];
};

/** Stable progress mutators — this value never changes, so action-only consumers never re-render. */
export type ProgressActions = {
  toggleTopic: (id: number) => void;
  setTopicsDone: (ids: number[], done: boolean) => void;
  setTopicStatus: (id: number, status: TopicStatus | 'not-started') => void;
  cycleTopicStatus: (id: number) => void;
  toggleWeak: (id: number) => void;
  setNote: (slug: string, text: string) => void;
  updateProfile: (patch: Partial<LearnerProfile>) => void;
  setProjectStatus: (key: string, status: ProjectStatus, title?: string) => void;
  /** Record a quiz result for a subject/topic key (used by quiz mode). */
  recordQuiz: (key: string, correct: number, total: number) => void;
  /** Flag topics as weak (e.g. quiz answers the learner got wrong). */
  addWeakTopics: (ids: number[]) => void;
  /** Grade a spaced-repetition review: reschedules the card and promotes/demotes status. */
  gradeReview: (id: number, grade: ReviewGrade) => void;
  openSubject: (slug: string) => void;
  rememberSubject: (slug: string) => void;
};

export type CurriculumValue = {
  tracks: Track[];
  tracksLoading: boolean;
  tracksError: boolean;
  graph: CurriculumGraph | null;
  bySlug: Map<string, SubjectSummary>;
};

export type SyncValue = {
  sync: SyncState;
  syncLabel: string;
  saveNow: () => Promise<boolean>;
  handleReset: () => Promise<void>;
};

export type InstallValue = {
  installPrompt: BeforeInstallPromptEvent | null;
  handleInstall: () => Promise<void>;
};

type ProgressStore = {
  subscribe: (listener: () => void) => () => void;
  getSnapshot: () => ProgressSnapshot;
};

const CurriculumContext = createContext<CurriculumValue | null>(null);
const ProgressContext = createContext<ProgressSnapshot | null>(null);
const ProgressActionsContext = createContext<ProgressActions | null>(null);
const ProgressStoreContext = createContext<ProgressStore | null>(null);
const SyncContext = createContext<SyncValue | null>(null);
const InstallContext = createContext<InstallValue | null>(null);

/**
 * Owns learner progress, cloud-sync, curriculum load and PWA-install state, but
 * publishes them through SEPARATE contexts (H1) so a consumer of one concern
 * doesn't re-render on unrelated changes (e.g. the header no longer re-renders on
 * every note keystroke). Mounted once as the `/app` route's parent element
 * (inside ProtectedRoute, outside the Outlet) so it survives Dashboard ↔
 * Curriculum navigation — preserving the hydrate gate and debounced-save timers.
 */
export const AppDataProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, isLocalGuest = false, sharedDevice = false } = useAuth();
  const navigate = useNavigate();
  const scope = progressScope(user?.id, sharedDevice);
  const [volatile, setVolatile] = useState(() => usesTemporaryStorage(scope));
  useEffect(() => {
    const report = (event: Event) => {
      if ((event as CustomEvent).detail === scope) setVolatile(true);
    };
    window.addEventListener(STORAGE_FAILED, report);
    return () => window.removeEventListener(STORAGE_FAILED, report);
  }, [scope]);

  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [sync, setSync] = useState<SyncState>(isLocalGuest ? 'local' : 'offline');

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
  const [activityLog, setActivityLog] = usePersistentState<Record<string, number>>(scope, 'activity', {});
  const [lastSubjectId, setLastSubjectId] = usePersistentState<string | null>(scope, 'last-subject', null);

  // Cloud saving is enabled ONLY after a definitive read of the server's state
  // (a successful hydrate, including an empty-cloud result). A failed hydrate
  // leaves this false so we never overwrite good cloud data with empty local
  // state. touchedRef records whether the user edited anything before hydrate
  // resolved, so we can merge instead of clobbering their in-window edits.
  const [savingEnabled, setSavingEnabled] = useState(false);
  const savingEnabledRef = useRef(false);
  const [hasPending] = useState(() => !isLocalGuest && readProgressValue(scope, 'pending') === 'true');
  const touchedRef = useRef(hasPending);
  const profileTouchedRef = useRef(hasPending);
  const editRev = useRef(0);
  const inFlight = useRef<Promise<boolean> | null>(null);
  const hydrateRev = useRef(0);
  const resetting = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
      hydrateRev.current++;
    };
  }, []);
  // Last-known server version for optimistic concurrency (H9). Sent as
  // expected_version on save; a 409 means another device wrote first → re-hydrate.
  const versionRef = useRef<number | undefined>(undefined);
  // True when there's an edit not yet flushed to the cloud — drives the
  // tab-hide flush (M20) so a last-second change isn't stranded until next hydrate.
  const dirtyRef = useRef(hasPending);
  // Touch-only: marks local edits so a later hydrate MERGES instead of clobbering,
  // WITHOUT counting as study. Used for pure navigation / profile edits / the
  // one-time legacy migration, so they don't inflate the streak.
  const markTouchedOnly = useCallback(() => {
    if (!alive.current || isLocalGuest) return;
    touchedRef.current = true;
    editRev.current++;
    dirtyRef.current = true;
    writeProgressValue(scope, 'pending', true);
  }, [isLocalGuest, scope]);

  // Cap the activity map so it can't grow unbounded (and eventually breach the
  // server-side size cap); the heatmap only needs ~16 weeks of history.

  // A genuine study action: marks touched AND tallies today (local day) for the
  // streak/heatmap, pruning history beyond the retention window.
  const markTouched = useCallback(() => {
    markTouchedOnly();
    const today = localDayKey(new Date());
    const cutoff = localDayKey(new Date(Date.now() - ACTIVITY_RETENTION_DAYS * 86400000));
    setActivityLog((prev) => {
      const next: Record<string, number> = { [today]: (prev[today] ?? 0) + 1 };
      for (const [k, v] of Object.entries(prev)) if (k >= cutoff && k !== today) next[k] = v;
      return next;
    });
  }, [setActivityLog, markTouchedOnly]);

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
        keys.forEach((k) => {
          if (!done) delete next[k];
          else if (prev[k] !== 'mastered') next[k] = 'revised';
        });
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
    (key: string, status: ProjectStatus, title?: string) => {
      markTouched();
      setProjects((prev) => ({
        ...prev,
        [key]: {
          ...(prev[key] ?? {}),
          status,
          ...(title ? { title } : {}),
          updatedAt: new Date().toISOString(),
        },
      }));
    },
    [setProjects, markTouched],
  );

  const recordQuiz = useCallback(
    (key: string, correct: number, total: number) => {
      markTouched();
      setQuizScores((prev) => ({
        ...prev,
        [key]: { correct, total, updatedAt: new Date().toISOString() },
      }));
    },
    [setQuizScores, markTouched],
  );

  const addWeakTopics = useCallback(
    (ids: number[]) => {
      if (!ids.length) return;
      markTouched();
      const keys = ids.map(topicKey);
      setWeakTopicIds((prev) => Array.from(new Set([...prev, ...keys])));
    },
    [setWeakTopicIds, markTouched],
  );

  const gradeReview = useCallback(
    (id: number, grade: ReviewGrade) => {
      markTouched();
      const key = topicKey(id);
      const now = new Date();
      setSrMeta((prev) => ({ ...prev, [key]: schedule(prev[key], grade, now) }));
      if (grade === 'again') {
        // Struggled: flag weak and step mastery back down from 'mastered'.
        setWeakTopicIds((prev) => (prev.includes(key) ? prev : [...prev, key]));
        setTopicStatusMap((prev) => ({
          ...prev,
          [key]: prev[key] === 'mastered' ? 'revised' : (prev[key] ?? 'learning'),
        }));
      } else {
        // Recalled: promote (easy => mastered, else at least revised) and clear weak.
        setTopicStatusMap((prev) => ({
          ...prev,
          [key]: grade === 'easy' || prev[key] === 'mastered' ? 'mastered' : 'revised',
        }));
        setWeakTopicIds((prev) => prev.filter((k) => k !== key));
      }
    },
    [setSrMeta, setTopicStatusMap, setWeakTopicIds, markTouched],
  );

  const rememberSubject = useCallback(
    (slug: string) => {
      if (slug === lastSubjectId) return;
      markTouchedOnly();
      setLastSubjectId(slug);
    },
    [lastSubjectId, setLastSubjectId, markTouchedOnly],
  );

  const openSubject = useCallback(
    (slug: string) => navigate(`/app/curriculum/${encodeURIComponent(slug)}`, { state: { openedSubject: true } }),
    [navigate],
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
      markTouchedOnly();
      setProfile((prev) => ({ ...prev, ...patch }));
    },
    [setProfile, markTouchedOnly],
  );

  // One-time local migration: a legacy `completed` array (pre-lifecycle) becomes
  // topicStatus 'mastered', so returning users keep their progress offline.
  const migratedRef = useRef(false);
  useEffect(() => {
    if (migratedRef.current) return;
    migratedRef.current = true;
    if (Object.keys(topicStatus).length > 0) return;
    try {
      const raw = readProgressValue(scope, 'completed');
      const legacy = raw ? (JSON.parse(raw) as string[]) : [];
      if (legacy.length) {
        setTopicStatusMap(Object.fromEntries(legacy.map((k) => [k, 'mastered' as TopicStatus])));
        writeProgressValue(scope, 'completed', []);
        // Mark touched so a later hydrate MERGES (rather than overwrites) — an
        // empty/absent cloud row must not wipe just-migrated local progress. Not a
        // study action, so it must not tally activity (would inflate the streak on load).
        markTouchedOnly();
      }
    } catch {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scope]);

  // Load curriculum + prerequisite graph once.
  useEffect(() => {
    let active = true;
    fetchTracks(isLocalGuest)
      .then((t) => active && setTracks(t))
      .catch(() => active && setTracksError(true))
      .finally(() => active && setTracksLoading(false));
    fetchGraph(isLocalGuest)
      .then((g) => active && setGraph(g))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [isLocalGuest]);

  // A single hydrate attempt: reads server state and, on success, applies it and
  // enables saving. Merges (rather than overwrites) when the user edited something
  // before this resolved, so no in-window edit is lost.
  const hydrateOnce = useCallback(async (): Promise<boolean> => {
    if (isLocalGuest || !user?.id || resetting.current || !alive.current) return false;
    const revision = ++hydrateRev.current;
    try {
      const p = await fetchProgress();
      if (!alive.current || revision !== hydrateRev.current) return true;
      versionRef.current = p.version; // track server version for optimistic concurrency (H9)
      // Migrate a legacy cloud snapshot (completedItemIds, no topicStatus).
      const cloudStatus =
        p.topicStatus && Object.keys(p.topicStatus).length
          ? p.topicStatus
          : Object.fromEntries((p.completedItemIds ?? []).map((k) => [k, 'mastered' as TopicStatus]));
      // A previously hydrated snapshot for this exact version is complete,
      // including offline deletions which a union would otherwise resurrect.
      const sameVersion = p.version !== undefined && readProgressValue(scope, 'version') === String(p.version);
      if (touchedRef.current && !sameVersion) {
        setTopicStatusMap((local) => ({ ...cloudStatus, ...local }));
        setWeakTopicIds((local) => Array.from(new Set([...(p.weakTopicIds ?? []), ...local])));
        setNotes((local) => ({ ...(p.notes ?? {}), ...local }));
        setQuizScores((local) => mergeQuizScores(p.quizScores ?? {}, local));
        setSrMeta((local) => ({ ...(p.srMeta ?? {}), ...local }));
        setProjects((local) => ({ ...(p.projects ?? {}), ...local }));
        setActivityLog((local) => mergeActivity(p.activityLog ?? {}, local));
        setLastSubjectId((local) => local ?? p.lastSubjectId ?? null);
      } else if (!touchedRef.current) {
        // Untouched: apply cloud verbatim so deletions on other devices propagate.
        setTopicStatusMap(cloudStatus);
        setWeakTopicIds(p.weakTopicIds ?? []);
        setNotes(p.notes ?? {});
        setQuizScores(p.quizScores ?? {});
        setSrMeta(p.srMeta ?? {});
        setProjects(p.projects ?? {});
        setActivityLog(p.activityLog ?? {});
        setLastSubjectId(p.lastSubjectId ?? null);
      }
      // Profile has its own touch flag (edited only via updateProfile).
      if (!profileTouchedRef.current) setProfile({ ...DEFAULT_PROFILE, ...(p.profile ?? {}) });
      if (p.version !== undefined) writeProgressValue(scope, 'version', p.version);
      setSavingEnabled(true);
      savingEnabledRef.current = true;
      setSync('connected');
      return true;
    } catch {
      return false;
    }
  }, [user?.id, scope, isLocalGuest, setTopicStatusMap, setWeakTopicIds, setNotes, setQuizScores, setSrMeta, setProjects, setActivityLog, setLastSubjectId, setProfile]);

  // Hydrate on mount with retries. Only enables saving after a DEFINITIVE read
  // (success — including empty-cloud); a failed hydrate leaves saving disabled so
  // we never clobber the server with empty local state.
  useEffect(() => {
    if (isLocalGuest || !user?.id) return;
    let cancelled = false;
    (async () => {
      for (let attempt = 0; attempt < MAX_HYDRATE_ATTEMPTS && !cancelled; attempt += 1) {
        if (await hydrateOnce()) break;
        if (attempt === MAX_HYDRATE_ATTEMPTS - 1) setSync('offline');
        if (savingEnabledRef.current) break;
        await new Promise((r) => window.setTimeout(r, HYDRATE_RETRY_BASE_MS * (attempt + 1)));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [hydrateOnce, isLocalGuest, user?.id]);

  const persist = useCallback(async (): Promise<boolean> => {
    const revision = editRev.current;
    try {
      const saved = await saveProgress(
        {
          profile,
          completedItemIds,
          weakTopicIds,
          notes,
          quizScores,
          topicStatus,
          srMeta,
          projects,
          activityLog,
          lastSubjectId,
        },
        versionRef.current,
      );
      if (!alive.current) return false;
      versionRef.current = saved.version ?? versionRef.current;
      if (saved.version !== undefined) writeProgressValue(scope, 'version', saved.version);
      if (editRev.current !== revision) return false;
      dirtyRef.current = false;
      touchedRef.current = false;
      profileTouchedRef.current = false;
      writeProgressValue(scope, 'pending', false);
      setSync('connected');
      return true;
    } catch (err) {
      if (!alive.current) return false;
      // Optimistic-concurrency conflict (H9): another device wrote first. Re-hydrate
      // to merge their changes in; the resulting state change re-triggers the save.
      if (err instanceof ApiError && err.status === 409) {
        if (!await hydrateOnce()) setSync('offline');
        return false;
      }
      setSync('offline');
      return false;
    }
  }, [scope, profile, completedItemIds, weakTopicIds, notes, quizScores, topicStatus, srMeta, projects, activityLog, lastSubjectId, hydrateOnce]);

  const latestPersist = useRef(persist);
  useEffect(() => { latestPersist.current = persist; }, [persist]);

  const saveNow = useCallback(async (): Promise<boolean> => {
    if (isLocalGuest) return !usesTemporaryStorage(scope);
    if (!alive.current || resetting.current) return false;
    if (!savingEnabledRef.current) {
      if (!await hydrateOnce()) {
        setSync('offline');
        return false;
      }
      // Allow a render with the merged snapshot before the debounced save.
      return !dirtyRef.current;
    }
    if (inFlight.current) await inFlight.current;
    if (!alive.current || resetting.current) return false;
    if (!dirtyRef.current) return true;
    if (inFlight.current) return inFlight.current;
    const request = latestPersist.current();
    inFlight.current = request;
    try {
      return await request;
    } finally {
      inFlight.current = null;
    }
  }, [isLocalGuest, scope, hydrateOnce]);

  // Debounced save on change (only once saving is enabled by a successful hydrate).
  useEffect(() => {
    if (!savingEnabled || !dirtyRef.current || resetting.current) return undefined;
    setSync((s) => (s === 'connected' ? 'saving' : s));
    const timer = window.setTimeout(() => {
      saveNow();
    }, SAVE_DEBOUNCE_MS);
    return () => window.clearTimeout(timer);
  }, [saveNow, savingEnabled, persist]);

  // Flush a pending save when the tab is hidden or closing (M20). Best-effort:
  // the browser may not await the request, but merge-on-hydrate is the safety net.
  useEffect(() => {
    const flush = () => {
      if (savingEnabledRef.current && dirtyRef.current) saveNow();
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', flush);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', flush);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [saveNow]);

  // Recover when the network returns: if we never hydrated, retry hydrate;
  // otherwise flush any pending local changes.
  useEffect(() => {
    if (isLocalGuest) return;
    const onOnline = () => {
      if (savingEnabledRef.current) saveNow();
      else hydrateOnce();
    };
    window.addEventListener('online', onOnline);
    return () => window.removeEventListener('online', onOnline);
  }, [saveNow, hydrateOnce, isLocalGuest]);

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
    if (resetting.current || !user) return;
    resetting.current = true;
    hydrateRev.current++;
    if (!isLocalGuest) {
      try {
        await inFlight.current;
        if (!alive.current) return;
        const fresh = await resetProgress();
        if (!alive.current) return;
        versionRef.current = fresh.version;
        if (fresh.version !== undefined) writeProgressValue(scope, 'version', fresh.version);
        setProfile({ ...DEFAULT_PROFILE, ...fresh.profile });
        writeProgressValue(scope, 'pending', false);
        setSync('connected');
        setSavingEnabled(true);
        savingEnabledRef.current = true;
      } catch {
        setSync('offline');
        throw new Error('Could not clear progress. Please reconnect and try again.');
      } finally {
        resetting.current = false;
      }
    } else {
      clearProgressCache(user.id, sharedDevice);
      setProfile(DEFAULT_PROFILE);
      resetting.current = false;
    }
    touchedRef.current = false;
    profileTouchedRef.current = false;
    dirtyRef.current = false;
    setTopicStatusMap({});
    setWeakTopicIds([]);
    setNotes({});
    setQuizScores({});
    setSrMeta({});
    setProjects({});
    setActivityLog({});
    setLastSubjectId(null);
    navigate('/app/dashboard', { replace: true });
  }, [isLocalGuest, scope, sharedDevice, user, navigate]);

  const syncLabel = sync === 'local'
    ? volatile ? 'Unsaved' : sharedDevice ? 'This tab' : 'This device'
    : sync === 'connected' ? 'Synced' : sync === 'saving' ? 'Saving…' : 'Not syncing';

  // --- Split context values --------------------------------------------------

  const curriculumValue = useMemo<CurriculumValue>(
    () => ({ tracks, tracksLoading, tracksError, graph, bySlug }),
    [tracks, tracksLoading, tracksError, graph, bySlug],
  );

  // Full progress snapshot: the value of ProgressContext (synchronous reads) AND
  // the store's snapshot (selective reads via useProgressSelector).
  const progressSnapshot = useMemo<ProgressSnapshot>(
    () => ({
      profile,
      topicStatus,
      weakTopicIds,
      notes,
      quizScores,
      srMeta,
      projects,
      activityLog,
      lastSubjectId,
      completed,
      weak,
      completedItemIds,
    }),
    [profile, topicStatus, weakTopicIds, notes, quizScores, srMeta, projects, activityLog, lastSubjectId, completed, weak, completedItemIds],
  );

  const progressActions = useMemo<ProgressActions>(
    () => ({
      toggleTopic,
      setTopicsDone,
      setTopicStatus,
      cycleTopicStatus,
      toggleWeak,
      setNote,
      updateProfile,
      setProjectStatus,
      recordQuiz,
      addWeakTopics,
      gradeReview,
      openSubject,
      rememberSubject,
    }),
    [toggleTopic, setTopicsDone, setTopicStatus, cycleTopicStatus, toggleWeak, setNote, updateProfile, setProjectStatus, recordQuiz, addWeakTopics, gradeReview, openSubject, rememberSubject],
  );

  // Progress store for selective subscriptions. getSnapshot is kept current via a
  // ref updated on commit; listeners are notified so useProgressSelector consumers
  // re-check only when their selected slice changes.
  const snapshotRef = useRef(progressSnapshot);
  const listenersRef = useRef(new Set<() => void>());
  useEffect(() => {
    snapshotRef.current = progressSnapshot;
    listenersRef.current.forEach((l) => l());
  }, [progressSnapshot]);
  const progressStore = useMemo<ProgressStore>(
    () => ({
      subscribe: (listener) => {
        listenersRef.current.add(listener);
        return () => listenersRef.current.delete(listener);
      },
      getSnapshot: () => snapshotRef.current,
    }),
    [],
  );

  const syncValue = useMemo<SyncValue>(
    () => ({ sync, syncLabel, saveNow, handleReset }),
    [sync, syncLabel, saveNow, handleReset],
  );

  const installValue = useMemo<InstallValue>(
    () => ({ installPrompt, handleInstall }),
    [installPrompt, handleInstall],
  );

  return (
    <CurriculumContext.Provider value={curriculumValue}>
      <ProgressStoreContext.Provider value={progressStore}>
        <ProgressActionsContext.Provider value={progressActions}>
          <ProgressContext.Provider value={progressSnapshot}>
            <SyncContext.Provider value={syncValue}>
              <InstallContext.Provider value={installValue}>
                {volatile && (
                  <p role="alert" className="bg-amber-50 px-4 py-2 text-center text-sm text-amber-900">
                    Browser storage is unavailable. Export your progress before leaving this tab.
                  </p>
                )}
                {children}
              </InstallContext.Provider>
            </SyncContext.Provider>
          </ProgressContext.Provider>
        </ProgressActionsContext.Provider>
      </ProgressStoreContext.Provider>
    </CurriculumContext.Provider>
  );
};

// --- Hooks -------------------------------------------------------------------

export const useCurriculum = (): CurriculumValue => {
  const ctx = useContext(CurriculumContext);
  if (!ctx) throw new Error('useCurriculum must be used within an AppDataProvider');
  return ctx;
};

/** Full progress snapshot (re-renders on any progress change). Use for consumers
 *  that read many fields or need synchronous reads (e.g. a controlled textarea). */
export const useProgress = (): ProgressSnapshot => {
  const ctx = useContext(ProgressContext);
  if (!ctx) throw new Error('useProgress must be used within an AppDataProvider');
  return ctx;
};

/** Stable progress mutators. Never triggers a re-render on its own. */
export const useProgressActions = (): ProgressActions => {
  const ctx = useContext(ProgressActionsContext);
  if (!ctx) throw new Error('useProgressActions must be used within an AppDataProvider');
  return ctx;
};

/**
 * Subscribe to a narrow slice of progress (H1). The component re-renders only
 * when `selector(snapshot)` changes per `isEqual` — so a consumer reading only
 * `completed` doesn't re-render on note edits. Use `shallowEqual` for object
 * selections.
 */
export function useProgressSelector<T>(
  selector: (snapshot: ProgressSnapshot) => T,
  isEqual: (a: T, b: T) => boolean = Object.is,
): T {
  const store = useContext(ProgressStoreContext);
  if (!store) throw new Error('useProgressSelector must be used within an AppDataProvider');
  const { subscribe, getSnapshot } = store;
  const lastRef = useRef<{ snapshot: ProgressSnapshot; selection: T } | null>(null);
  const getSelection = useCallback((): T => {
    const snapshot = getSnapshot();
    const last = lastRef.current;
    if (last && last.snapshot === snapshot) return last.selection;
    const selection = selector(snapshot);
    if (last && isEqual(last.selection, selection)) {
      lastRef.current = { snapshot, selection: last.selection };
      return last.selection;
    }
    lastRef.current = { snapshot, selection };
    return selection;
  }, [getSnapshot, selector, isEqual]);
  return useSyncExternalStore(subscribe, getSelection, getSelection);
}

export const useSync = (): SyncValue => {
  const ctx = useContext(SyncContext);
  if (!ctx) throw new Error('useSync must be used within an AppDataProvider');
  return ctx;
};

export const useInstall = (): InstallValue => {
  const ctx = useContext(InstallContext);
  if (!ctx) throw new Error('useInstall must be used within an AppDataProvider');
  return ctx;
};

/**
 * Backward-compatible aggregate of every context (re-renders on any change).
 * Prefer the narrow hooks above; this remains for convenience / legacy consumers.
 */
export const useAppData = () => {
  const curriculum = useCurriculum();
  const progress = useProgress();
  const actions = useProgressActions();
  const sync = useSync();
  const install = useInstall();
  return { ...curriculum, ...progress, ...actions, ...sync, ...install };
};
