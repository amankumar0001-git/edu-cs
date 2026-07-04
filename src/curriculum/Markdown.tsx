import React from 'react';

// Render inline **bold**, *italic*, and `code` inside a line.
function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(/(\*\*([^*]+)\*\*|\*([^*\n]+)\*|`([^`]+)`)/g)) {
    const idx = m.index ?? 0;
    if (idx > last) nodes.push(text.slice(last, idx));
    if (m[2] !== undefined) {
      nodes.push(
        <strong key={`${keyBase}-b${i}`} className="font-semibold text-gray-800">
          {m[2]}
        </strong>,
      );
    } else if (m[3] !== undefined) {
      nodes.push(
        <em key={`${keyBase}-i${i}`} className="italic">
          {m[3]}
        </em>,
      );
    } else if (m[4] !== undefined) {
      nodes.push(
        <code
          key={`${keyBase}-c${i}`}
          className="rounded bg-gray-100 px-1 py-0.5 font-mono text-[0.85em] text-gray-800"
        >
          {m[4]}
        </code>,
      );
    }
    last = idx + m[0].length;
    i += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

/** Tiny markdown renderer: paragraphs, bullet lists, **bold**, `code`. */
export const Markdown: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];

  const flush = (key: string) => {
    if (list.length) {
      const items = list;
      blocks.push(
        <ul key={`ul-${key}`} className="my-1.5 ml-4 list-disc space-y-1">
          {items.map((li, i) => (
            <li key={i}>{renderInline(li, `li-${key}-${i}`)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };

  lines.forEach((raw, idx) => {
    const line = raw.trim();
    if (!line) {
      flush(String(idx));
      return;
    }
    const bullet = line.match(/^([-*•])\s+(.*)/);
    if (bullet) {
      list.push(bullet[2]);
      return;
    }
    flush(String(idx));
    blocks.push(
      <p key={`p-${idx}`} className="my-1.5">
        {renderInline(line, `p-${idx}`)}
      </p>,
    );
  });
  flush('end');

  return <div className={className}>{blocks}</div>;
};
