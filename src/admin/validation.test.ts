import { describe, it, expect } from 'vitest';
import { validateContent } from './validation';
import { keyOf, type ChapterContent, type SubjectContent, type TopicContent } from './types';

const topic = (title: string): TopicContent => ({ title, importance: 'medium', subtopics: [], resources: [] });
const chapter = (title: string, topics: TopicContent[] = []): ChapterContent => ({ title, summary: '', topics });
const content = (chapters: ChapterContent[]): SubjectContent => ({
  contentVersion: 1,
  description: '',
  textbooks: [],
  concepts: [],
  outcomes: [],
  prerequisitesNote: [],
  practiceFocus: [],
  pitfalls: [],
  projectIdeas: [],
  aiWorldConnection: [],
  resources: [],
  chapters,
});

describe('validateContent', () => {
  it('passes clean content', () => {
    expect(validateContent(content([chapter('Intro', [topic('Basics')])]))).toEqual([]);
  });

  it('flags a blank chapter title', () => {
    const errors = validateContent(content([chapter('   ', [])]));
    expect(errors).toHaveLength(1);
    expect(errors[0]).toMatch(/Chapter 1 needs a title/);
  });

  it('flags a blank topic title within a chapter', () => {
    const errors = validateContent(content([chapter('Intro', [topic('')])]));
    expect(errors.some((e) => /Topic 1 in "Intro" needs a title/.test(e))).toBe(true);
  });

  it('flags duplicate sibling topic titles', () => {
    const errors = validateContent(content([chapter('Intro', [topic('Dup'), topic('Dup')])]));
    expect(errors.some((e) => /Duplicate topic title "Dup"/.test(e))).toBe(true);
  });

  it('allows the same title across different chapters (distinct parents)', () => {
    expect(validateContent(content([chapter('A', [topic('T')]), chapter('B', [topic('T')])]))).toEqual([]);
  });
});

describe('keyOf', () => {
  it('prefers the DB id', () => {
    expect(keyOf({ id: 5, _key: 'tmp-1' })).toBe('db-5');
  });
  it('falls back to the temp key for a new (id-less) row', () => {
    expect(keyOf({ _key: 'tmp-7' })).toBe('tmp-7');
  });
  it('is stable across calls for the same new item', () => {
    const item = { _key: 'tmp-9' };
    expect(keyOf(item)).toBe(keyOf(item));
  });
});
