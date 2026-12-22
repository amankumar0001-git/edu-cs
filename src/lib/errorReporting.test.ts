import { expect, it, vi } from 'vitest';
import { reportError } from './errorReporting';

it('excludes arbitrary errors and context from the browser console', () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  try {
    reportError(new Error('synthetic content'), { kind: 'unhandledrejection', note: 'example' });
    expect(log.mock.calls).toEqual([['[lattice] async error']]);
  } finally {
    log.mockRestore();
  }
});
