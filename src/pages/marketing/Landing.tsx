import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import {
  ArrowRight,
  Bot,
  Brain,
  Check,
  Compass,
  GraduationCap,
  Layers,
  Lock,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { LogoMark } from '../../components/Logo';
import { usePageTitle } from '../../hooks/usePageTitle';

const TRACKS = [
  {
    icon: <Compass className="h-5 w-5" />,
    name: 'Foundations',
    tone: 'text-emerald-600 dark:text-emerald-400',
    desc: 'Programming, calculus, discrete math, linear algebra, and probability — the bedrock.',
  },
  {
    icon: <Layers className="h-5 w-5" />,
    name: 'Core CS',
    tone: 'text-blue-600 dark:text-blue-400',
    desc: 'Data structures, systems, OS, networks, databases, theory, compilers, and distributed systems.',
  },
  {
    icon: <Brain className="h-5 w-5" />,
    name: 'AI / ML',
    tone: 'text-violet-600 dark:text-violet-400',
    desc: 'Classical AI, machine learning, deep learning, NLP, computer vision, and reinforcement learning.',
  },
  {
    icon: <Bot className="h-5 w-5" />,
    name: 'Robotics',
    tone: 'text-amber-600 dark:text-amber-400',
    desc: 'Kinematics, dynamics, control, motion planning, perception, SLAM, and learning-based robotics.',
  },
];

const STEPS = [
  {
    n: '01',
    title: 'Always know your next step',
    desc: 'Every subject sits in order, so you never have to wonder what to learn next — the path is laid out for you.',
  },
  {
    n: '02',
    title: 'Grow into the hard parts',
    desc: "Advanced subjects open up as you're ready for them, so you're always building on solid ground — never in over your head.",
  },
  {
    n: '03',
    title: 'Your progress, remembered',
    desc: "Mark what you've learned, keep your notes, and pick up right where you left off — on any device.",
  },
];

const FEATURES = [
  { icon: <TrendingUp className="h-5 w-5" />, title: 'Topic-level progress', desc: 'Granular tracking that rolls up into subject and track completion.' },
  { icon: <Sparkles className="h-5 w-5" />, title: 'Study help', desc: 'Practice on this device or ask the optional AI tutor for a worked example.' },
  { icon: <RefreshCw className="h-5 w-5" />, title: 'Cloud sync', desc: 'Sign in and sync your progress to continue on another device.' },
  { icon: <GraduationCap className="h-5 w-5" />, title: 'University-grade path', desc: 'Modeled on MIT, Stanford, CMU, Berkeley, and OSSU.' },
];

export const Landing: React.FC = () => {
  usePageTitle();
  const { continueAsGuest } = useAuth();
  const navigate = useNavigate();
  const [shared, setShared] = React.useState(false);
  const [starting, setStarting] = React.useState(false);
  const [failed, setFailed] = React.useState(false);
  async function startLesson() {
    if (starting) return;
    setStarting(true);
    try {
      await continueAsGuest(shared);
      navigate('/app/curriculum/intro-programming');
    } catch {
      setStarting(false);
      setFailed(true);
    }
  }
  return (
  <div>
    {/* Hero */}
    <section className="mx-auto max-w-7xl px-4 pb-8 pt-12 md:px-12 md:pt-20">
      <div className="grid items-center gap-10 lg:grid-cols-[1.1fr_0.9fr]">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-subtle bg-card px-3 py-1 font-mono text-[11px] font-medium uppercase tracking-[0.16em] text-ink-muted shadow-card">
            <LogoMark size={14} className="text-accent" /> Structure your mastery
          </span>
          <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.05] tracking-tight text-ink md:text-6xl">
            Every topic that matters,
            <br />
            <span className="bg-gradient-to-br from-accent to-accent-2 bg-clip-text text-transparent">in the right order.</span>
          </h1>
          <p className="mt-5 max-w-xl text-lg leading-relaxed text-ink-muted">
            Start with a short programming lesson. Try an example, check your understanding and
            build toward computer science, AI and robotics at your own pace.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button" disabled={starting} onClick={startLesson}
              className="inline-flex items-center gap-2 rounded-full bg-contrast px-6 py-3 text-sm font-semibold text-contrast-fg shadow-card transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent hover:text-accent-fg hover:shadow-glow"
            >
              {starting ? 'Opening lesson…' : 'Start first lesson'} <ArrowRight className="h-4 w-4" />
            </button>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 rounded-full border border-strong bg-card px-6 py-3 text-sm font-semibold text-ink-muted shadow-card transition-all duration-200 hover:border-accent hover:text-accent"
            >
              <Compass className="h-4 w-4" /> Sign in
            </Link>
          </div>
          <label className="mt-4 flex min-h-11 items-center gap-2 text-sm font-medium text-ink">
            <input type="checkbox" checked={shared} disabled={starting} onChange={(event) => setShared(event.target.checked)} />
            I'm using a shared device
          </label>
          <p className="text-sm text-ink-muted" aria-live="polite">
            No account required. {shared ? 'Guest progress stays in this tab. Sign out when finished.' : 'Guest progress stays in this browser until you clear it or choose to sync.'}
          </p>
          {failed && <p role="alert">We couldn't open your lesson. Please try again.</p>}
        </div>

        {/* Visual: a miniature lattice with unlock states */}
        <div className="relative overflow-hidden rounded-3xl bg-panel p-8 text-white shadow-pop ring-1 ring-white/10">
          <div className="absolute -right-16 -top-16 h-56 w-56 rounded-full bg-indigo-500/30 blur-3xl" />
          <div className="absolute -bottom-20 left-1/4 h-48 w-48 rounded-full bg-violet-500/20 blur-3xl" />
          <div className="relative flex items-center gap-3">
            <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
              <LogoMark size={26} className="text-indigo-200" />
            </span>
            <div>
              <p className="font-display text-sm font-semibold tracking-tight">Your learning path</p>
              <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-indigo-300/60">Prerequisite lattice</p>
            </div>
          </div>
          <div className="relative mt-6 space-y-2.5">
            {[
              { label: 'Intro to Programming', done: true },
              { label: 'Discrete Mathematics', done: true },
              { label: 'Data Structures & Algorithms', done: false, next: true },
              { label: 'Machine Learning', locked: true },
            ].map((row) => (
              <div
                key={row.label}
                className={`flex items-center gap-3 rounded-2xl border px-4 py-3 text-sm ${
                  row.next
                    ? 'border-indigo-400/40 bg-indigo-500/15 font-semibold text-white'
                    : row.locked
                      ? 'border-white/10 bg-white/[0.03] text-white/40'
                      : 'border-white/10 bg-white/[0.04] text-white/80'
                }`}
              >
                <span
                  className={`grid h-6 w-6 shrink-0 place-items-center rounded-full ${
                    row.done ? 'bg-emerald-500 text-white' : row.next ? 'bg-indigo-500 text-white' : 'bg-white/10 text-white/50'
                  }`}
                >
                  {row.done ? <Check className="h-3.5 w-3.5" /> : row.locked ? <Lock className="h-3 w-3" /> : <ArrowRight className="h-3.5 w-3.5" />}
                </span>
                {row.label}
                {row.next && <span className="ml-auto font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-indigo-300">Next</span>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>

    {/* Tracks */}
    <section className="mx-auto max-w-7xl px-4 py-16 md:px-12">
      <div className="max-w-2xl">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">Four tracks, one sequence</h2>
        <p className="mt-3 text-ink-muted">
          From the mathematics and programming foundations through to machine learning, AI, and robotics — with
          no critical prerequisite skipped.
        </p>
      </div>
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TRACKS.map((t) => (
          <div key={t.name} className="group rounded-2xl border border-subtle bg-card p-6 shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-pop">
            <span className={`inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-muted ring-1 ring-subtle transition-transform duration-200 group-hover:scale-105 ${t.tone}`}>
              {t.icon}
            </span>
            <h3 className="mt-4 font-display text-lg font-semibold tracking-tight text-ink">{t.name}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{t.desc}</p>
          </div>
        ))}
      </div>
    </section>

    {/* How it works */}
    <section className="border-y border-subtle bg-muted/40">
      <div className="mx-auto max-w-7xl px-4 py-16 md:px-12">
        <h2 className="font-display text-3xl font-semibold tracking-tight text-ink">How prerequisite learning works</h2>
        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {STEPS.map((s) => (
            <div key={s.n} className="rounded-2xl border border-subtle bg-card p-6 shadow-card">
              <span className="bg-gradient-to-br from-accent to-accent-2 bg-clip-text font-mono text-2xl font-semibold text-transparent">{s.n}</span>
              <h3 className="mt-3 font-display text-lg font-semibold tracking-tight text-ink">{s.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>

    {/* Features */}
    <section className="mx-auto max-w-7xl px-4 py-16 md:px-12">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f) => (
          <div key={f.title} className="group rounded-2xl border border-subtle bg-card p-6 shadow-card transition-all duration-200 hover:-translate-y-1 hover:shadow-pop">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl bg-accent-soft text-accent ring-1 ring-accent/20 transition-transform duration-200 group-hover:scale-105">
              {f.icon}
            </span>
            <h3 className="mt-4 font-display text-base font-semibold tracking-tight text-ink">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-muted">{f.desc}</p>
          </div>
        ))}
      </div>
    </section>

    {/* Closing CTA */}
    <section className="mx-auto max-w-7xl px-4 pb-20 md:px-12">
      <div className="relative overflow-hidden rounded-3xl bg-panel px-8 py-14 text-center text-white shadow-pop ring-1 ring-white/10 md:py-20">
        <div className="absolute -left-16 bottom-0 h-56 w-56 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="absolute -right-10 -top-16 h-52 w-52 rounded-full bg-violet-500/20 blur-3xl" />
        <div className="relative mx-auto max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight md:text-4xl">Start where you actually are.</h2>
          <p className="mt-3 text-white/60">
            Pick up the exact next subject you're ready for — and let Lattice keep the order for you.
          </p>
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/signup"
              className="inline-flex items-center gap-2 rounded-full bg-accent px-6 py-3 text-sm font-semibold text-accent-fg shadow-glow transition-all duration-200 hover:-translate-y-0.5 hover:bg-accent-hover"
            >
              Create your free account <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/about"
              className="inline-flex items-center gap-2 rounded-full border border-white/15 px-6 py-3 text-sm font-semibold text-white/80 transition-colors hover:bg-white/5"
            >
              Learn more
            </Link>
          </div>
        </div>
      </div>
    </section>
  </div>
  );
};
