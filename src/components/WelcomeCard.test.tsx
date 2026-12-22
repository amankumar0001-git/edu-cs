import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WelcomeCard } from './WelcomeCard';

describe('WelcomeCard', () => {
  it('greets the learner and explains a first step and how to return', () => {
    render(<WelcomeCard onDismiss={vi.fn()} />);
    expect(screen.getByText(/welcome to lattice/i)).toBeTruthy();
    expect(screen.getByText(/read one idea, try a short example, then check your answer/i)).toBeTruthy();
    expect(screen.getByText(/use the flag on any lesson/i)).toBeTruthy();
  });

  it('fires onDismiss when the close button is clicked', () => {
    const onDismiss = vi.fn();
    render(<WelcomeCard onDismiss={onDismiss} />);
    fireEvent.click(screen.getByRole('button', { name: /dismiss welcome/i }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('offers a single clear first step when a subject is provided', () => {
    const onStart = vi.fn();
    render(
      <WelcomeCard firstSubjectTitle="Introduction to Programming" onStart={onStart} onDismiss={vi.fn()} />,
    );
    expect(screen.getByText(/begin with introduction to programming/i)).toBeTruthy();
    const start = screen.getByRole('button', { name: /start first lesson/i });
    fireEvent.click(start);
    expect(onStart).toHaveBeenCalledTimes(1);
  });

  it('does not render a start button without a subject', () => {
    render(<WelcomeCard onDismiss={vi.fn()} />);
    expect(screen.queryByRole('button', { name: /start first lesson/i })).toBeNull();
  });
});
