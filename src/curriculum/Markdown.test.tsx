import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Markdown } from './Markdown';

describe('Markdown', () => {
  it('renders safe Markdown links as external links', () => {
    render(<Markdown text="Read [the guide](https://example.com/guide)." />);

    expect(screen.getByRole('link', { name: 'the guide' }).getAttribute('href')).toBe(
      'https://example.com/guide',
    );
  });

  it('does not render dangerous Markdown links as anchors', () => {
    render(<Markdown text="Read [this](javascript:alert(1))." />);

    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.getByText('this')).not.toBeNull();
  });
});
