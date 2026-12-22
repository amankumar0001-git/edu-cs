import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { X, Loader2, Check, XCircle, RefreshCw, Sparkles, Target } from 'lucide-react';
import { ApiError, generateQuiz, type QuizQuestion } from '../api';
import { useAuth } from '../context/AuthContext';
import { useProgressActions } from '../context/AppDataContext';
import { useModalA11y } from '../components/useModalA11y';
import { practiceQuiz, type PracticeQuestion } from './localPractice';
import type { CurriculumTopic } from './types';

type Status = 'choose' | 'loading' | 'active' | 'done' | 'error';

const PASS_THRESHOLD = 0.7;

export const QuizSession: React.FC<{
  subjectSlug: string;
  subjectTitle: string;
  topicIds: number[];
  topics?: CurriculumTopic[];
  onClose: () => void;
}> = ({ subjectSlug, subjectTitle, topicIds, topics, onClose }) => {
  const { user, isGuest } = useAuth();
  const localOnly = !user || isGuest;
  const localQuestions = useMemo(() => practiceQuiz(topics || []), [topics]);
  const { recordQuiz, addWeakTopics } = useProgressActions();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(panelRef, onClose);

  const [status, setStatus] = useState<Status>('choose');
  const [errorMsg, setErrorMsg] = useState('');
  const [questions, setQuestions] = useState<(QuizQuestion | PracticeQuestion)[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const pending = useRef<AbortController | null>(null);
  const [local, setLocal] = useState(true);

  const load = async (offline: boolean) => {
    if (pending.current || (!offline && localOnly)) return;
    setLocal(offline);
    setErrorMsg('');
    setQuestions([]);
    setIdx(0);
    setSelected(null);
    setAnswers([]);
    if (offline) {
      setQuestions(practiceQuiz(topics || []));
      setStatus('active');
      return;
    }
    if (!navigator.onLine) {
      setErrorMsg('You’re offline. Start practice now, or retry when you’re connected.');
      setStatus('error');
      return;
    }
    setStatus('loading');
    const controller = new AbortController();
    pending.current = controller;
    const timer = window.setTimeout(() => controller.abort(), 65_000);
    try {
      const qs = await generateQuiz({ subject: subjectTitle, subjectSlug, count: 5 }, controller.signal);
      if (pending.current !== controller) return;
      if (!qs.length) throw new Error('No questions returned');
      setQuestions(qs);
      setStatus('active');
    } catch (e) {
      if (pending.current !== controller) return;
      setErrorMsg(e instanceof ApiError && e.status === 429
        ? 'You’ve reached a usage limit. Try a practice quiz from the lesson instead.'
        : 'Try again, or practice with questions from your lesson.');
      setStatus('error');
    } finally {
      window.clearTimeout(timer);
      if (pending.current === controller) pending.current = null;
    }
  };

  useEffect(() => {
    setStatus('choose');
    setQuestions([]);
    return () => {
      pending.current?.abort();
      pending.current = null;
    };
  }, [subjectSlug, user?.id]);

  const question = questions[idx];
  const answered = selected !== null;

  const next = () => {
    const nextAnswers = [...answers, selected ?? -1];
    if (idx + 1 < questions.length) {
      setAnswers(nextAnswers);
      setIdx(idx + 1);
      setSelected(null);
      return;
    }
    const total = questions.length;
    const correct = nextAnswers.reduce((acc, a, i) => acc + (a === questions[i].correctIndex ? 1 : 0), 0);
    setAnswers(nextAnswers);
    recordQuiz(`subject:${subjectSlug}`, correct, total);
    setStatus('done');
  };

  const correctCount = answers.reduce((acc, a, i) => acc + (a === questions[i]?.correctIndex ? 1 : 0), 0);
  const pct = questions.length ? Math.round((correctCount / questions.length) * 100) : 0;
  const missedTopics = questions.filter((q, i): q is PracticeQuestion =>
    local && 'topicId' in q && answers[i] !== q.correctIndex);
  const revisionIds = local ? missedTopics.map(q => q.topicId) : pct < PASS_THRESHOLD * 100 ? topicIds : [];

  const sendToRevision = () => {
    addWeakTopics(revisionIds);
    navigate('/app/revise');
  };

  return (
    <motion.div
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => {
        // Don't let a backdrop click bubble to a parent modal (e.g. the drawer).
        e.stopPropagation();
        onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={`Quiz: ${subjectTitle}`}
    >
      <motion.div
        ref={panelRef}
        tabIndex={-1}
        className="max-h-[85vh] w-full max-w-xl overflow-y-auto rounded-3xl border border-subtle bg-card p-6 shadow-pop outline-none no-scrollbar"
        initial={reduce ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
        animate={reduce ? { opacity: 1 } : { scale: 1, opacity: 1 }}
        exit={reduce ? { opacity: 0 } : { scale: 0.96, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
            <Sparkles className="h-3.5 w-3.5" /> Quiz · {subjectTitle}
          </div>
          <button type="button" onClick={onClose} aria-label="Close quiz" className="rounded-full p-1.5 text-ink-subtle hover:bg-muted hover:text-ink">
            <X className="h-5 w-5" />
          </button>
        </div>

        {(status === 'choose' || status === 'error') && (
          <div className="mt-5 space-y-4 text-sm leading-relaxed text-ink-muted">
            {status === 'error' && (
              <div role="alert">
                <h3 className="font-semibold text-ink">Quiz unavailable</h3>
                <p>{errorMsg}</p>
              </div>
            )}
            {localQuestions.length > 0 ? (
              <div>
                <p>Recall a missing term from your lessons. You’ll see the full explanation after each choice.</p>
                <button type="button" onClick={() => void load(true)}
                  className="mt-3 min-h-11 rounded-xl bg-contrast px-4 py-2 font-semibold text-contrast-fg">
                  Start practice quiz
                </button>
                <p className="mt-2 text-xs">{localQuestions.length} questions · Works offline</p>
              </div>
            ) : (
              <p>There isn’t enough lesson text for a practice quiz yet. Open a topic and use its self-check.</p>
            )}
            {!localOnly && (
              <div className="border-t border-subtle pt-4">
                <p>For a new set of questions, send the public subject title to Groq. Your answers stay out of the AI request. Check AI explanations against your lessons.</p>
                <button type="button" onClick={() => void load(false)}
                  className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-xl border border-strong px-4 py-2 font-semibold text-ink">
                  <RefreshCw aria-hidden className="h-4 w-4" /> {status === 'error' ? 'Try again' : 'Generate AI quiz'}
                </button>
              </div>
            )}
          </div>
        )}
        {status === 'loading' && (
          <div role="status" className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm">Generating your quiz…</p>
          </div>
        )}

        {status === 'active' && question && (
          <div className="mt-4 [overflow-wrap:anywhere]">
            <p className="mb-2 text-xs font-semibold text-ink-muted">{local ? 'Lesson practice' : 'AI practice'}</p>
            <div className="flex items-center justify-between font-mono text-xs font-medium text-ink-subtle">
              <span>Question {idx + 1} of {questions.length}</span>
              <span>{correctCount + Number(selected === question.correctIndex)} correct</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-subtle/60">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-500 ease-out" style={{ width: `${((idx + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
            </div>

            <h3 aria-live="polite" className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{question.question}</h3>
            <div className="mt-4 space-y-2">
              {question.options.map((opt, i) => {
                const isCorrect = i === question.correctIndex;
                const isChosen = i === selected;
                const showState = answered && (isCorrect || isChosen);
                return (
                  <button
                    key={i}
                    type="button"
                    disabled={answered}
                    onClick={() => setSelected(i)}
                    className={`flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-all duration-200 disabled:cursor-default ${
                      showState && isCorrect
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-500/10 dark:text-emerald-200'
                        : showState && isChosen
                          ? 'border-red-400 bg-red-50 text-red-800 dark:bg-red-500/10 dark:text-red-200'
                          : 'border-subtle bg-surface text-ink hover:border-accent hover:bg-card'
                    }`}
                  >
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full border border-current font-mono text-[11px] font-semibold">
                      {String.fromCharCode(65 + i)}
                    </span>
                    <span className="flex-1">{opt}</span>
                    {showState && isCorrect && <Check className="h-4 w-4 shrink-0" />}
                    {showState && isChosen && !isCorrect && <XCircle className="h-4 w-4 shrink-0" />}
                  </button>
                );
              })}
            </div>

            {answered && (
              <p role="status" className="mt-3 rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink-muted">
                <strong className="block text-ink">{selected === question.correctIndex
                  ? 'Correct!'
                  : 'The answer is ' + question.options[question.correctIndex] + '.'}</strong>
                {question.explanation}
              </p>
            )}

            <button
              type="button"
              disabled={!answered}
              onClick={next}
              className="mt-5 w-full rounded-xl bg-contrast py-3 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:bg-accent hover:text-accent-fg hover:shadow-glow disabled:opacity-40 disabled:shadow-none"
            >
              {idx + 1 < questions.length ? 'Next question' : 'See results'}
            </button>
          </div>
        )}

        {status === 'done' && (
          <div className="py-8 text-center">
            <p className="font-mono text-[11px] font-medium uppercase tracking-[0.18em] text-ink-subtle">Your score</p>
            <p className={`mt-1 font-display text-5xl font-semibold tracking-tight ${pct >= PASS_THRESHOLD * 100 ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
              {pct}%
            </p>
            <p className="mt-1 text-sm text-ink-muted">{correctCount} of {questions.length} correct</p>

            {missedTopics.length > 0 && (
              <div className="mt-5 rounded-xl bg-muted p-4 text-left text-sm text-ink">
                <p className="font-semibold">What to review next</p>
                <ul className="mt-2 list-disc space-y-1 pl-5">
                  {missedTopics.map(q => <li key={q.topicId}>{q.topicTitle}</li>)}
                </ul>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-2">
              {revisionIds.length > 0 && (
                <button type="button" onClick={sendToRevision} className="inline-flex items-center justify-center gap-2 rounded-xl bg-contrast px-4 py-2.5 text-sm font-semibold text-contrast-fg shadow-card hover:bg-accent hover:text-accent-fg">
                  <Target className="h-4 w-4" /> {local ? 'Review missed topics' : 'Add this subject to revision'}
                </button>
              )}
              <button type="button" onClick={() => setStatus('choose')} className="inline-flex items-center justify-center gap-2 rounded-xl border border-strong bg-card px-4 py-2.5 text-sm font-semibold text-ink shadow-card transition-colors hover:border-accent hover:text-accent">
                <RefreshCw className="h-4 w-4" /> New quiz
              </button>
              <button type="button" onClick={onClose} className="rounded-xl px-4 py-2.5 text-sm font-semibold text-ink-muted transition-colors hover:text-accent">
                Done
              </button>
            </div>
          </div>
        )}
      </motion.div>
    </motion.div>
  );
};
