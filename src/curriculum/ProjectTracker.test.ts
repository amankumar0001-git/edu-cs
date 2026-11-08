import { describe, it, expect } from 'vitest';
import { projectKey } from './ProjectTracker';

describe('projectKey', () => {
  it('is stable for the same subject + idea (survives reordering of project_ideas)', () => {
    expect(projectKey('dsa', 'Build a hash map from scratch')).toBe(
      projectKey('dsa', 'Build a hash map from scratch'),
    );
  });

  it('differs for different ideas within a subject', () => {
    expect(projectKey('dsa', 'Idea A')).not.toBe(projectKey('dsa', 'Idea B'));
  });

  it('is scoped by subject', () => {
    expect(projectKey('dsa', 'Same idea')).not.toBe(projectKey('os', 'Same idea'));
  });
});
