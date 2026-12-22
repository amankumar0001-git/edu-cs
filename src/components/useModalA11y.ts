import { RefObject, useEffect, useRef } from 'react';

const FOCUSABLE =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

// A quiz sits above the subject drawer. Only the topmost dialog may handle
// keyboard events, and the last one to unmount releases the scroll lock.
const stack: symbol[] = [];
let savedOverflow = '';

/**
 * Accessible modal/drawer behaviour: initial focus, focus trap, Escape to close,
 * body-scroll lock, and focus restore to the trigger on close.
 */
export function useModalA11y(
  containerRef: RefObject<HTMLElement | null>,
  onClose: () => void,
  active = true,
) {
  // Re-rendering a controlled form must not steal focus from the active field.
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; }, [onClose]);
  useEffect(() => {
    if (!active) return undefined;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const owner = Symbol();
    if (!stack.length) savedOverflow = document.body.style.overflow;
    stack.push(owner);
    document.body.style.overflow = 'hidden';

    const focusables = (): HTMLElement[] => {
      const el = containerRef.current;
      if (!el) return [];
      return Array.from(el.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (n) => n.offsetParent !== null,
      );
    };

    // Defer initial focus until the element is in the DOM.
    const focusTimer = window.setTimeout(() => {
      if (stack.at(-1) !== owner) return;
      const items = focusables();
      (items[0] ?? containerRef.current)?.focus?.();
    }, 0);

    const onKey = (e: KeyboardEvent) => {
      if (stack.at(-1) !== owner) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        close.current();
        return;
      }
      if (e.key === 'Tab') {
        const items = focusables();
        if (items.length === 0) {
          e.preventDefault();
          containerRef.current?.focus();
          return;
        }
        const first = items[0];
        const last = items[items.length - 1];
        if (!items.includes(document.activeElement as HTMLElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);

    return () => {
      window.clearTimeout(focusTimer);
      document.removeEventListener('keydown', onKey, true);
      const index = stack.indexOf(owner);
      const top = index === stack.length - 1;
      if (index !== -1) stack.splice(index, 1);
      if (!stack.length) document.body.style.overflow = savedOverflow;
      if (top && previouslyFocused?.isConnected) previouslyFocused.focus();
    };
  }, [active, containerRef]);
}
