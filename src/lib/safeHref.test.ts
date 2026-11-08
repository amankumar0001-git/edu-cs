import { describe, expect, it } from 'vitest';
import { safeHref } from './safeHref';

describe('safeHref', () => {
  it('allows http/https/mailto', () => {
    expect(safeHref('https://example.com')).toBe('https://example.com');
    expect(safeHref('http://example.com/x')).toBe('http://example.com/x');
    expect(safeHref('mailto:a@b.com')).toBe('mailto:a@b.com');
  });

  it('blocks dangerous schemes', () => {
    expect(safeHref('javascript:alert(1)')).toBeUndefined();
    // eslint-disable-next-line no-script-url
    expect(safeHref('JavaScript:alert(1)')).toBeUndefined();
    expect(safeHref('data:text/html,<script>')).toBeUndefined();
    expect(safeHref('vbscript:msgbox')).toBeUndefined();
  });

  it('handles empty / invalid input', () => {
    expect(safeHref(null)).toBeUndefined();
    expect(safeHref(undefined)).toBeUndefined();
    expect(safeHref('')).toBeUndefined();
  });
});
