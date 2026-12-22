import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import {
  Loader2,
  CheckCircle2,
  Circle,
  BookOpen,
  Lightbulb,
  AlertTriangle,
  Brain,
  Target,
  Sparkles,
  Lock,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import { fetchSubjectDetail } from './api';
import type { SubjectDetail } from './types';
import type { TopicStatus } from '../api';
import { topicKey } from './progress';
import { humanList } from '../content/voice';
import { useModalA11y } from '../components/useModalA11y';
import { useAuth } from '../context/AuthContext';
import { useProgressActions } from '../context/AppDataContext';
import { useUiPref } from '../hooks/useUiPref';
import { SubjectDrawerHeader } from './subject/SubjectDrawerHeader';
import { SubjectNotes } from './subject/SubjectNotes';
import { SubjectChips } from './subject/SubjectChips';
import { ChapterList } from './subject/ChapterList';
import { TopicRow } from './subject/TopicRow';
import { ResourceList } from './subject/ResourceRow';
import { SubjectProjects } from './ProjectTracker';
import { QuizSession } from './QuizSession';
import { AiTutorPanel } from './AiTutorPanel';

/**
 * Slide-over subject detail (M1). This component owns the load + overlay/motion +
 * subject-level derivations and composes the focused sub-components
 * (SubjectDrawerHeader, SubjectNotes, ChapterList/TopicRow, ResourceList,
 * SubjectChips) rather than rendering everything inline.
 */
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
  const { isLocalGuest, isGuest } = useAuth();
  const { rememberSubject } = useProgressActions();
  const [selected, setSelected] = useUiPref(`lesson:${slug}`, '');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [quizOpen, setQuizOpen] = useState(false);
  const [aiTutorOpen, setAiTutorOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const lessonRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  useModalA11y(panelRef, onClose);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSubjectDetail(slug, isLocalGuest)
      .then((d) => {
        if (active) setSubject(d);
      })
      .catch(() => {
        if (active) setSubject(null);
      })
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [slug, isLocalGuest, attempt]);

  useEffect(() => {
    if (subject) rememberSubject(subject.slug);
  }, [subject, rememberSubject]);

  const topics = useMemo(() => subject?.chapters.flatMap(ch => ch.topics) ?? [], [subject]);
  const allTopicIds = useMemo(() => topics.map(topic => topic.id), [topics]);
  const current = topics.find(topic => topicKey(topic.id) === selected)
    ?? topics.find(topic => !completed.has(topicKey(topic.id))) ?? topics[0];
  const index = topics.indexOf(current);
  const chapter = subject?.chapters.find(ch => ch.topics.includes(current));
  const currentDone = current && completed.has(topicKey(current.id));
  const next = topics[index + 1];
  const previous = topics[index - 1];
  const select = (id: number) => {
    setSelected(topicKey(id));
    lessonRef.current?.focus({ preventScroll: true });
    lessonRef.current?.scrollIntoView?.({ block: 'start', behavior: reduce ? 'instant' : 'smooth' });
  };
  const doneTopics = allTopicIds.filter((id) => completed.has(topicKey(id))).length;
  const pct = allTopicIds.length ? Math.round((doneTopics / allTopicIds.length) * 100) : 0;
  const allDone = allTopicIds.length > 0 && doneTopics === allTopicIds.length;

  /** Rich context passed to the AI tutor: subject + chapter overview. */
  const tutorContext = useMemo(() => {
    if (!subject) return slug;
    const chapters = subject.chapters.map((c) => c.title).join(', ');
    return `${subject.title}${chapters ? ` — chapters: ${chapters}` : ''}`;
  }, [subject, slug]);

  return (
    <motion.div
      className="fixed inset-0 z-50 flex justify-end bg-black/40 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={quizOpen ? undefined : onClose}
      role="dialog"
      aria-modal="true"
      aria-label={subject?.title ?? 'Subject'}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        className="h-full w-full max-w-2xl overflow-y-auto overscroll-contain bg-surface outline-none [overflow-wrap:anywhere]"
        inert={quizOpen}
        initial={reduce ? { opacity: 0 } : { x: '100%' }}
        animate={reduce ? { opacity: 1 } : { x: 0 }}
        exit={reduce ? { opacity: 0 } : { x: '100%' }}
        transition={reduce ? { duration: 0.15 } : { type: 'spring', damping: 30, stiffness: 300 }}
        onClick={(e) => e.stopPropagation()}
      >
        {loading || !subject ? (
          <div className="flex h-full items-center justify-center">
            {loading ? (
              <div role="status"><Loader2 className="h-8 w-8 animate-spin text-accent" /><span className="sr-only">Loading lessons…</span></div>
            ) : (
              <div className="text-center">
                <p role="alert" className="text-ink-muted">Couldn't load this subject.</p>
                <button type="button" onClick={() => setAttempt(n => n + 1)} className="mr-4 mt-3 text-sm font-bold text-accent">Retry</button>
                <button type="button" onClick={onClose} className="mt-3 text-sm font-bold text-accent">
                  Close
                </button>
              </div>
            )}
          </div>
        ) : (
          <>
            <SubjectDrawerHeader
              subject={subject}
              pct={pct}
              doneTopics={doneTopics}
              totalTopics={allTopicIds.length}
              onClose={onClose}
            />

            <div className="space-y-6 p-5 md:p-6">
              {locked && (
                <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 shadow-card dark:border-amber-500/20 dark:bg-amber-500/10 dark:text-amber-400">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0" />
                  <div>
                    <p className="font-semibold">Smoother with a little groundwork</p>
                    <p className="mt-0.5">
                      This tends to click best after {humanList(missing)} — but you're welcome to explore it now and
                      come back when you're ready.
                    </p>
                  </div>
                </div>
              )}

              {current && (
                <div ref={lessonRef} tabIndex={-1} className="scroll-mt-4 space-y-4 rounded-2xl border border-subtle bg-card p-4 shadow-card md:scroll-mt-52 md:p-5">
                  <p role="status" className="text-xs font-semibold leading-relaxed text-ink-muted">
                    Lesson {index + 1} of {topics.length} · {chapter?.title}
                  </p>
                  <TopicRow
                    key={current.id} topic={current} subjectTitle={subject.title} subjectSlug={subject.slug}
                    status={topicStatus[topicKey(current.id)]} isWeak={weak.has(topicKey(current.id))}
                    onCycleStatus={() => {
                      setSelected(topicKey(current.id));
                      onCycleTopicStatus(current.id);
                    }}
                    onSetStatus={status => {
                      setSelected(topicKey(current.id));
                      onSetTopicStatus(current.id, status);
                    }}
                    onToggleWeak={() => onToggleWeak(current.id)}
                  />
                  <div className="space-y-3 border-t border-subtle pt-4">
                    <p className="text-xs leading-relaxed text-ink-muted">
                      {currentDone ? 'Lesson complete. Revisit it any time.' : 'Completing this lesson marks it as revised. Use the flag to practice it again later.'}
                    </p>
                    <div className="flex flex-wrap items-center gap-2">
                      {previous && (
                        <button type="button" aria-label="Previous lesson" onClick={() => select(previous.id)}
                          className="grid h-11 w-11 place-items-center rounded-full border border-subtle text-ink hover:bg-muted">
                          <ArrowLeft className="h-4 w-4" />
                        </button>
                      )}
                      {(!currentDone || next) && (
                        <button type="button" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-full bg-contrast px-4 py-2 text-sm font-semibold text-contrast-fg hover:bg-accent hover:text-accent-fg"
                          onClick={() => {
                            if (!currentDone) onSetTopicStatus(current.id, 'revised');
                            if (next) select(next.id);
                            else setSelected(topicKey(current.id));
                          }}>
                          {currentDone ? 'Next lesson' : next ? 'Complete and continue' : 'Complete lesson'}
                          {next ? <ArrowRight className="h-4 w-4" /> : <CheckCircle2 className="h-4 w-4" />}
                        </button>
                      )}
                      {currentDone && !next && (
                        <button type="button" onClick={onClose} className="min-h-11 font-semibold text-accent">Finish studying</button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              <SubjectNotes slug={slug} note={note} onSetNote={onSetNote} />

              <ChapterList chapters={subject.chapters} activeId={current?.id}
                completed={completed} weak={weak} onSelect={select} />

              <div className="flex flex-wrap gap-2">
                {allTopicIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSetAllTopics(allTopicIds, !allDone)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-card transition-all duration-200 hover:-translate-y-0.5 ${
                      allDone
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'border border-subtle bg-card text-ink-muted hover:bg-muted'
                    }`}
                  >
                    {allDone ? <CheckCircle2 className="h-4 w-4" /> : <Circle className="h-4 w-4" />}
                    {allDone ? 'Completed — mark unfinished' : 'Mark all topics complete'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setQuizOpen(true)}
                  className="inline-flex items-center gap-2 rounded-full border border-accent/25 bg-accent-soft px-4 py-2 text-sm font-semibold text-accent shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-fg"
                >
                  <Brain className="h-4 w-4" /> Quiz me
                </button>
              </div>

              {subject.description && (
                <p className="text-sm leading-relaxed text-ink-muted">{subject.description}</p>
              )}
              <div className="grid gap-5 sm:grid-cols-2">
                <SubjectChips title="Key concepts" icon={<Sparkles className="h-3 w-3" />} items={subject.concepts} tone="bg-accent-soft border-accent-soft text-accent-soft-fg" />
                <SubjectChips title="Outcomes" icon={<CheckCircle2 className="h-3 w-3" />} items={subject.outcomes} tone="bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300" />
              </div>

              {!isGuest && <div className="rounded-2xl border border-accent/20 bg-accent-soft/30 shadow-card">
                <button
                  type="button"
                  onClick={() => setAiTutorOpen((o) => !o)}
                  aria-expanded={aiTutorOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <span className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
                    <Sparkles className="h-3.5 w-3.5" /> Subject AI tutor
                  </span>
                  {aiTutorOpen ? 'Hide' : 'Open'}
                </button>
                {aiTutorOpen && (
                  <div className="border-t border-accent/15 px-4 pb-4 pt-1">
                    <AiTutorPanel context={tutorContext} subjectSlug={subject.slug} notes={subject.description ?? undefined} />
                  </div>
                )}
              </div>}

              <div className="space-y-5">
                <ResourceList resources={subject.resources} />
                <SubjectProjects subjectSlug={slug} ideas={subject.projectIdeas} />
                <SubjectChips title="Practice focus" icon={<Target className="h-3 w-3" />} items={subject.practiceFocus} tone="bg-blue-50 dark:bg-blue-500/10 border-blue-100 dark:border-blue-500/20 text-blue-700 dark:text-blue-300" />
                <SubjectChips title="Common pitfalls" icon={<AlertTriangle className="h-3 w-3" />} items={subject.pitfalls} tone="bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20 text-red-700 dark:text-red-300" />
                <SubjectChips title="AI-world connection" icon={<Lightbulb className="h-3 w-3" />} items={subject.aiWorldConnection} tone="bg-accent-soft border-accent-soft text-accent-soft-fg" />
                <SubjectChips title="Textbooks" icon={<BookOpen className="h-3 w-3" />} items={subject.textbooks} />
              </div>
            </div>
          </>
        )}
      </motion.div>

      {quizOpen && subject && (
          <QuizSession
            subjectSlug={subject.slug}
            subjectTitle={subject.title}
            topicIds={allTopicIds}
            topics={topics}
            onClose={() => setQuizOpen(false)}
          />
      )}
    </motion.div>
  );
};
