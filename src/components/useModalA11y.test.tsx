import React, { useRef } from 'react';
import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useModalA11y } from './useModalA11y';

const ModalHarness: React.FC<{ active: boolean }> = ({ active }) => {
  const ref = useRef<HTMLDivElement>(null);
  useModalA11y(ref, vi.fn(), active);
  return <div ref={ref} />;
};

describe('useModalA11y', () => {
  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('only locks page scrolling while its modal is active', () => {
    const { rerender, unmount } = render(<ModalHarness active={false} />);

    expect(document.body.style.overflow).toBe('');

    rerender(<ModalHarness active />);
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<ModalHarness active={false} />);
    expect(document.body.style.overflow).toBe('');

    unmount();
  });
});
