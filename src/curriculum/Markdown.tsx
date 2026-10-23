import React from 'react';
import { safeHref } from '../lib/safeHref';

// ---------------------------------------------------------------------------
// Inline renderer: **bold**, *italic*, `code`, [link](url)
// ---------------------------------------------------------------------------
function renderInline(text: string, keyBase: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let last = 0;
  let i = 0;
  for (const m of text.matchAll(
    /(\*\*([^*]+)\*\*|\*([^*\n]+)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\))/g,
  )) {
    const idx = m.index ?? 0;
    if (idx > last) nodes.push(text.slice(last, idx));
    if (m[2] !== undefined) {
      // **bold**
      nodes.push(
        <strong key={`${keyBase}-b${i}`} className="font-semibold text-ink">
          {m[2]}
        </strong>,
      );
    } else if (m[3] !== undefined) {
      // *italic*
      nodes.push(
        <em key={`${keyBase}-i${i}`} className="italic">
          {m[3]}
        </em>,
      );
    } else if (m[4] !== undefined) {
      // `inline code`
      nodes.push(
        <code
          key={`${keyBase}-c${i}`}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.85em] text-ink"
        >
          {m[4]}
        </code>,
      );
    } else if (m[5] !== undefined && m[6] !== undefined) {
      // [label](url)
      // Curriculum content can be edited by an administrator. Treat its URLs
      // as untrusted just like resource URLs, rather than allowing a
      // javascript: / data: link to become executable in the reader.
      const href = safeHref(m[6]);
      nodes.push(
        href ? (
          <a
            key={`${keyBase}-a${i}`}
            href={href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-accent underline underline-offset-2 hover:opacity-80"
          >
            {m[5]}
          </a>
        ) : (
          <span key={`${keyBase}-a${i}`}>{m[5]}</span>
        ),
      );
    }
    last = idx + m[0].length;
    i += 1;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}

// ---------------------------------------------------------------------------
// Table renderer
// ---------------------------------------------------------------------------
function renderTable(rows: string[], key: string): React.ReactNode {
  const parsed = rows.map((r) =>
    r
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim()),
  );
  if (parsed.length < 2) return null;
  const [head, , ...body] = parsed; // row[1] is the separator line
  return (
    <div key={key} className="my-3 overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-subtle">
            {head.map((cell, ci) => (
              <th
                key={ci}
                className="px-3 py-2 text-left font-semibold text-ink"
              >
                {renderInline(cell, `${key}-th-${ci}`)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {body.map((row, ri) => (
            <tr key={ri} className="border-b border-subtle/50 hover:bg-muted/40">
              {row.map((cell, ci) => (
                <td key={ci} className="px-3 py-2 text-ink-muted">
                  {renderInline(cell, `${key}-td-${ri}-${ci}`)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Block-level parser
// ---------------------------------------------------------------------------
type BlockType =
  | { kind: 'heading'; level: 1 | 2 | 3; text: string }
  | { kind: 'ul'; items: string[] }
  | { kind: 'ol'; items: string[] }
  | { kind: 'blockquote'; lines: string[] }
  | { kind: 'code'; lang: string; lines: string[] }
  | { kind: 'table'; rows: string[] }
  | { kind: 'paragraph'; text: string };

function parseBlocks(text: string): BlockType[] {
  const lines = text.split('\n');
  const out: BlockType[] = [];
  let i = 0;

  while (i < lines.length) {
    const raw = lines[i];
    const line = raw.trim();

    // Blank line — separator
    if (!line) {
      i++;
      continue;
    }

    // Fenced code block ```[lang]
    const fence = line.match(/^```(\S*)/);
    if (fence) {
      const lang = fence[1] || '';
      i++;
      const codeLines: string[] = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // consume closing ```
      out.push({ kind: 'code', lang, lines: codeLines });
      continue;
    }

    // Heading # / ## / ###
    const heading = line.match(/^(#{1,3})\s+(.+)/);
    if (heading) {
      const level = Math.min(heading[1].length, 3) as 1 | 2 | 3;
      out.push({ kind: 'heading', level, text: heading[2] });
      i++;
      continue;
    }

    // Blockquote >
    if (line.startsWith('>')) {
      const bqLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        bqLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i++;
      }
      out.push({ kind: 'blockquote', lines: bqLines });
      continue;
    }

    // Table (pipe-delimited)
    if (line.startsWith('|')) {
      const tableRows: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableRows.push(lines[i].trim());
        i++;
      }
      out.push({ kind: 'table', rows: tableRows });
      continue;
    }

    // Unordered list
    const ulMatch = line.match(/^[-*•]\s+(.*)/);
    if (ulMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^[-*•]\s+(.*)/);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      out.push({ kind: 'ul', items });
      continue;
    }

    // Ordered list
    const olMatch = line.match(/^\d+\.\s+(.*)/);
    if (olMatch) {
      const items: string[] = [];
      while (i < lines.length) {
        const m = lines[i].trim().match(/^\d+\.\s+(.*)/);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      out.push({ kind: 'ol', items });
      continue;
    }

    // Paragraph — consume consecutive non-special lines
    const paraLines: string[] = [];
    while (i < lines.length) {
      const l = lines[i].trim();
      if (
        !l ||
        l.match(/^#{1,3}\s/) ||
        l.startsWith('```') ||
        l.startsWith('>') ||
        l.startsWith('|') ||
        l.match(/^[-*•]\s/) ||
        l.match(/^\d+\.\s/)
      )
        break;
      paraLines.push(l);
      i++;
    }
    if (paraLines.length) {
      out.push({ kind: 'paragraph', text: paraLines.join(' ') });
    }
  }

  return out;
}

// ---------------------------------------------------------------------------
// Heading class map
// ---------------------------------------------------------------------------
const HEADING_CLS: Record<1 | 2 | 3, string> = {
  1: 'mt-4 mb-2 font-display text-base font-bold text-ink',
  2: 'mt-3 mb-1.5 font-display text-sm font-bold text-ink',
  3: 'mt-2.5 mb-1 text-sm font-semibold text-ink',
};
const HEADING_TAG: Record<1 | 2 | 3, keyof React.JSX.IntrinsicElements> = {
  1: 'h3',
  2: 'h4',
  3: 'h5',
};

// ---------------------------------------------------------------------------
// Main renderer
// ---------------------------------------------------------------------------
/** Full markdown renderer: headings, fenced code, blockquotes, tables,
 *  ordered + unordered lists, inline bold/italic/code/links. */
export const Markdown: React.FC<{ text: string; className?: string }> = ({ text, className }) => {
  const blocks = parseBlocks(text);

  return (
    <div className={className}>
      {blocks.map((block, idx) => {
        const key = String(idx);

        if (block.kind === 'heading') {
          const Tag = HEADING_TAG[block.level];
          return (
            <Tag key={key} className={HEADING_CLS[block.level]}>
              {renderInline(block.text, `h-${key}`)}
            </Tag>
          );
        }

        if (block.kind === 'code') {
          return (
            <div key={key} className="my-3 overflow-hidden rounded-xl border border-subtle bg-muted">
              {block.lang && (
                <div className="border-b border-subtle px-3 py-1.5 font-mono text-[10px] font-medium uppercase tracking-widest text-ink-subtle">
                  {block.lang}
                </div>
              )}
              <pre className="overflow-x-auto p-3 font-mono text-[0.82em] leading-relaxed text-ink">
                <code>{block.lines.join('\n')}</code>
              </pre>
            </div>
          );
        }

        if (block.kind === 'blockquote') {
          return (
            <blockquote
              key={key}
              className="my-3 border-l-2 border-accent/40 pl-4 text-sm italic text-ink-muted"
            >
              {block.lines.map((l, li) => (
                <p key={li}>{renderInline(l, `bq-${key}-${li}`)}</p>
              ))}
            </blockquote>
          );
        }

        if (block.kind === 'table') {
          return renderTable(block.rows, key);
        }

        if (block.kind === 'ul') {
          return (
            <ul key={key} className="my-1.5 ml-4 list-disc space-y-1 text-sm">
              {block.items.map((item, ii) => (
                <li key={ii}>{renderInline(item, `ul-${key}-${ii}`)}</li>
              ))}
            </ul>
          );
        }

        if (block.kind === 'ol') {
          return (
            <ol key={key} className="my-1.5 ml-4 list-decimal space-y-1 text-sm">
              {block.items.map((item, ii) => (
                <li key={ii}>{renderInline(item, `ol-${key}-${ii}`)}</li>
              ))}
            </ol>
          );
        }

        // paragraph
        return (
          <p key={key} className="my-1.5 text-sm leading-relaxed">
            {renderInline(block.text, `p-${key}`)}
          </p>
        );
      })}
    </div>
  );
};
