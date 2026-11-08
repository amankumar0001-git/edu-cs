import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { renderExcerpt } from './excerpt';

const html = (excerpt: string): string =>
  renderToStaticMarkup(<>{renderExcerpt(excerpt, 'k')}</>);

const MARK_OPEN = '<mark class="rounded-sm bg-accent-soft px-0.5 text-accent-soft-fg">';

describe('renderExcerpt', () => {
  it('wraps ts_headline <mark> segments in highlighted elements', () => {
    expect(html('learn <mark>arrays</mark> today')).toBe(
      `<span>learn </span>${MARK_OPEN}arrays</mark><span> today</span>`,
    );
  });

  it('handles multiple marked segments in one excerpt', () => {
    expect(html('<mark>a</mark> and <mark>b</mark>')).toBe(
      `${MARK_OPEN}a</mark><span> and </span>${MARK_OPEN}b</mark>`,
    );
  });

  it('decodes the HTML entities ts_headline leaves behind (React re-escapes for display)', () => {
    // Renders on screen as: a & b <c> "d"
    expect(html('a &amp; b &lt;c&gt; &quot;d&quot;')).toBe(
      '<span>a &amp; b &lt;c&gt; &quot;d&quot;</span>',
    );
  });

  it('never interprets HTML from the excerpt itself (XSS)', () => {
    // Markup injected via admin-editable content must stay inert, escaped text.
    expect(html('x <script>alert(1)</script> <img src=x onerror=alert(2)> y')).toBe(
      '<span>x &lt;script&gt;alert(1)&lt;/script&gt; &lt;img src=x onerror=alert(2)&gt; y</span>',
    );
  });

  it('returns plain text when nothing is marked', () => {
    expect(html('nothing matched')).toBe('<span>nothing matched</span>');
  });
});
