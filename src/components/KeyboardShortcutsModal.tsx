import React from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, motion } from 'motion/react';
import { X } from 'lucide-react';

type ShortcutRow = { keys: string[]; description: string };

const SECTIONS: { heading: string; shortcuts: ShortcutRow[] }[] = [
  {
    heading: 'Global',
    shortcuts: [
      { keys: ['?'], description: 'Show this keyboard shortcut reference' },
      { keys: ['/'], description: 'Open command palette (search)' },
      { keys: ['⌘', 'K'], description: 'Open command palette' },
      { keys: ['Esc'], description: 'Close any open overlay' },
    ],
  },
  {
    heading: 'Navigation',
    shortcuts: [
      { keys: ['g', 'd'], description: 'Go to Dashboard' },
      { keys: ['g', 'c'], description: 'Go to Curriculum' },
      { keys: ['g', 'p'], description: 'Go to Study Planner' },
      { keys: ['g', 'r'], description: 'Go to Revision' },
      { keys: ['g', 'i'], description: 'Go to Insights' },
    ],
  },
];

const Kbd: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <kbd className="inline-flex h-6 min-w-[1.5rem] items-center justify-center rounded-md border border-subtle bg-muted px-1.5 font-mono text-[11px] font-medium text-ink shadow-[inset_0_-1px_0_0_rgba(0,0,0,0.08)]">
    {children}
  </kbd>
);

export const KeyboardShortcutsModal: React.FC<{ open: boolean; onClose: () => void }> = ({
  open,
  onClose,
}) =>
  createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Keyboard shortcuts"
            className="w-full max-w-md overflow-hidden rounded-2xl border border-subtle bg-surface shadow-[0_24px_80px_-8px_rgba(0,0,0,0.4)]"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            transition={{ duration: 0.15, ease: 'easeOut' }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="flex items-center justify-between border-b border-subtle px-5 py-4">
              <h2 className="font-display text-sm font-semibold text-ink">Keyboard shortcuts</h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="rounded-full p-1 text-ink-subtle transition-colors hover:bg-muted hover:text-ink"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Shortcut list */}
            <div className="divide-y divide-subtle/50 overflow-y-auto max-h-[60vh]">
              {SECTIONS.map((section) => (
                <div key={section.heading} className="px-5 py-4">
                  <p className="mb-3 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-ink-subtle">
                    {section.heading}
                  </p>
                  <div className="space-y-2.5">
                    {section.shortcuts.map((row, i) => (
                      <div key={i} className="flex items-center justify-between gap-4">
                        <span className="text-sm text-ink-muted">{row.description}</span>
                        <div className="flex shrink-0 items-center gap-1">
                          {row.keys.map((k, ki) => (
                            <React.Fragment key={ki}>
                              {ki > 0 && <span className="text-[10px] text-ink-subtle">then</span>}
                              <Kbd>{k}</Kbd>
                            </React.Fragment>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="border-t border-subtle px-5 py-3 text-center">
              <span className="text-xs text-ink-subtle">Shortcuts are disabled while typing in inputs</span>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
