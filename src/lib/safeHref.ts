// Only these URL schemes are safe to render as clickable links. Blocks
// javascript:, data:, vbscript:, etc. from backend-supplied resource URLs.
const SAFE_SCHEMES = new Set(['http:', 'https:', 'mailto:']);

/** Returns the url if it uses a safe scheme, otherwise undefined (render as text). */
export function safeHref(url: string | null | undefined): string | undefined {
  if (!url) return undefined;
  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'http://localhost';
    const parsed = new URL(url, base);
    return SAFE_SCHEMES.has(parsed.protocol) ? url : undefined;
  } catch {
    return undefined;
  }
}
