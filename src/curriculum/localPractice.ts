import type { QuizQuestion } from '../api';
import type { CurriculumTopic } from './types';
export { openingExample } from './openingExamples';

// Only public lesson text belongs here. Personal notes never provide quiz content.
export function lessonExcerpt(notes: string): string {
  const clean = notes.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[\x60*#]/g, '').replace(/\s+/g, ' ').trim();
  const sentence = clean.match(/^.{25,320}?[.!?](?=\s|$)/)?.[0];
  if (sentence) return sentence;
  return clean.length > 320 ? clean.slice(0, 320).replace(/\s+\S*$/, '') + '…' : clean;
}

export function recallCard(notes: string) {
  const excerpt = lessonExcerpt(notes);
  const term = Array.from(notes.matchAll(/\*\*([^*\n]{2,48})\*\*/g))
    .map(match => match[1].replace(/\x60/g, '').trim())
    .find(label => label.length > 1 && excerpt.includes(label));
  if (!term) return { excerpt, term, challenge: 'Explain the key idea from memory. Which part would change if you used a different example?' };
  return {
    excerpt, term,
    challenge: excerpt.replaceAll(term, '_____'),
  };
}

function shuffled<T>(input: T[]) {
  const result = [...input];
  for (let end = result.length - 1; end > 0; end--) {
    const pick = Math.floor(Math.random() * (end + 1));
    [result[end], result[pick]] = [result[pick], result[end]];
  }
  return result;
}

export type PracticeQuestion = QuizQuestion & { topicId: number; topicTitle: string };

export function practiceQuiz(topics: CurriculumTopic[]): PracticeQuestion[] {
  const distinct = new Map<string, { topic: CurriculumTopic; term: string; challenge: string; excerpt: string }>();
  for (const topic of topics) {
    const { term, challenge, excerpt } = recallCard(topic.notes || '');
    if (term) distinct.set(term.toLowerCase(), { topic, term, challenge, excerpt });
  }
  const cards = [...distinct.values()];
  if (cards.length < 2) return [];
  return shuffled(cards).slice(0, 5).map(card => {
    const answer = card.term;
    const others = shuffled(cards.filter(other => other !== card)).slice(0, 3).map(other => other.term);
    const options = shuffled([answer, ...others]);
    return {
      topicId: card.topic.id,
      topicTitle: card.topic.title,
      question: 'Fill in the missing term. ' + card.challenge,
      options,
      correctIndex: options.indexOf(answer),
      explanation: card.excerpt,
    };
  });
}
