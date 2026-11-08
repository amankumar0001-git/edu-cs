import React from 'react';

/** Renders a Postgres ts_headline excerpt (matched terms wrapped in
 *  <mark>…</mark>) as React nodes. Never dangerouslySetInnerHTML: curriculum
 *  content is admin-editable, so only the literal <mark> tags injected by
 *  ts_headline are interpreted — everything else stays inert text, with the
 *  basic HTML entities ts_headline leaves behind decoded for display. */
export function renderExcerpt(excerpt: string, keyBase: string): React.ReactNode[] {
  const decode = (s: string): string =>
    s
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'")
      .replaceAll('&amp;', '&'); // last, so escaped entities don't double-decode
  const { nodes } = excerpt
    .split(/(<mark>|<\/mark>)/)
    .reduce<{ nodes: React.ReactNode[]; inMark: boolean }>(
      (acc, part, i) => {
        if (part === '<mark>') acc.inMark = true;
        else if (part === '</mark>') acc.inMark = false;
        else if (part)
          acc.nodes.push(
            acc.inMark ? (
              <mark
                key={`${keyBase}-m${i}`}
                className="rounded-sm bg-accent-soft px-0.5 text-accent-soft-fg"
              >
                {decode(part)}
              </mark>
            ) : (
              <span key={`${keyBase}-t${i}`}>{decode(part)}</span>
            ),
          );
        return acc;
      },
      { nodes: [], inMark: false },
    );
  return nodes;
}
