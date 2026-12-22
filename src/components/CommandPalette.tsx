import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'motion/react';
import {
  LayoutDashboard,
  BookOpen,
  CalendarDays,
  RotateCcw,
  Rocket,
  BarChart3,
  Sun,
  Moon,
  Search,
  ArrowRight,
} from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { useCurriculum } from '../context/AppDataContext';
import { searchCurriculum, type SearchHit } from '../curriculum/api';
import { useModalA11y } from './useModalA11y';
import { renderExcerpt } from './excerpt';

type Command = {
  id: string;
  label: string;
  keywords?: string;
  /** Optional second line (e.g. a server-side search excerpt). */
  hint?: string;
  icon: React.ReactNode;
  action: () => void;
  group: string;
};

const ACCENT = 'text-accent';

/** Debounce for firing a server search as the user types. */
const SEARCH_DEBOUNCE_MS = 200;

export const CommandPalette: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) => {
  const navigate = useNavigate();
  const { theme, toggleTheme } = useTheme();
  const { bySlug } = useCurriculum();
  const { isLocalGuest } = useAuth();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // Keep the page scrollable while this always-mounted component is closed.
  // The modal hook locks document scrolling only for an active overlay.
  useModalA11y(panelRef, onClose, open);

  // Focus input whenever the palette opens.
  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [open]);

  const nav = useCallback(
    (to: string) => {
      navigate(to);
      onClose();
    },
    [navigate, onClose],
  );

  const staticCommands: Command[] = useMemo(
    () => [
      {
        id: 'dashboard',
        label: 'Go to Dashboard',
        keywords: 'home overview stats',
        icon: <LayoutDashboard className="h-4 w-4" />,
        action: () => nav('/app/dashboard'),
        group: 'Navigation',
      },
      {
        id: 'curriculum',
        label: 'Go to Curriculum',
        keywords: 'subjects graph list',
        icon: <BookOpen className="h-4 w-4" />,
        action: () => nav('/app/curriculum'),
        group: 'Navigation',
      },
      {
        id: 'plan',
        label: 'Go to Study Planner',
        keywords: 'plan weekly schedule',
        icon: <CalendarDays className="h-4 w-4" />,
        action: () => nav('/app/plan'),
        group: 'Navigation',
      },
      {
        id: 'revise',
        label: 'Go to Revision',
        keywords: 'revise review spaced repetition weak',
        icon: <RotateCcw className="h-4 w-4" />,
        action: () => nav('/app/revise'),
        group: 'Navigation',
      },
      {
        id: 'projects',
        label: 'Go to Projects',
        keywords: 'projects portfolio build ship',
        icon: <Rocket className="h-4 w-4" />,
        action: () => nav('/app/projects'),
        group: 'Navigation',
      },
      {
        id: 'insights',
        label: 'Go to Insights',
        keywords: 'analytics stats streak heatmap',
        icon: <BarChart3 className="h-4 w-4" />,
        action: () => nav('/app/insights'),
        group: 'Navigation',
      },
      {
        id: 'theme',
        label: theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
        keywords: 'theme dark light toggle',
        icon: theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />,
        action: () => {
          toggleTheme();
          onClose();
        },
        group: 'Preferences',
      },
    ],
    [nav, onClose, theme, toggleTheme],
  );

  // Subject commands — built from the curriculum.
  const subjectCommands: Command[] = useMemo(
    () =>
      Array.from(bySlug.values()).map((s) => ({
        id: `subject-${s.slug}`,
        label: s.title,
        keywords: [s.code, ...s.concepts].join(' '),
        icon: <BookOpen className="h-4 w-4" />,
        action: () => nav(`/app/curriculum/${s.slug}`),
        group: 'Subjects',
      })),
    [bySlug, nav],
  );

  const allCommands = useMemo(
    () => [...staticCommands, ...subjectCommands],
    [staticCommands, subjectCommands],
  );

  // Server-side full-text search (debounced + abortable). Falls back silently
  // to local filtering when the API is unreachable — the palette stays usable
  // offline / against a same-origin deployment without the search route.
  const [serverHits, setServerHits] = useState<SearchHit[]>([]);
  const trimmedQuery = query.trim();
  useEffect(() => {
    if (!open || isLocalGuest || trimmedQuery.length < 2) {
      setServerHits([]);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      searchCurriculum(trimmedQuery, 8, controller.signal)
        .then(setServerHits)
        .catch((err: unknown) => {
          // Aborts are expected on every keystroke; only real failures reset.
          if ((err as Error)?.name !== 'AbortError') setServerHits([]);
        });
    }, SEARCH_DEBOUNCE_MS);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [trimmedQuery, isLocalGuest, open]);

  const serverCommands: Command[] = useMemo(
    () =>
      serverHits.map((h) => ({
        id: `hit-${h.slug}`,
        label: h.title,
        hint: h.excerpt,
        icon: <Search className="h-4 w-4" />,
        action: () => nav(`/app/curriculum/${h.slug}`),
        group: 'Search results',
      })),
    [serverHits, nav],
  );

  const hitSlugs = useMemo(() => new Set(serverHits.map((h) => h.slug)), [serverHits]);

  const q = query.toLowerCase();
  const localCommands = useMemo(
    () =>
      q
        ? allCommands.filter(
            (c) =>
              c.label.toLowerCase().includes(q) ||
              (c.keywords ?? '').toLowerCase().includes(q),
          )
        : staticCommands, // no query → show nav commands only
    [q, allCommands, staticCommands],
  );

  // Merge: server results first, then local matches minus subjects the server
  // already surfaced (they'd be duplicates with a poorer excerpt).
  const results = useMemo(
    () => [
      ...serverCommands,
      ...localCommands.filter(
        (c) => !(c.id.startsWith('subject-') && hitSlugs.has(c.id.slice('subject-'.length))),
      ),
    ],
    [serverCommands, localCommands, hitSlugs],
  );

  const groups = useMemo(() => {
    const map = new Map<string, Command[]>();
    results.forEach((c) => {
      if (!map.has(c.group)) map.set(c.group, []);
      map.get(c.group)!.push(c);
    });
    return map;
  }, [results]);

  const [activeIdx, setActiveIdx] = useState(0);
  // Reset active idx whenever results change.
  useEffect(() => setActiveIdx(0), [results]);

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIdx((i) => Math.min(i + 1, results.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIdx((i) => Math.max(i - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      results[activeIdx]?.action();
    }
  };

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[200] flex items-start justify-center pt-[15vh] bg-black/50 backdrop-blur-sm px-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            ref={panelRef}
            className="w-full max-w-xl overflow-hidden rounded-2xl border border-subtle bg-surface shadow-[0_24px_80px_-8px_rgba(0,0,0,0.4)] outline-none"
            initial={{ scale: 0.96, opacity: 0, y: -8 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            exit={{ scale: 0.96, opacity: 0, y: -8 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            onKeyDown={handleKey}
          >
            {/* Search input */}
            <div className="flex items-center gap-3 border-b border-subtle px-4 py-3">
              <Search className="h-4 w-4 shrink-0 text-ink-muted" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search commands or subjects…"
                aria-label="Command palette search"
                className="flex-1 bg-transparent text-sm text-ink outline-none placeholder:text-ink-subtle"
              />
              <kbd className="hidden rounded-lg border border-subtle px-2 py-0.5 font-mono text-[10px] text-ink-subtle sm:block">
                Esc
              </kbd>
            </div>

            {/* Results */}
            <div className="max-h-[50vh] overflow-y-auto py-2">
              {results.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-ink-subtle">No results for "{query}"</p>
              ) : (
                (() => {
                  let globalIdx = 0;
                  return Array.from(groups.entries()).map(([group, items]) => (
                    <div key={group}>
                      <p className="px-4 py-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                        {group}
                      </p>
                      {items.map((cmd) => {
                        const idx = globalIdx++;
                        const isActive = idx === activeIdx;
                        return (
                          <button
                            key={cmd.id}
                            type="button"
                            onClick={cmd.action}
                            onMouseEnter={() => setActiveIdx(idx)}
                            className={`flex w-full items-center gap-3 px-4 py-2.5 text-left text-sm transition-colors ${
                              isActive
                                ? 'bg-accent/10 text-ink'
                                : 'text-ink-muted hover:bg-muted/60 hover:text-ink'
                            }`}
                          >
                            <span className={isActive ? ACCENT : 'text-ink-subtle'}>{cmd.icon}</span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate font-medium">{cmd.label}</span>
                              {cmd.hint && (
                                <span className="block truncate text-xs leading-5 text-ink-subtle">
                                  {renderExcerpt(cmd.hint, cmd.id)}
                                </span>
                              )}
                            </span>
                            {isActive && <ArrowRight className="h-3.5 w-3.5 shrink-0 text-accent" />}
                          </button>
                        );
                      })}
                    </div>
                  ));
                })()
              )}
            </div>

            {/* Footer hint */}
            <div className="border-t border-subtle px-4 py-2 flex items-center gap-4 text-ink-subtle">
              <span className="font-mono text-[10px]">↑↓ navigate · Enter select · Esc close</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
