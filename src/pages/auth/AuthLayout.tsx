import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { GraduationCap, Compass, Sparkles } from 'lucide-react';
import { LogoMark } from '../../components/Logo';
import { ThemeToggle } from '../../components/ThemeToggle';

const highlights = [
  { icon: <Compass className="w-4 h-4" />, label: 'Prerequisite-ordered path' },
  { icon: <GraduationCap className="w-4 h-4" />, label: 'Foundations → Core CS → AI/ML & Robotics' },
  { icon: <Sparkles className="w-4 h-4" />, label: 'AI tutor on every topic' },
];

export const AuthLayout: React.FC<{
  eyebrow: string;
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}> = ({ eyebrow, title, subtitle, children, footer }) => {
  return (
    <div className="min-h-screen bg-surface text-ink font-sans grid lg:grid-cols-2">
      {/* Brand / hero panel — stays dark in both themes. */}
      <div className="relative hidden lg:flex flex-col justify-between overflow-hidden bg-panel text-white p-12">
        <div className="absolute -right-16 -top-16 w-72 h-72 bg-indigo-500/30 blur-3xl rounded-full" />
        <div className="absolute -left-10 bottom-10 w-52 h-52 bg-violet-500/20 blur-3xl rounded-full" />

        <Link to="/" className="relative flex items-center gap-3" aria-label="Lattice — home">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 ring-1 ring-white/10">
            <LogoMark size={24} className="text-indigo-200" />
          </span>
          <div>
            <p className="font-display text-sm font-semibold tracking-tight">Lattice</p>
            <p className="text-[10px] font-mono uppercase tracking-[0.18em] text-indigo-300/50">
              Structure your mastery
            </p>
          </div>
        </Link>

        <div className="relative">
          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.2em] text-indigo-300/80">
            A complete CS education, sequenced
          </p>
          <h2 className="mt-3 font-display text-4xl font-semibold tracking-tight leading-[1.1]">
            Every topic that matters,<br />in the right order.
          </h2>
          <p className="mt-4 max-w-md text-sm text-white/60 leading-relaxed">
            From the mathematics and programming foundations through algorithms,
            systems, and into machine learning, AI, and robotics — with no critical
            prerequisite skipped.
          </p>

          <div className="mt-8 flex flex-col gap-2">
            {highlights.map((item) => (
              <div
                key={item.label}
                className="inline-flex items-center gap-3 rounded-2xl bg-white/[0.04] border border-white/10 px-4 py-3 text-sm text-white/80"
              >
                <span className="text-indigo-300">{item.icon}</span>
                {item.label}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-white/30 font-mono tracking-[0.08em]">
          Grounded in MIT · Stanford · CMU · Berkeley curricula
        </p>
      </div>

      {/* Form panel */}
      <div className="relative flex items-center justify-center p-6 md:p-12">
        <div className="absolute right-4 top-4 md:right-6 md:top-6">
          <ThemeToggle />
        </div>
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
          className="w-full max-w-md"
        >
          <Link to="/" className="lg:hidden mb-8 flex items-center gap-2.5 text-ink" aria-label="Lattice — home">
            <span className="grid h-9 w-9 place-items-center rounded-xl border border-subtle bg-card text-accent shadow-card">
              <LogoMark size={22} />
            </span>
            <p className="font-display text-lg font-semibold tracking-tight">Lattice</p>
          </Link>

          <p className="font-mono text-[10px] font-medium uppercase tracking-[0.18em] text-accent">
            {eyebrow}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-6 text-sm text-ink-muted">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
};
