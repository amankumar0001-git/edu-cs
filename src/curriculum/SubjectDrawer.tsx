import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  X,
  Loader2,
  CheckCircle2,
  Circle,
  ChevronDown,
  ExternalLink,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Rocket,
  Sparkles,
  Lock,
  NotebookPen,
} from 'lucide-react';
import { fetchSubjectDetail } from './api';
import type { CurriculumResource, SubjectDetail } from './types';
import type { TopicStatus } from '../api';
import { topicKey } from './progress';
import { AiTutorPanel } from './AiTutorPanel';
import { Markdown } from './Markdown';
import { TopicStatusControl } from './TopicStatusControl';
import { useModalA11y } from '../components/useModalA11y';
import { safeHref } from '../lib/safeHref';

const importanceStyle: Record<string, string> = {
  high: 'bg-red-50 dark:bg-red-500/10 text-red-700 dark:text-red-300 border-red-100 dark:border-red-500/20',
  medium: 'bg-accent-soft text-accent-soft-fg border-accent-soft',
  low: 'bg-muted text-ink-muted border-subtle',
};

const ResourceRow: React.FC<{ resource: CurriculumResource }> = ({ resource }) => {
  const href = safeHref(resource.url);
  const inner = (
    <span className="inline-flex items-center gap-2">
      <BookOpen className="w-3.5 h-3.5 text-ink-subtle" />
      <span className="font-semibold">{resource.name}</span>
      <span className="text-[10px] font-bold uppercase tracking-wide text-ink-subtle">{resource.type}</span>
      {href && <ExternalLink className="w-3 h-3 text-accent" />}
    </span>
  );
  return href ? (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="block rounded-lg px-3 py-2 text-sm text-ink hover:bg-accent-soft"
    >
      {inner}
    </a>
  ) : (
    <div className="rounded-lg px-3 py-2 text-sm text-ink">{inner}</div>
  );
};

const Chips: React.FC<{ title: string; icon: React.ReactNode; items: string[]; tone?: string }> = ({
  title,
  icon,
  items,
  tone = 'bg-muted border-subtle text-ink',
}) => {
  if (!items?.length) return null;
  return (
    <div>
      <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-ink-subtle">
        {icon} {title}
      </div>
      <div className="mt-2 flex flex-wrap gap-2">
        {items.map((it, i) => (
          <span key={i} className={`rounded-full border px-3 py-1 text-xs font-medium ${tone}`}>
            {it}
          </span>
        ))}
      </div>
    </div>
  );
};

export const SubjectDrawer: React.FC<{
  slug: string;
  completed: Set<string>;
  weak: Set<string>;
  topicStatus: Record<string, TopicStatus>;
  locked: boolean;
  missing: string[];
  note: string;
  onSetNote: (text: string) => void;
  onSetAllTopics: (ids: number[], done: boolean) => void;
  onSetTopicStatus: (id: number, status: TopicStatus | 'not-started') => void;
  onCycleTopicStatus: (id: number) => void;
  onToggleWeak: (id: number) => void;
  onClose: () => void;
}> = ({
  slug,
  completed,
  weak,
  topicStatus,
  locked,
  missing,
  note,
  onSetNote,
  onSetAllTopics,
  onSetTopicStatus,
  onCycleTopicStatus,
  onToggleWeak,
  onClose,
}) => {
  const [subject, setSubject] = useState<SubjectDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [openChapters, setOpenChapters] = useState<Record<number, boolean>>({});
  const [aiTopic, setAiTopic] = useState<number | null>(null);
  const [noteDraft, setNoteDraft] = useState(note);
  const panelRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useModalA11y(panelRef, onClose);

  useEffect(() => setNoteDraft(note), [note, slug]);

  // Keep the latest draft/props in refs so the unmount flush below reads current
  // values (closing via Escape unmounts without firing textarea onBlur).
  const noteDraftRef = useRef(noteDraft);
  const noteRef = useRef(note);
  const onSetNoteRef = useRef(onSetNote);
  noteDraftRef.current = noteDraft;
  noteRef.current = note;
  onSetNoteRef.current = onSetNote;
  useEffect(
    () => () => {
      if (noteDraftRef.current !== noteRef.current) onSetNoteRef.current(noteDraftRef.current);
    },
    [],
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSubjectDetail(slug)
      .then((d) => {
        if (!active) return;
        setSubject(d);
        setOpenChapters(d.chapters.length ? { [d.chapters[0].id]: true } : {});
      })
      .catch(() => {
        if (active) setSubject(null);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug]);

  const allTopicIds = useMemo(
    () => subject?.chapters.flatMap((c) => c.topics.map((t) => t.id)) ?? [],
    [subject],
  );
  const doneTopics = allTopicIds.filter((id) => completed.has(topicKey(id))).length;
  const pct = allTopicIds.length ? Math.round((doneTopics / allTopicIds.length) * 100) : 0;
  const allDone = allTopicIds.length > 0 && doneTopics === allTopicIds.length;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={subject?.title ?? 'Subject'}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        className="h-full w-full max-w-2xl overflow-y-auto bg-surface no-scrollbar outline-none"
        initial={reduce ? { opacity: 0 } : { x: '100%' }}
        animate={reduce ? { opacity: 1 } : { x: 0 }}
        exit={reduce ? { opacity: 0 } : { x: '100%' }}
        transition={reduce ? { duration: 0.15 } : { type: 'spring', damping: 30, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
      >
        {loading || !subject ? (
          <div className="flex h-full items-center justify-center">
            {loading ? (
              <Loader2 className="w-8 h-8 animate-spin text-accent" />
            ) : (
              <div className="text-center">
                <p className="text-ink-muted">Couldn't load this subject.</p>
                <button type="button" onClick={onClose} className="mt-3 text-sm font-bold text-accent">
                  Close
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="sticky top-0 z-10 bg-panel px-5 py-5 text-white md:px-6">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-mono text-[11px] uppercase tracking-widest text-white/40">
                    {subject.code} · {subject.trackSlug}
                  </p>
                  <h2 className="mt-1 text-2xl font-black tracking-tight">{subject.title}</h2>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="rounded-full p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-white/10 px-3 py-1">Difficulty {subject.difficulty}/5</span>
                {subject.estHours && <span className="rounded-full bg-white/10 px-3 py-1">~{subject.estHours}h</span>}
                {allTopicIds.length > 0 && (
                  <span className="rounded-full bg-blue-600/80 px-3 py-1 font-bold">
                    {pct}% · {doneTopics}/{allTopicIds.length} topics
                  </span>
                )}
              </div>
            </div>

            <div className="space-y-6 p-5 md:p-6">
              {locked && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-200 dark:border-amber-500/20 bg-amber-50 dark:bg-amber-500/10 px-4 py-3 text-sm text-amber-800 dark:text-amber-400">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-bold">Recommended prerequisites</p>
                    <p className="mt-0.5">
                      For the smoothest path, finish {missing.join(', ')} first — but you can still study this now.
                    </p>
                  </div>
                </div>
              )}

              {subject.description && (
                <p className="text-sm leading-relaxed text-ink-muted">{subject.description}</p>
              )}

              {allTopicIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => onSetAllTopics(allTopicIds, !allDone)}
                  className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-bold transition-colors ${
                    allDone
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-contrast text-contrast-fg hover:bg-accent hover:text-accent-fg'
                  }`}
                >
                  {allDone ? <CheckCircle2 className="w-4 h-4" /> : <Circle className="w-4 h-4" />}
                  {allDone ? 'Completed — mark unfinished' : 'Mark all topics complete'}
                </button>
              )}

              <div className="grid gap-5 sm:grid-cols-2">
                <Chips title="Key concepts" icon={<Sparkles className="w-3 h-3" />} items={subject.concepts} tone="bg-accent-soft border-accent-soft text-accent-soft-fg" />
                <Chips title="Outcomes" icon={<CheckCircle2 className="w-3 h-3" />} items={subject.outcomes} tone="bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300" />
              </div>

              {/* Personal notes */}
              <div>
                <div className="flex items-center gap-2 text-[10px] font-black uppercase tracking-widest text-ink-subtle">
                  <NotebookPen className="w-3 h-3" /> Your notes
                </div>
                <textarea
                  value={noteDraft}
                  onChange={(e) => setNoteDraft(e.target.value)}
                  onBlur={() => noteDraft !== note && onSetNote(noteDraft)}
                  placeholder="Jot down what to remember, questions, or where you left off…"
                  rows={2}
                  className="mt-2 w-full resize-y rounded-2xl border border-subtle bg-card px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent/25"
                />
              </div>

              {/* Chapters */}
              <div className="space-y-3">
                <h3 className="text-[11px] font-black uppercase tracking-widest text-ink-subtle">Chapters & topics</h3>
                {subject.chapters.length === 0 && (
                  <p className="text-sm text-ink-subtle">Detailed content coming soon.</p>
                )}
                {subject.chapters.map((ch) => {
                  const open = openChapters[ch.id];
                  const chDone = ch.topics.filter((t) => completed.has(topicKey(t.id))).length;
                  return (
                    <div key={ch.id} className="overflow-hidden rounded-2xl border border-subtle bg-card">
                      <button
                        type="button"
                        onClick={() => setOpenChapters((p) => ({ ...p, [ch.id]: !p[ch.id] }))}
                        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                        aria-expanded={Boolean(open)}
                      >
                        <div className="min-w-0">
                          <p className="font-black tracking-tight">{ch.title}</p>
                          {ch.summary && <p className="mt-0.5 text-xs text-ink-muted">{ch.summary}</p>}
                        </div>
                        <div className="flex shrink-0 items-center gap-2">
                          <span className="text-[10px] font-bold text-ink-subtle">
                            {chDone}/{ch.topics.length}
                          </span>
                          <ChevronDown className={`w-5 h-5 text-ink-subtle transition-transform ${open ? 'rotate-180' : ''}`} />
                        </div>
                      </button>

                      {open && (
                        <div className="divide-y divide-subtle border-t border-subtle">
                          {ch.topics.map((tp) => {
                            const done = completed.has(topicKey(tp.id));
                            return (
                              <div key={tp.id} className="px-4 py-4">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="min-w-0 flex-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <span className={`font-bold ${done ? 'text-ink-subtle' : ''}`}>
                                        {tp.title}
                                      </span>
                                      <span className={`rounded-full border px-2 py-0.5 text-[10px] font-bold uppercase ${importanceStyle[tp.importance]}`}>
                                        {tp.importance}
                                      </span>
                                    </div>
                                  </div>
                                  <TopicStatusControl
                                    status={topicStatus[topicKey(tp.id)]}
                                    isWeak={weak.has(topicKey(tp.id))}
                                    onCycle={() => onCycleTopicStatus(tp.id)}
                                    onSet={(s) => onSetTopicStatus(tp.id, s)}
                                    onToggleWeak={() => onToggleWeak(tp.id)}
                                  />
                                </div>
                                <div className="mt-2">
                                  <div className="min-w-0 flex-1">
                                    {tp.notes && (
                                      <Markdown
                                        text={tp.notes}
                                        className="mt-2 text-sm leading-relaxed text-ink-muted"
                                      />
                                    )}
                                    {tp.subtopics.length > 0 && (
                                      <ul className="mt-2 space-y-1">
                                        {tp.subtopics.map((st) => (
                                          <li key={st.id} className="text-sm text-ink-muted">
                                            <span className="font-semibold text-ink">• {st.title}</span>
                                            {st.notes && <span className="text-ink-muted"> — {st.notes}</span>}
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                    {tp.resources.length > 0 && (
                                      <div className="mt-2">
                                        {tp.resources.map((r) => (
                                          <ResourceRow key={r.id} resource={r} />
                                        ))}
                                      </div>
                                    )}
                                    <button
                                      type="button"
                                      onClick={() => setAiTopic(aiTopic === tp.id ? null : tp.id)}
                                      className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-accent hover:underline"
                                    >
                                      <Sparkles className="w-3.5 h-3.5" />
                                      {aiTopic === tp.id ? 'Hide AI tutor' : 'Ask the AI tutor'}
                                    </button>
                                    {aiTopic === tp.id && (
                                      <div className="mt-3">
                                        <AiTutorPanel context={`${subject.title} → ${tp.title}`} />
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="space-y-5">
                {subject.resources.length > 0 && (
                  <div>
                    <h3 className="text-[11px] font-black uppercase tracking-widest text-ink-subtle">Resources</h3>
                    <div className="mt-2 rounded-2xl border border-subtle bg-card p-2">
                      {subject.resources.map((r) => (
                        <ResourceRow key={r.id} resource={r} />
                      ))}
                    </div>
                  </div>
                )}
                <Chips title="Project ideas" icon={<Rocket className="w-3 h-3" />} items={subject.projectIdeas} tone="bg-amber-50 dark:bg-amber-500/10 border-amber-100 dark:border-amber-500/20 text-amber-800 dark:text-amber-400" />
                <Chips title="Common pitfalls" icon={<AlertTriangle className="w-3 h-3" />} items={subject.pitfalls} tone="bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20 text-red-700 dark:text-red-300" />
                <Chips title="AI-world connection" icon={<Lightbulb className="w-3 h-3" />} items={subject.aiWorldConnection} tone="bg-accent-soft border-accent-soft text-accent-soft-fg" />
                <Chips title="Textbooks" icon={<BookOpen className="w-3 h-3" />} items={subject.textbooks} />
              </div>
            </div>
          </>
        )}
      </motion.div>
    </motion.div>
  );
};
