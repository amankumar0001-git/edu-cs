import React, { useState } from 'react';
import { Mail, MessageSquare, Send } from 'lucide-react';
import { usePageTitle } from '../../hooks/usePageTitle';

// Replace with your real support address before launch.
const CONTACT_EMAIL = 'hello@lattice.example.com';

const inputClass =
  'w-full rounded-xl border border-subtle bg-muted px-4 py-3 text-sm text-ink outline-none transition-shadow placeholder:text-ink-subtle focus:border-accent/50 focus:ring-2 focus:ring-accent/25';

export const Contact: React.FC = () => {
  usePageTitle('Contact');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Lattice enquiry from ${name || 'a learner'}`);
    const body = encodeURIComponent(`${message}\n\n— ${name}${email ? ` (${email})` : ''}`);
    window.location.href = `mailto:${CONTACT_EMAIL}?subject=${subject}&body=${body}`;
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-14 md:px-6 md:py-20">
      <div className="grid gap-10 md:grid-cols-[1fr_1.1fr] md:gap-16">
        <div>
          <h1 className="text-4xl font-black tracking-tight text-ink">Get in touch</h1>
          <p className="mt-3 text-lg text-ink-muted">
            Questions, feedback, or a bug to report? We'd love to hear from you.
          </p>

          <div className="mt-8 space-y-4">
            <a
              href={`mailto:${CONTACT_EMAIL}`}
              className="flex items-start gap-3 rounded-2xl border border-subtle bg-card p-4 transition-colors hover:border-strong"
            >
              <span className="mt-0.5 grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent-soft-fg">
                <Mail className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-bold text-ink">Email us</span>
                <span className="block text-sm text-ink-muted">{CONTACT_EMAIL}</span>
              </span>
            </a>
            <div className="flex items-start gap-3 rounded-2xl border border-subtle bg-card p-4">
              <span className="mt-0.5 grid h-9 w-9 place-items-center rounded-full bg-accent-soft text-accent-soft-fg">
                <MessageSquare className="h-4 w-4" />
              </span>
              <span>
                <span className="block text-sm font-bold text-ink">Response time</span>
                <span className="block text-sm text-ink-muted">We usually reply within a couple of days.</span>
              </span>
            </div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="rounded-3xl border border-subtle bg-card p-6 md:p-8">
          <div className="flex flex-col gap-4">
            <div>
              <label htmlFor="contact-name" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
                Name
              </label>
              <input
                id="contact-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className={`mt-1.5 ${inputClass}`}
                placeholder="Ada Lovelace"
              />
            </div>
            <div>
              <label htmlFor="contact-email" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
                Email
              </label>
              <input
                id="contact-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className={`mt-1.5 ${inputClass}`}
                placeholder="you@example.com"
              />
            </div>
            <div>
              <label htmlFor="contact-message" className="text-[11px] font-black uppercase tracking-widest text-ink-muted">
                Message
              </label>
              <textarea
                id="contact-message"
                required
                rows={5}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className={`mt-1.5 resize-y ${inputClass}`}
                placeholder="How can we help?"
              />
            </div>
            <button
              type="submit"
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-contrast px-4 py-3 text-sm font-bold text-contrast-fg transition-colors hover:bg-accent hover:text-accent-fg"
            >
              <Send className="h-4 w-4" /> Send message
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
