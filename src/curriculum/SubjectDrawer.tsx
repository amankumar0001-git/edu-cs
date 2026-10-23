import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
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
  ChevronDown,
} from 'lucide-react';
import { fetchSubjectDetail } from './api';
import type { SubjectDetail } from './types';
import type { TopicStatus } from '../api';
import { topicKey } from './progress';
import { humanList } from '../content/voice';
import { useModalA11y } from '../components/useModalA11y';
import { SubjectDrawerHeader } from './subject/SubjectDrawerHeader';
import { SubjectNotes } from './subject/SubjectNotes';
import { SubjectChips } from './subject/SubjectChips';
import { ChapterList } from './subject/ChapterList';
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
  const [loading, setLoading] = useState(true);
  const [quizOpen, setQuizOpen] = useState(false);
  const [aiTutorOpen, setAiTutorOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  // Yield Escape/focus-trap to the quiz overlay while it's open (nested modal).
  useModalA11y(panelRef, onClose, !quizOpen);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetchSubjectDetail(slug)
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
  }, [slug]);

  const allTopicIds = useMemo(
    () => subject?.chapters.flatMap((c) => c.topics.map((t) => t.id)) ?? [],
    [subject],
  );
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
              <Loader2 className="h-8 w-8 animate-spin text-accent" />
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

              {subject.description && (
                <p className="text-sm leading-relaxed text-ink-muted">{subject.description}</p>
              )}

              <div className="flex flex-wrap gap-2">
                {allTopicIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onSetAllTopics(allTopicIds, !allDone)}
                    className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold shadow-card transition-all duration-200 hover:-translate-y-0.5 ${
                      allDone
                        ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                        : 'bg-contrast text-contrast-fg hover:bg-accent hover:text-accent-fg hover:shadow-glow'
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

              <div className="grid gap-5 sm:grid-cols-2">
                <SubjectChips title="Key concepts" icon={<Sparkles className="h-3 w-3" />} items={subject.concepts} tone="bg-accent-soft border-accent-soft text-accent-soft-fg" />
                <SubjectChips title="Outcomes" icon={<CheckCircle2 className="h-3 w-3" />} items={subject.outcomes} tone="bg-emerald-50 dark:bg-emerald-500/10 border-emerald-100 dark:border-emerald-500/20 text-emerald-700 dark:text-emerald-300" />
              </div>

              <SubjectNotes slug={slug} note={note} onSetNote={onSetNote} />

              <ChapterList
                key={slug}
                chapters={subject.chapters}
                subjectTitle={subject.title}
                completed={completed}
                weak={weak}
                topicStatus={topicStatus}
                onSetTopicStatus={onSetTopicStatus}
                onCycleTopicStatus={onCycleTopicStatus}
                onToggleWeak={onToggleWeak}
              />

              {/* ---- AI Tutor (collapsible) ---- */}
              <div className="rounded-2xl border border-accent/20 bg-accent-soft/30 shadow-card">
                <button
                  type="button"
                  onClick={() => setAiTutorOpen((o) => !o)}
                  aria-expanded={aiTutorOpen}
                  className="flex w-full items-center justify-between px-4 py-3 text-left"
                >
                  <span className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
                    <Sparkles className="h-3.5 w-3.5" /> AI Tutor
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-accent transition-transform duration-200 ${aiTutorOpen ? 'rotate-180' : ''}`}
                  />
                </button>
                <AnimatePresence initial={false}>
                  {aiTutorOpen && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      transition={{ duration: 0.22, ease: 'easeInOut' }}
                      className="overflow-hidden"
                    >
                      <div className="border-t border-accent/15 px-4 pb-4 pt-1">
                        <AiTutorPanel context={tutorContext} />
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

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

      <AnimatePresence>
        {quizOpen && subject && (
          <QuizSession
            subjectSlug={subject.slug}
            subjectTitle={subject.title}
            topicIds={allTopicIds}
            onClose={() => setQuizOpen(false)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};
