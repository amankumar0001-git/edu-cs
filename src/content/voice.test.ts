import { describe, it, expect } from 'vitest';
import { humanList, lockedSubjectHint, pickEncouragement, type LearnerState } from './voice';

const base: LearnerState = {
  topicsDone: 0,
  subjectsMastered: 0,
  totalSubjects: 29,
  streakDays: 0,
  daysSinceLastActive: null,
};

describe('humanList', () => {
  it('joins zero, one, two, and many names the way a person would', () => {
    expect(humanList([])).toBe('');
    expect(humanList(['A'])).toBe('A');
    expect(humanList(['A', 'B'])).toBe('A and B');
    expect(humanList(['A', 'B', 'C'])).toBe('A, B, and C');
  });

  it('ignores empty entries', () => {
    expect(humanList(['A', '', 'B'])).toBe('A and B');
  });
});

describe('lockedSubjectHint', () => {
  it('reframes prerequisites as a path, not a gate', () => {
    const hint = lockedSubjectHint(['Introduction to Programming', 'Discrete Mathematics']);
    expect(hint).toContain('Opens up after Introduction to Programming and Discrete Mathematics');
    // The old gatekeeping word should be gone.
    expect(hint.toLowerCase()).not.toContain('needs:');
  });

  it('stays graceful when the prerequisite list is empty', () => {
    expect(lockedSubjectHint([])).toMatch(/opens up/i);
  });
});

describe('pickEncouragement', () => {
  it('greets a brand-new learner warmly, without deficit framing', () => {
    const e = pickEncouragement(base);
    expect(e.tone).toBe('fresh');
    expect(e.headline).toMatch(/welcome/i);
    // No "0 of 29" style deficit.
    expect(e.body).not.toMatch(/\b0\s*(of|\/)/i);
  });

  it('welcomes back a learner returning after a gap', () => {
    const e = pickEncouragement({ ...base, topicsDone: 12, subjectsMastered: 1, daysSinceLastActive: 9 });
    // welcome-back beats the first-subject milestone when they've been away.
    expect(e.tone).toBe('welcome-back');
    expect(e.headline).toMatch(/welcome back/i);
  });

  it('does not treat a same-day active learner as returning', () => {
    const e = pickEncouragement({ ...base, topicsDone: 12, subjectsMastered: 2, daysSinceLastActive: 0 });
    expect(e.tone).toBe('progress');
  });

  it('frames progress additively (what you have done, not the huge remainder)', () => {
    const e = pickEncouragement({ ...base, topicsDone: 41, subjectsMastered: 3, daysSinceLastActive: 1 });
    expect(e.tone).toBe('progress');
    expect(e.body).toContain('3 subjects done');
    expect(e.body).toContain('41 topics');
    expect(e.body).not.toContain('/29');
  });

  it('softly celebrates the first completed subject', () => {
    const e = pickEncouragement({ ...base, topicsDone: 26, subjectsMastered: 1, daysSinceLastActive: 1 });
    expect(e.milestone).toMatch(/first subject/i);
  });

  it('recognizes reaching the end of the whole path', () => {
    const e = pickEncouragement({ ...base, topicsDone: 800, subjectsMastered: 29, daysSinceLastActive: 1 });
    expect(e.tone).toBe('caught-up');
  });
});
