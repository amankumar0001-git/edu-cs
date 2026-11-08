import React, { useState, useRef, useEffect } from 'react';
import { Sparkles, Loader2, Send } from 'lucide-react';
import { generateAIResponse } from '../api';
import { Markdown } from './Markdown';

const QUICK_PROMPTS = [
  { label: 'Explain simply', build: (t: string) => `Explain "${t}" in simple terms with an intuitive analogy.` },
  { label: 'Quiz me', build: (t: string) => `Ask me 3 progressively harder questions about "${t}" to test my understanding.` },
  { label: 'Common mistakes', build: (t: string) => `What are the most common mistakes or misconceptions students have about "${t}"?` },
  { label: 'Worked example', build: (t: string) => `Walk through one concrete worked example that illustrates "${t}".` },
];

const parseAiErrorMessage = (message: string): string => {
  const match = message.match(/API error \d+: (.+)$/);
  if (!match) return message;

  const payload = match[1];
  try {
    const parsed: unknown = JSON.parse(payload);
    if (typeof parsed === 'object' && parsed !== null) {
      const obj = parsed as Record<string, unknown>;
      if (typeof obj['detail'] === 'string') return obj['detail'];
      if (typeof obj['message'] === 'string') return obj['message'];
    }
  } catch {
    return payload;
  }

  return payload;
};

export const AiTutorPanel: React.FC<{ context: string }> = ({ context }) => {
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 128)}px`;
    }
  }, [prompt]);

  const ask = async (text: string) => {
    if (!text.trim()) return;
    setBusy(true);
    setError(null);
    setAnswer(null);
    try {
      const res = await generateAIResponse(
        `You are a concise CS/AI/robotics tutor. Context: ${context}. ${text}`,
      );
      setAnswer(res);
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      const detail = parseAiErrorMessage(message);
      setError(
        detail.includes('configured Groq API key') || detail.includes('AI service not configured')
          ? detail
          : 'The AI tutor is temporarily unavailable. Please try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-2xl border border-accent/20 bg-accent-soft/50 p-4 shadow-card">
      <div className="flex items-center gap-2 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-accent">
        <Sparkles className="w-3.5 h-3.5" /> AI Tutor
      </div>

      <div className="mt-3 flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((q) => (
          <button
            key={q.label}
            type="button"
            disabled={busy}
            onClick={() => ask(q.build(context))}
            className="rounded-full border border-accent/20 bg-card px-3 py-2 text-xs font-semibold text-accent shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-fg disabled:opacity-50"
          >
            {q.label}
          </button>
        ))}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const text = prompt;
          setPrompt('');
          ask(text);
        }}
        className="mt-3 flex items-center gap-2"
      >
        <textarea
          ref={textareaRef}
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault();
              const text = prompt;
              if (text.trim()) {
                setPrompt('');
                ask(text);
                if (textareaRef.current) {
                  textareaRef.current.style.height = 'auto';
                }
              }
            }
          }}
          aria-label="Ask the AI tutor"
          placeholder="Ask anything about this topic…"
          className="h-11 flex-1 rounded-xl border border-accent/20 bg-card px-3 text-sm text-ink outline-none transition-all duration-200 placeholder:text-ink-subtle focus:border-accent focus:ring-4 focus:ring-accent/15"
        />
        <button
          type="submit"
          disabled={busy || !prompt.trim()}
          aria-label="Send question"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-contrast text-contrast-fg shadow-card transition-all hover:bg-accent hover:text-accent-fg disabled:opacity-50"
        >
          {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
        </button>
      </form>

      {error && <p className="mt-3 text-sm text-amber-700 dark:text-amber-400">{error}</p>}
      {answer && (
        <Markdown
          text={answer}
          className="mt-3 rounded-xl border border-accent-soft bg-card p-3 text-sm leading-relaxed text-ink"
        />
      )}
    </div>
  );
};
