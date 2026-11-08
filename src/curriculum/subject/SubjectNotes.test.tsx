import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SubjectNotes } from './SubjectNotes';

describe('SubjectNotes (M1)', () => {
  it('commits the draft on blur when it changed', () => {
    const onSetNote = vi.fn();
    render(<SubjectNotes slug="os" note="old" onSetNote={onSetNote} />);
    const ta = screen.getByRole('textbox');
    fireEvent.change(ta, { target: { value: 'new note' } });
    fireEvent.blur(ta);
    expect(onSetNote).toHaveBeenCalledWith('new note');
  });

  it('does NOT commit on blur when unchanged', () => {
    const onSetNote = vi.fn();
    render(<SubjectNotes slug="os" note="same" onSetNote={onSetNote} />);
    fireEvent.blur(screen.getByRole('textbox'));
    expect(onSetNote).not.toHaveBeenCalled();
  });

  it('flushes an unsaved draft on unmount (the Escape-close path)', () => {
    const onSetNote = vi.fn();
    const { unmount } = render(<SubjectNotes slug="os" note="old" onSetNote={onSetNote} />);
    fireEvent.change(screen.getByRole('textbox'), { target: { value: 'unsaved edit' } });
    // No blur — the drawer unmounts (e.g. via Escape) with the edit pending.
    unmount();
    expect(onSetNote).toHaveBeenCalledWith('unsaved edit');
  });

  it('does not flush on unmount when nothing changed', () => {
    const onSetNote = vi.fn();
    const { unmount } = render(<SubjectNotes slug="os" note="clean" onSetNote={onSetNote} />);
    unmount();
    expect(onSetNote).not.toHaveBeenCalled();
  });
});
