import { describe, expect, it } from 'vitest';
import rawCatalog from './catalog.json?raw';
import { openingExample, practiceQuiz, recallCard } from './localPractice';
import type { CurriculumTopic, SubjectDetail, Track } from './types';

const catalog = JSON.parse(rawCatalog) as { tracks: Track[]; subjects: Record<string, SubjectDetail> };

describe('Local lesson practice', () => {
  it('has an example and five usable questions for every bundled subject', () => {
    const subjects = Object.values(catalog.subjects);
    expect(catalog.tracks).toHaveLength(4);
    expect(subjects).toHaveLength(29);
    expect(subjects.reduce((count, subject) => count + subject.topicCount, 0)).toBe(817);
    for (const subject of subjects) {
      const topics = subject.chapters.flatMap(chapter => chapter.topics) as CurriculumTopic[];
      const example = openingExample(subject.slug, topics[0].title);
      expect(example, subject.slug).toBeDefined();
      expect(example?.answer.length).toBeGreaterThan(20);
      expect(example?.hint).not.toEqual(example?.answer);
      const questions = practiceQuiz(topics);
      expect(questions, subject.slug).toHaveLength(5);
      for (const q of questions) {
        expect(q.question).toContain('_____');
        expect(new Set(q.options).size).toBe(4);
        expect(q.explanation).toContain(q.options[q.correctIndex]);
        expect(topics.find(topic => topic.id === q.topicId)?.title).toBe(q.topicTitle);
      }
    }
  });

  it('does not show an unrelated example or invent a quiz when a lesson changes', () => {
    expect(openingExample('dsa', 'New lesson')).toBeUndefined();
    expect(recallCard('').term).toBeUndefined();
    expect(practiceQuiz([])).toEqual([]);
    const topics: CurriculumTopic[] = ['Queue', 'queue'].map((term, id) => ({
      id, title: term, notes: '**' + term + '** stores items in order.',
      subtopics: [], resources: [], importance: 'high',
    }));
    expect(practiceQuiz(topics)).toEqual([]);
  });
});
