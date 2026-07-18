import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { render, screen } from '@testing-library/react';
import { Sparkles } from 'lucide-react';
import { describe, expect, it } from 'vitest';
import { EmptyState } from './EmptyState';

const renderWithRouter = (ui: React.ReactElement) =>
  render(<MemoryRouter>{ui}</MemoryRouter>);

describe('EmptyState', () => {
  it('renders heading and body', () => {
    renderWithRouter(
      <EmptyState icon={<Sparkles />} heading="Nothing here yet" body="Come back soon." />,
    );
    expect(screen.getByText('Nothing here yet')).toBeTruthy();
    expect(screen.getByText('Come back soon.')).toBeTruthy();
  });

  it('renders a CTA link pointing at the given route', () => {
    renderWithRouter(
      <EmptyState
        icon={<Sparkles />}
        heading="Start here"
        body="Go explore."
        cta={{ label: 'Explore subjects', to: '/app/curriculum' }}
      />,
    );
    const link = screen.getByRole('link', { name: /explore subjects/i });
    expect(link.getAttribute('href')).toBe('/app/curriculum');
  });

  it('omits the CTA when none is provided', () => {
    renderWithRouter(<EmptyState icon={<Sparkles />} heading="Quiet" body="No action." />);
    expect(screen.queryByRole('link')).toBeNull();
  });
});
