import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { useNavigate } from 'react-router-dom';
import { X, Loader2, Check, XCircle, RefreshCw, Sparkles, Target } from 'lucide-react';
import { generateQuiz, type QuizQuestion } from '../api';
import { useProgressActions } from '../context/AppDataContext';
import { useModalA11y } from '../components/useModalA11y';

type Status = 'loading' | 'active' | 'done' | 'error';

/** Pull a human message out of an ApiError ("API error 429: {json}"). */
const parseError = (err: unknown): string => {
  const raw = err instanceof Error ? err.message : '';
  const m = raw.match(/API error (\d+): (.+)$/s);
  if (!m) return 'The quiz generator is unavailable right now. Please try again.';
  try {
    const parsed = JSON.parse(m[2]);
    const detail = parsed?.detail;
    if (typeof detail === 'string') return detail;
  } catch {
    /* fall through */
  }
  return 'The quiz generator is unavailable right now. Please try again.';
};

const PASS_THRESHOLD = 0.7;

export const QuizSession: React.FC<{
  subjectSlug: string;
  subjectTitle: string;
  topicIds: number[];
  onClose: () => void;
}> = ({ subjectSlug, subjectTitle, topicIds, onClose }) => {
  const { recordQuiz, addWeakTopics } = useProgressActions();
  const navigate = useNavigate();
  const reduce = useReducedMotion();
  const panelRef = useRef<HTMLDivElement>(null);
  useModalA11y(panelRef, onClose);

  const [status, setStatus] = useState<Status>('loading');
  const [errorMsg, setErrorMsg] = useState('');
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<number | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const cancelledRef = useRef(false);

  const load = useCallback(async () => {
    setStatus('loading');
    setErrorMsg('');
    setQuestions([]);
    setIdx(0);
    setSelected(null);
    setAnswers([]);
    try {
      const qs = await generateQuiz({ subject: subjectTitle, count: 5 });
      if (cancelledRef.current) return; // closed while generating
      if (!qs.length) throw new Error('API error 502: {"detail":"no questions"}');
      setQuestions(qs);
      setStatus('active');
    } catch (e) {
      if (cancelledRef.current) return;
      setErrorMsg(parseError(e));
      setStatus('error');
    }
  }, [subjectTitle]);

  useEffect(() => {
    cancelledRef.current = false;
    load();
    return () => {
      cancelledRef.current = true;
    };
  }, [load]);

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

  const sendToRevision = () => {
    addWeakTopics(topicIds);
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

        {status === 'loading' && (
          <div className="flex flex-col items-center gap-3 py-16 text-ink-muted">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="text-sm">Generating your quiz…</p>
          </div>
        )}

        {status === 'error' && (
          <div className="py-12 text-center">
            <p className="text-sm text-amber-700 dark:text-amber-400">{errorMsg}</p>
            <button type="button" onClick={load} className="mt-4 inline-flex items-center gap-2 rounded-xl bg-contrast px-4 py-2 text-sm font-semibold text-contrast-fg shadow-card transition-all hover:bg-accent hover:text-accent-fg hover:shadow-glow">
              <RefreshCw className="h-4 w-4" /> Try again
            </button>
          </div>
        )}

        {status === 'active' && question && (
          <div className="mt-4">
            <div className="flex items-center justify-between font-mono text-xs font-medium text-ink-subtle">
              <span>Question {idx + 1} of {questions.length}</span>
              <span>{correctCount} correct</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-muted ring-1 ring-inset ring-subtle/60">
              <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-[width] duration-500 ease-out" style={{ width: `${((idx + (answered ? 1 : 0)) / questions.length) * 100}%` }} />
            </div>

            <h3 className="mt-4 font-display text-lg font-semibold leading-snug text-ink">{question.question}</h3>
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

            {answered && question.explanation && (
              <p className="mt-3 rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink-muted">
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

            <div className="mt-6 flex flex-col gap-2">
              {pct < PASS_THRESHOLD * 100 && topicIds.length > 0 && (
                <button type="button" onClick={sendToRevision} className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white shadow-card transition-all hover:-translate-y-0.5 hover:bg-amber-600">
                  <Target className="h-4 w-4" /> Add this subject to revision
                </button>
              )}
              <button type="button" onClick={load} className="inline-flex items-center justify-center gap-2 rounded-xl border border-strong bg-card px-4 py-2.5 text-sm font-semibold text-ink shadow-card transition-colors hover:border-accent hover:text-accent">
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
