import { describe, expect, it } from 'vitest';
import { LEVEL_FILTER, levelLabel } from './usage-labels';

describe('the levels of the use of the workshop', () => {
  it('offers every level that an exercise can have, the essentials included', () => {
    expect(LEVEL_FILTER.map(({ value, label }) => [value, label])).toEqual([
      ['', 'Todos'],
      ['essentials', 'Esenciales'],
      ['beginner', 'Inicial'],
      ['medium', 'Intermedio'],
      ['advanced', 'Avanzado'],
      ['expert', 'Experto'],
    ]);
  });

  it('names a level, says when there is none and shows an unknown one as it came', () => {
    expect(levelLabel('essentials')).toBe('Esenciales');
    expect(levelLabel('medium')).toBe('Intermedio');
    expect(levelLabel(null)).toBe('—');
    expect(levelLabel('master')).toBe('master');
  });
});
