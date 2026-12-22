import React, { useEffect, useRef, useState } from 'react';
import { Loader2, Send, Sparkles } from 'lucide-react';
import { ApiError, generateAIResponse } from '../api';
import { useAuth } from '../context/AuthContext';
import { Markdown } from './Markdown';
import { openingExample, recallCard } from './localPractice';

const prompts = [
  ['Explain simply', 'Explain the main idea in everyday language. What problem does it solve?'],
  ['Worked example', 'Show me a tiny worked example. Pause before the final step so I can predict it.'],
  ['Give me a hint', 'Set one beginner exercise and give me a hint without the answer.'],
  ['Check my thinking', 'What is an easy mistake to make here? Give me two examples to compare.'],
];

const privateDetails = /\b[^\s@]{1,64}@[^\s@]{1,128}\.[a-z]{2,}\b|(?:\+?\d[ .()-]?){10,15}|\b(?:password|passcode|api[_ -]?key|access[_ -]?token)\s*(?:is\s+|[:=])\s*\S+/i;

type Props = {
  context: string;
  subjectSlug?: string;
  topicId?: number;
  topicTitle?: string;
  notes?: string | null;
};

export function AiTutorPanel(props: Props) {
  const { isGuest, user } = useAuth();
  // Replacing the panel also cancels old work on account or lesson changes.
  return <Tutor key={[user?.id, isGuest, props.subjectSlug, props.topicId, props.topicTitle, props.context].join('/')}
    {...props} localOnly={isGuest || !user} />;
}

function Tutor({ context, subjectSlug, topicId, topicTitle, notes, localOnly }: Props & { localOnly: boolean }) {
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revealed, setRevealed] = useState(false);
  const [hint, setHint] = useState(false);
  const input = useRef<HTMLTextAreaElement>(null);
  const pending = useRef<AbortController | null>(null);
  const card = recallCard(notes || '');
  const example = openingExample(subjectSlug, topicTitle);

  useEffect(() => () => {
    pending.current?.abort();
    pending.current = null;
  }, []);

  function cancel() {
    pending.current?.abort();
    pending.current = null;
    setBusy(false);
    setError('');
  }

  function edit(value: string) {
    setPrompt(value);
    setAnswer('');
    setError('');
  }

  async function ask() {
    const question = prompt.trim();
    if (!question || pending.current || localOnly) return;
    if (privateDetails.test(question)) {
      setError('Please remove contact details or secrets before sending.');
      return;
    }
    if (!navigator.onLine) {
      setError('You’re offline. Try the practice question here, or retry when connected.');
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setError('');
    setAnswer('');
    const timer = window.setTimeout(() => controller.abort(), 35_000);
    try {
      const result = await generateAIResponse(question, { subjectSlug, topicId }, controller.signal);
      if (pending.current === controller && !controller.signal.aborted) setAnswer(result);
    } catch (err) {
      if (pending.current !== controller) return;
      const status = err instanceof ApiError ? err.status : 0;
      setError(status === 429 ? 'You’ve reached a usage limit. Try local practice while you wait.'
        : status === 422 ? 'Shorten your question and remove personal details before sending.'
        : status === 404 ? 'This lesson changed. Reopen the subject to refresh it.'
        : 'AI is unavailable right now. Your question is still here. Try the practice below or retry.');
    } finally {
      window.clearTimeout(timer);
      if (pending.current === controller) {
        pending.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section aria-label="Study help" className="min-w-0 rounded-2xl border border-accent/20 bg-accent-soft/50 p-4 shadow-card [overflow-wrap:anywhere]">
      <h3 className="flex items-center gap-2 font-semibold text-ink">
        <Sparkles aria-hidden className="h-4 w-4 text-accent" /> {localOnly ? 'Practice on this device' : 'Ask the AI tutor'}
      </h3>
      {!localOnly && (
        <form className="mt-3 space-y-3" onSubmit={event => { event.preventDefault(); void ask(); }}>
          <div className="flex flex-wrap gap-2">
            {prompts.map(([label, text]) => (
              <button key={label} type="button" disabled={busy}
                onClick={() => { edit(text); input.current?.focus(); }}
                className="rounded-full border border-accent/25 bg-card px-3 py-2 text-xs font-semibold text-accent hover:bg-accent hover:text-accent-fg disabled:opacity-50">
                {label}
              </button>
            ))}
          </div>
          <textarea ref={input} rows={3} maxLength={1600} value={prompt} readOnly={busy}
            aria-label="Ask the AI tutor" autoComplete="off"
            placeholder="What made you pause? Try a question or choose a starter above."
            onChange={event => edit(event.target.value)}
            className="block w-full rounded-xl border border-accent/30 bg-card p-3 text-sm text-ink placeholder:text-ink-muted focus:border-accent focus:ring-2 focus:ring-accent/20" />
          <p className="text-xs leading-relaxed text-ink-muted">
            Sending shares this question and {topicId ? 'a short part of the public lesson' : 'the public subject title'} with Groq. Lattice keeps this exchange only while the panel is open. AI can make mistakes.
          </p>
          <p className="text-xs font-semibold leading-relaxed text-ink">Please avoid sharing passwords, phone numbers or private personal information with the AI tutor.</p>
          <div className="flex flex-wrap items-center gap-2">
            {busy ? (
              <>
                <p role="status" className="flex items-center gap-2 text-sm text-ink"><Loader2 aria-hidden className="h-4 w-4 animate-spin" /> Thinking…</p>
                <button type="button" onClick={cancel} className="px-3 py-2 text-sm font-semibold text-ink underline">Cancel</button>
              </>
            ) : (
              <button type="submit" disabled={!prompt.trim()}
                className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-contrast px-4 text-sm font-semibold text-contrast-fg disabled:opacity-50">
                <Send aria-hidden className="h-4 w-4" /> {error && !privateDetails.test(prompt) ? 'Try again' : 'Send to AI'}
              </button>
            )}
            {(prompt || answer) && (
              <button type="button" onClick={() => { cancel(); edit(''); input.current?.focus(); }}
                className="px-2 py-2 text-xs font-semibold text-ink underline">Clear chat</button>
            )}
          </div>
          {error && <p role="alert" className="text-sm font-medium text-amber-800 dark:text-amber-300">{error}</p>}
          {answer && (
            <div aria-live="polite" className="min-w-0 rounded-xl border border-subtle bg-card p-3 text-sm leading-relaxed text-ink">
              <Markdown text={answer} />
              <p className="mt-3 text-xs text-ink-muted">Each question starts fresh. Clearing removes this exchange from the screen.</p>
            </div>
          )}
        </form>
      )}
      {localOnly && <p className="mt-2 text-sm text-ink-muted">Guest practice uses lesson material on this device. Sign in for optional AI help.</p>}
      <div className="mt-4 rounded-xl border border-subtle bg-card p-3 text-sm text-ink">
        <p className="font-semibold">{example ? 'Predict the next step' : card.term ? 'Can you fill the gap?' : 'A quick self-check'}</p>
        {example && <p className="mt-2 leading-relaxed">{example.setup}</p>}
        <p className="mt-2 leading-relaxed">{example?.question || card.challenge}</p>
        {example && !revealed && (
          <div>
            <button type="button" aria-expanded={hint} onClick={() => setHint(!hint)}
              className="mt-1 min-h-10 text-sm font-semibold text-accent underline">
              {hint ? 'Hide hint' : 'Show a hint'}
            </button>
            {hint && <p className="leading-relaxed">{example.hint}</p>}
          </div>
        )}
        <button type="button" aria-expanded={revealed} onClick={() => setRevealed(!revealed)}
          className="mt-1 min-h-10 text-sm font-semibold text-accent underline">
          {revealed ? 'Hide explanation' : 'Check with the lesson'}
        </button>
        {revealed && (
          <div className="mt-1 space-y-2">
            {!example && card.term && <strong>{card.term}</strong>}
            <p>{example?.answer || card.excerpt || context}</p>
            <p className="text-ink-muted">Try changing one detail. What changes in your answer, and why?</p>
          </div>
        )}
        <p className="mt-1 text-xs text-ink-muted">From your lesson · Works offline</p>
      </div>
    </section>
  );
}
