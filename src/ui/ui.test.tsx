import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Alert, Badge, Button, Input, ProgressBar, Skeleton } from './index';

describe('Button', () => {
  it('renders children and fires onClick', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Save</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('is disabled and swallows clicks while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading onClick={onClick}>
        Go
      </Button>,
    );
    const btn = screen.getByRole('button', { name: 'Go' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('applies the variant styling', () => {
    render(<Button variant="danger">Delete</Button>);
    expect(screen.getByRole('button', { name: 'Delete' }).className).toContain('bg-red-600');
  });
});

describe('Input', () => {
  it('associates the label with the control', () => {
    render(<Input id="email" label="Email" />);
    expect(screen.getByLabelText('Email').getAttribute('id')).toBe('email');
  });

  it('shows an error message and marks the control invalid', () => {
    render(<Input id="pw" label="Password" error="Too short" />);
    expect(screen.getByText('Too short')).toBeTruthy();
    expect(screen.getByLabelText('Password').getAttribute('aria-invalid')).toBe('true');
  });
});

describe('Badge', () => {
  it('renders a tone', () => {
    render(<Badge tone="success">Synced</Badge>);
    expect(screen.getByText('Synced').className).toContain('emerald');
  });
});

describe('ProgressBar', () => {
  it('clamps out-of-range values and exposes aria-valuenow', () => {
    const { rerender } = render(<ProgressBar value={150} aria-label="p" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('100');
    rerender(<ProgressBar value={-20} aria-label="p" />);
    expect(screen.getByRole('progressbar').getAttribute('aria-valuenow')).toBe('0');
  });
});

describe('Skeleton + Alert', () => {
  it('Skeleton is decorative (aria-hidden)', () => {
    const { container } = render(<Skeleton className="h-4 w-8" />);
    expect((container.firstChild as HTMLElement).getAttribute('aria-hidden')).toBe('true');
  });

  it('Alert with error tone has role=alert', () => {
    render(<Alert tone="error">Nope</Alert>);
    expect(screen.getByRole('alert').textContent).toContain('Nope');
  });
});
