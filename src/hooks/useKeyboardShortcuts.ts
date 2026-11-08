import { useEffect } from 'react';

/**
 * Attaches a document-level keydown listener for Vim-style navigation shortcuts
 * (L5). The listener is a no-op when focus is inside a text input/textarea/select
 * so shortcuts don't interfere with typing.
 *
 * Shortcuts (all fire only when no modifier key is held):
 *   ?        → open keyboard shortcut help overlay (calls onHelp)
 *   /        → jump focus to the search / command palette (calls onSearch)
 *   g d      → navigate to Dashboard
 *   g c      → navigate to Curriculum
 *   g p      → navigate to Plan
 *   g r      → navigate to Revision
 *   g i      → navigate to Insights
 *
 * The "g" prefix sequences use a 1 200 ms window to capture the second key.
 */
export type KeyboardShortcutHandlers = {
  onHelp?: () => void;
  onSearch?: () => void;
  onNavigate?: (to: string) => void;
};

const G_SEQUENCE_TIMEOUT_MS = 1_200;

const G_ROUTES: Record<string, string> = {
  d: '/app/dashboard',
  c: '/app/curriculum',
  p: '/app/plan',
  r: '/app/revise',
  i: '/app/insights',
};

/** Returns true when the currently focused element is a text-entry control. */
function isTyping(): boolean {
  const tag = (document.activeElement?.tagName ?? '').toLowerCase();
  const role = (document.activeElement as HTMLElement | null)?.getAttribute('role') ?? '';
  return (
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    role === 'textbox' ||
    (document.activeElement as HTMLElement | null)?.isContentEditable === true
  );
}

export function useKeyboardShortcuts({
  onHelp,
  onSearch,
  onNavigate,
}: KeyboardShortcutHandlers) {
  useEffect(() => {
    let gPending = false;
    let gTimer: number | null = null;

    const clearG = () => {
      gPending = false;
      if (gTimer !== null) {
        window.clearTimeout(gTimer);
        gTimer = null;
      }
    };

    const onKey = (e: KeyboardEvent) => {
      // Never fire during text input or with any modifier held (except Shift for '?').
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (isTyping()) return;

      // --- g-prefix sequence ---
      if (gPending) {
        clearG();
        const route = G_ROUTES[e.key];
        if (route) {
          e.preventDefault();
          onNavigate?.(route);
        }
        return;
      }

      switch (e.key) {
        case '?':
          e.preventDefault();
          onHelp?.();
          break;

        case '/':
          e.preventDefault();
          onSearch?.();
          break;

        case 'g':
          e.preventDefault();
          gPending = true;
          gTimer = window.setTimeout(clearG, G_SEQUENCE_TIMEOUT_MS);
          break;

        default:
          break;
      }
    };

    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
      clearG();
    };
  }, [onHelp, onSearch, onNavigate]);
}
