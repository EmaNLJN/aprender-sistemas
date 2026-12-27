import { describe, expect, it } from 'vitest';
import { EXERCISE_LEVEL_IDS, EXERCISE_LEVEL_LABELS, LEVEL_IDS } from './levels';

describe('levels', () => {
  it('puts Essentials first in the exercise chain and leaves the shared list alone', () => {
    expect(EXERCISE_LEVEL_IDS).toEqual(['essentials', 'beginner', 'medium', 'advanced', 'expert']);
    expect(LEVEL_IDS).toEqual(['beginner', 'medium', 'advanced', 'expert']);
    expect(EXERCISE_LEVEL_LABELS.essentials).toBe('Esenciales');
  });
});
