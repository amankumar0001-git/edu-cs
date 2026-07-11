import type { SubjectContent } from './types';

/**
 * Blank/duplicate sibling titles that the server would reject (422) — surfaced
 * BEFORE save so the admin gets a clear message instead of a raw API error, and
 * so a destructive natural-key collision can't be triggered. Matches the server's
 * rule exactly: titles are stripped and compared case-sensitively (distinct case
 * = distinct rows on the server), and only chapter/topic/subtopic titles matter.
 */
export const validateContent = (content: SubjectContent): string[] => {
  const errors: string[] = [];

  const check = (items: { title: string }[], label: string, context: string): void => {
    const seen = new Set<string>();
    items.forEach((item, i) => {
      const title = (item.title ?? '').trim();
      if (!title) {
        errors.push(`${label} ${i + 1}${context} needs a title.`);
      } else if (seen.has(title)) {
        errors.push(`Duplicate ${label.toLowerCase()} title "${title}"${context}.`);
      } else {
        seen.add(title);
      }
    });
  };

  check(content.chapters, 'Chapter', '');
  content.chapters.forEach((ch) => {
    const chCtx = ch.title.trim() ? ` in "${ch.title.trim()}"` : '';
    check(ch.topics, 'Topic', chCtx);
    ch.topics.forEach((tp) => {
      const tpCtx = tp.title.trim() ? ` in "${tp.title.trim()}"` : '';
      check(tp.subtopics, 'Subtopic', tpCtx);
    });
  });

  return errors;
};
