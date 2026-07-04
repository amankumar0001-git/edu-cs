import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Layers, BarChart3, Compass, Download } from 'lucide-react';
import {
  fetchProgress,
  saveProgress,
  type UserProgressPayload,
} from './api';
import { AccountMenu } from './components/AccountMenu';
import { CurriculumExplorer } from './curriculum/CurriculumExplorer';
import { Dashboard } from './curriculum/Dashboard';

// --- persistent state (localStorage mirror for offline use) ---
const STORAGE_PREFIX = 'cs-roadmap-v3';

function usePersistentState<T>(key: string, initial: T) {
  const storageKey = `${STORAGE_PREFIX}:${key}`;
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

const NAV: { id: View; label: string; detail: string; icon: React.ReactNode }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: <BarChart3 className="w-4 h-4" />, detail: 'Progress & next steps' },
  { id: 'curriculum', label: 'Curriculum', icon: <Compass className="w-4 h-4" />, detail: 'Tracks, subjects & topics' },
];

export default function App() {
  const [view, setView] = useState<View>('dashboard');
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [backendStatus, setBackendStatus] = useState<'connected' | 'offline'>('offline');
  const [syncMessage, setSyncMessage] = useState('Offline mode');

  const [profile, setProfile] = usePersistentState<LearnerProfile>('profile', DEFAULT_PROFILE);
  const [completedItemIds, setCompletedItemIds] = usePersistentState<string[]>('completed', []);
  const [weakTopicIds, setWeakTopicIds] = usePersistentState<string[]>('weak', []);
  const [notes, setNotes] = usePersistentState<Record<string, string>>('notes', {});
  const [lastSubjectId, setLastSubjectId] = usePersistentState<string | null>('last-subject', null);

  const completed = useMemo(() => new Set(completedItemIds), [completedItemIds]);

  const toggleItem = useCallback(
    (key: string) => {
      setCompletedItemIds((prev) =>
        prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
      );
      if (key.startsWith('subject:')) setLastSubjectId(key.slice('subject:'.length));
    },
    [setCompletedItemIds, setLastSubjectId],
  );

  // Load cloud progress on mount (ProtectedRoute guarantees a session).
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const p = await fetchProgress();
        if (!active) return;
        setProfile(p.profile ?? DEFAULT_PROFILE);
        setCompletedItemIds(p.completedItemIds ?? []);
        setWeakTopicIds(p.weakTopicIds ?? []);
        setNotes(p.notes ?? {});
        setLastSubjectId(p.lastSubjectId ?? null);
        setBackendStatus('connected');
        setSyncMessage('Cloud sync active');
      } catch {
        setBackendStatus('offline');
        setSyncMessage('Offline mode');
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounced save on change.
  useEffect(() => {
    if (backendStatus !== 'connected') return undefined;
    const timer = window.setTimeout(async () => {
      try {
        await saveProgress({
          profile,
          completedItemIds,
          weakTopicIds,
          notes,
          quizScores: {},
          lastSubjectId,
        });
        setSyncMessage('All changes synced');
      } catch {
        setSyncMessage('Cloud sync failed');
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [backendStatus, profile, completedItemIds, weakTopicIds, notes, lastSubjectId]);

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

  return (
    <div className="min-h-screen bg-[#F8F9FA] text-[#1A1A1A] font-sans selection:bg-blue-100 selection:text-blue-900">
      <header className="sticky top-0 z-40 flex flex-col items-center justify-between gap-4 border-b border-gray-200 bg-white/80 px-6 py-4 backdrop-blur-md md:flex-row md:px-12">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-600 text-white">
            <Layers className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight">CS Mastery Roadmap</h1>
            <p className="font-mono text-xs text-gray-400">FOUNDATIONS → CORE CS → AI/ML → ROBOTICS</p>
          </div>
        </div>

        <div className="flex w-full items-center gap-2 md:w-auto">
          <div
            className={`hidden rounded-full border px-3 py-2 text-[11px] font-semibold uppercase tracking-[0.12em] md:inline-flex ${
              backendStatus === 'connected'
                ? 'border-emerald-100 bg-emerald-50 text-emerald-800'
                : 'border-gray-200 bg-gray-100 text-gray-600'
            }`}
          >
            {syncMessage}
          </div>
          {installPrompt && (
            <button
              type="button"
              onClick={handleInstall}
              className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#1A1A1A] px-4 py-2 text-xs font-bold uppercase text-white transition-colors hover:bg-blue-600"
            >
              <Download className="h-4 w-4" />
              Install
            </button>
          )}
          <AccountMenu />
        </div>
      </header>

      <nav className="sticky top-[88px] z-30 border-b border-gray-200 bg-[#F8F9FA]/95 backdrop-blur md:top-[73px]">
        <div className="mx-auto max-w-7xl px-6 py-3 md:px-12">
          <div className="no-scrollbar flex gap-2 overflow-x-auto">
            {NAV.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setView(item.id)}
                className={`min-w-fit rounded-2xl border px-4 py-3 text-left transition-all ${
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
                  className={`mt-1 text-[10px] font-bold uppercase ${
                    view === item.id ? 'text-white/55' : 'text-gray-400'
                  }`}
                >
                  {item.detail}
                </p>
              </button>
            ))}
          </div>
        </div>
      </nav>

      <main className="mx-auto max-w-7xl px-6 py-8 md:px-12">
        {view === 'dashboard' ? (
          <Dashboard completed={completed} onGoToCurriculum={() => setView('curriculum')} />
        ) : (
          <CurriculumExplorer completed={completed} onToggleItem={toggleItem} />
        )}
      </main>
    </div>
  );
}
