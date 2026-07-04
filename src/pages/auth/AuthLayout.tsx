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
        <div className="absolute -right-16 -top-16 w-72 h-72 bg-blue-600/30 blur-3xl rounded-full" />
        <div className="absolute -left-10 bottom-10 w-52 h-52 bg-emerald-500/20 blur-3xl rounded-full" />

        <Link to="/" className="relative flex items-center gap-3" aria-label="Lattice — home">
          <span className="grid h-10 w-10 place-items-center rounded-lg bg-white/10">
            <LogoMark size={24} className="text-white" />
          </span>
          <div>
            <p className="text-sm font-black tracking-tight">Lattice</p>
            <p className="text-[10px] font-mono uppercase tracking-widest text-white/40">
              Structure your mastery
            </p>
          </div>
        </Link>

        <div className="relative">
          <p className="text-[10px] font-black uppercase tracking-widest text-blue-300/80">
            A complete CS education, sequenced
          </p>
          <h2 className="mt-3 text-4xl font-black tracking-tight leading-[1.1]">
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
                <span className="text-blue-300">{item.icon}</span>
                {item.label}
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-[11px] text-white/30 font-mono">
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
            <LogoMark size={28} className="text-ink" />
            <p className="text-lg font-black tracking-tight">Lattice</p>
          </Link>

          <p className="text-[10px] font-black uppercase tracking-widest text-accent">
            {eyebrow}
          </p>
          <h1 className="mt-2 text-3xl font-black tracking-tight">{title}</h1>
          <p className="mt-2 text-sm text-ink-muted">{subtitle}</p>

          <div className="mt-8">{children}</div>

          {footer && <div className="mt-6 text-sm text-ink-muted">{footer}</div>}
        </motion.div>
      </div>
    </div>
  );
};
